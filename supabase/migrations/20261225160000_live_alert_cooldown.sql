-- A new broadcast is announced again 5 minutes after the last one really ended,
-- instead of an hour after the last alert. Only that rule changes; the function
-- is otherwise as in 20261225090000_live_broadcasts.sql, and keeps its grants.

CREATE OR REPLACE FUNCTION public.live_broadcast_notify(p_broadcast_id TEXT, p_kind TEXT)
  RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  v_title text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('live_broadcast_notify'));

  IF p_kind = 'live' THEN
    -- A dropped connection starts a new broadcast, and nobody is told again
    -- about the same service. It counts as the same one within 5 minutes of
    -- another ending. A broadcast whose ending never reached us stops counting
    -- after 3 hours, so one lost message cannot silence the next service.
    UPDATE live_broadcasts b SET live_notified_at = now()
    WHERE b.broadcast_id = p_broadcast_id
      AND b.live_notified_at IS NULL
      AND b.ended_at IS NULL
      AND NOT EXISTS (
        SELECT 1 FROM live_broadcasts o
        WHERE o.broadcast_id <> b.broadcast_id
          AND (o.ended_at > now() - interval '5 minutes'
            OR (o.ended_at IS NULL AND o.live_notified_at > now() - interval '3 hours')))
    RETURNING COALESCE(NULLIF(btrim(b.title), ''), 'Tap to listen.') INTO v_title;
  ELSIF p_kind = 'replay' THEN
    -- Not for old replays found when this is first switched on.
    UPDATE live_broadcasts b SET replay_notified_at = now()
    WHERE b.broadcast_id = p_broadcast_id
      AND b.replay_notified_at IS NULL
      AND b.source_audio_url IS NOT NULL
      AND COALESCE(b.ended_at, now()) > now() - interval '24 hours'
    RETURNING COALESCE(NULLIF(btrim(b.title), ''), 'Tap to listen.') INTO v_title;
  ELSE
    RAISE EXCEPTION 'Unknown kind %', p_kind;
  END IF;

  IF v_title IS NULL THEN
    RETURN false;
  END IF;

  INSERT INTO notifications (user_id, title, body, type, link)
  SELECT DISTINCT s.profile_id,
    CASE p_kind WHEN 'live' THEN 'We''re live now' ELSE 'Replay ready' END,
    left(v_title, 200), 'live', '/student/live'
  FROM students s
  JOIN cohorts c ON c.id = s.cohort_id
  WHERE c.is_active
    AND upper(s.admission_status::text) = 'ADMITTED'
    AND s.profile_id IS NOT NULL;

  RETURN true;
END;
$function$;
