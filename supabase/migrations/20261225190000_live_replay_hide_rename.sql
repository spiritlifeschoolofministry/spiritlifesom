-- A hidden broadcast is never announced, copied or listed. Two things hide one:
--   * it started as a test (seraphmedia-webhook). Seraphmedia gives the replay
--     its own title, so the title alone cannot tell a test afterwards;
--   * an admin deleted its replay (live_replay_delete below).
-- The row stays, because the replay stays in Seraphmedia's feed for 14 days and
-- would otherwise be found again. live-replays-sync removes the R2 copy.
--
-- custom_title is a name an admin gave the replay (live_replay_rename below).
-- It is separate from title, which later messages from Seraphmedia may change.

ALTER TABLE public.live_broadcasts
  ADD COLUMN IF NOT EXISTS hidden_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS custom_title TEXT CHECK (char_length(custom_title) BETWEEN 1 AND 150);
GRANT SELECT (hidden_at, custom_title) ON public.live_broadcasts TO authenticated;

-- As in 20261225160000_live_alert_cooldown.sql, but blind to hidden broadcasts and
-- using the admin's name for a replay when there is one.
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
      AND b.hidden_at IS NULL
      AND b.ended_at IS NULL
      AND NOT EXISTS (
        SELECT 1 FROM live_broadcasts o
        WHERE o.broadcast_id <> b.broadcast_id
          -- A test just before the service must not silence the service.
          AND o.hidden_at IS NULL
          AND (o.ended_at > now() - interval '5 minutes'
            OR (o.ended_at IS NULL AND o.live_notified_at > now() - interval '3 hours')))
    RETURNING COALESCE(b.custom_title, NULLIF(btrim(b.title), ''), 'Tap to listen.') INTO v_title;
  ELSIF p_kind = 'replay' THEN
    -- Not for old replays found when this is first switched on.
    UPDATE live_broadcasts b SET replay_notified_at = now()
    WHERE b.broadcast_id = p_broadcast_id
      AND b.replay_notified_at IS NULL
      AND b.hidden_at IS NULL
      AND b.source_audio_url IS NOT NULL
      AND COALESCE(b.ended_at, now()) > now() - interval '24 hours'
    RETURNING COALESCE(b.custom_title, NULLIF(btrim(b.title), ''), 'Tap to listen.') INTO v_title;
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

-- Deletes a replay from the portal. It may not have a row yet: the page also
-- lists replays straight from Seraphmedia's feed.
CREATE OR REPLACE FUNCTION public.live_replay_delete(
  p_broadcast_id TEXT, p_title TEXT DEFAULT NULL, p_started_at TIMESTAMPTZ DEFAULT NULL)
  RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  v_title text;
BEGIN
  IF get_my_role() IS DISTINCT FROM 'admin' THEN
    RAISE EXCEPTION 'Only admins can delete replays' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF p_broadcast_id IS NULL OR p_broadcast_id !~ '^[A-Za-z0-9-]{8,64}$' THEN
    RAISE EXCEPTION 'Unknown replay' USING ERRCODE = 'check_violation';
  END IF;

  INSERT INTO live_broadcasts AS b (broadcast_id, title, started_at, hidden_at)
  VALUES (p_broadcast_id, left(p_title, 300), p_started_at, now())
  ON CONFLICT (broadcast_id) DO UPDATE SET hidden_at = COALESCE(b.hidden_at, now())
  RETURNING COALESCE(b.custom_title, b.title) INTO v_title;

  PERFORM audit_log_event(
    'live_replay.deleted', 'live_broadcast', NULL,
    'Deleted live replay: ' || COALESCE(v_title, p_broadcast_id),
    NULL, NULL, jsonb_build_object('broadcast_id', p_broadcast_id));

  -- Removes the file now; the job every 30 minutes tries again if this fails.
  PERFORM net.http_post(
    url := 'https://siirpzuflcimkhnzvass.supabase.co/functions/v1/live-replays-sync',
    headers := jsonb_build_object('Content-Type', 'application/json'),
    body := '{}'::jsonb
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.live_replay_delete(TEXT, TEXT, TIMESTAMPTZ) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.live_replay_delete(TEXT, TEXT, TIMESTAMPTZ) TO authenticated;

-- Gives a replay its own name; an empty one goes back to the broadcast's title.
CREATE OR REPLACE FUNCTION public.live_replay_rename(
  p_broadcast_id TEXT, p_name TEXT, p_started_at TIMESTAMPTZ DEFAULT NULL)
  RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  v_name text := NULLIF(btrim(p_name), '');
BEGIN
  IF get_my_role() IS DISTINCT FROM 'admin' THEN
    RAISE EXCEPTION 'Only admins can rename replays' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF p_broadcast_id IS NULL OR p_broadcast_id !~ '^[A-Za-z0-9-]{8,64}$' THEN
    RAISE EXCEPTION 'Unknown replay' USING ERRCODE = 'check_violation';
  END IF;

  INSERT INTO live_broadcasts (broadcast_id, custom_title, started_at)
  VALUES (p_broadcast_id, v_name, p_started_at)
  ON CONFLICT (broadcast_id) DO UPDATE SET custom_title = EXCLUDED.custom_title;

  PERFORM audit_log_event(
    'live_replay.renamed', 'live_broadcast', NULL,
    'Renamed live replay: ' || COALESCE(v_name, '(broadcast title)'),
    NULL, NULL, jsonb_build_object('broadcast_id', p_broadcast_id));
END;
$function$;

REVOKE ALL ON FUNCTION public.live_replay_rename(TEXT, TEXT, TIMESTAMPTZ) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.live_replay_rename(TEXT, TEXT, TIMESTAMPTZ) TO authenticated;
