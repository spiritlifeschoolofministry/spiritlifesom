-- Live broadcasts on the school's Seraphmedia channel.
--
-- One row per broadcast, written by the seraphmedia-webhook and
-- live-replays-sync edge functions. It drives the "We're live" and "Replay
-- ready" notices and remembers which replays have been copied to R2, because
-- Seraphmedia deletes its own copy after 14 days.

CREATE TABLE IF NOT EXISTS public.live_broadcasts (
  broadcast_id TEXT PRIMARY KEY,
  title TEXT,
  started_at TIMESTAMPTZ,
  ended_at TIMESTAMPTZ,
  duration TEXT,
  source_audio_url TEXT,
  -- R2 object key. Set only once the whole file is there.
  storage_path TEXT,
  size_bytes BIGINT,
  -- Markers, so each notice goes out once.
  live_notified_at TIMESTAMPTZ,
  whatsapp_sent_at TIMESTAMPTZ,
  replay_notified_at TIMESTAMPTZ,
  -- Progress of the copy. A long replay may take more than one run.
  copy_state JSONB,
  copy_locked_until TIMESTAMPTZ,
  copy_attempts INT NOT NULL DEFAULT 0,
  copy_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_live_broadcasts_started ON public.live_broadcasts (started_at DESC);

ALTER TABLE public.live_broadcasts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Signed-in users read broadcasts" ON public.live_broadcasts;
CREATE POLICY "Signed-in users read broadcasts"
  ON public.live_broadcasts FOR SELECT TO authenticated USING (true);

-- Only what the Live page shows; the copy's bookkeeping stays private.
REVOKE ALL ON public.live_broadcasts FROM PUBLIC, anon, authenticated;
GRANT SELECT (broadcast_id, title, started_at, ended_at, duration, storage_path)
  ON public.live_broadcasts TO authenticated;
GRANT ALL ON public.live_broadcasts TO service_role;

ALTER TABLE public.whatsapp_settings
  ADD COLUMN IF NOT EXISTS alert_live_started boolean NOT NULL DEFAULT true;

-- Rings the bell of every admitted student in an active cohort, once per
-- broadcast and kind. Returns whether it did, so the caller knows whether to
-- post to WhatsApp as well. The push trigger on notifications does the rest.
CREATE OR REPLACE FUNCTION public.live_broadcast_notify(p_broadcast_id TEXT, p_kind TEXT)
  RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  v_title text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('live_broadcast_notify'));

  IF p_kind = 'live' THEN
    -- A dropped connection starts a new broadcast. Within an hour of the last
    -- notice, that is the same service and nobody is told again.
    UPDATE live_broadcasts b SET live_notified_at = now()
    WHERE b.broadcast_id = p_broadcast_id
      AND b.live_notified_at IS NULL
      AND b.ended_at IS NULL
      AND NOT EXISTS (
        SELECT 1 FROM live_broadcasts o WHERE o.live_notified_at > now() - interval '1 hour')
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

REVOKE ALL ON FUNCTION public.live_broadcast_notify(TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.live_broadcast_notify(TEXT, TEXT) TO service_role;

-- Seraphmedia does not retry a webhook, so this also finds replays whose
-- message never arrived, and carries on any copy that is part-way through.
SELECT cron.schedule(
  'live-replays-sync',
  '*/30 * * * *',
  $$
  SELECT net.http_post(
    url := 'https://siirpzuflcimkhnzvass.supabase.co/functions/v1/live-replays-sync',
    headers := jsonb_build_object('Content-Type', 'application/json'),
    body := '{}'::jsonb
  );
  $$
);
