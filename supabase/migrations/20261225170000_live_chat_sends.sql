-- Who sent which live-chat message, for the rate limit and so staff can trace
-- abuse: Seraphmedia is given only a first name, an initial and an opaque code.
-- The text itself is never stored here. Rows are dropped after 90 days.

CREATE TABLE IF NOT EXISTS public.live_chat_sends (
  client_id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  -- Seraphmedia's id for the message, once it has accepted it.
  message_id TEXT,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_live_chat_sends_user ON public.live_chat_sends (user_id, sent_at DESC);
CREATE INDEX IF NOT EXISTS idx_live_chat_sends_sent ON public.live_chat_sends (sent_at);

-- Only the live-chat-send edge function touches this.
ALTER TABLE public.live_chat_sends ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.live_chat_sends FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.live_chat_sends TO service_role;

-- Takes a place in the queue: 'ok', 'slow' (one every 3 seconds, ten a minute)
-- or 'taken' (that client_id is somebody else's). Repeating a client_id is
-- 'ok', because it is a retry and Seraphmedia posts it once.
CREATE OR REPLACE FUNCTION public.live_chat_claim(p_user_id UUID, p_client_id UUID)
  RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  v_owner uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('live_chat:' || p_user_id::text));

  SELECT user_id INTO v_owner FROM live_chat_sends WHERE client_id = p_client_id;
  IF v_owner IS NOT NULL THEN
    RETURN CASE WHEN v_owner = p_user_id THEN 'ok' ELSE 'taken' END;
  END IF;

  IF EXISTS (SELECT 1 FROM live_chat_sends WHERE user_id = p_user_id AND sent_at > now() - interval '3 seconds')
    OR (SELECT count(*) FROM live_chat_sends WHERE user_id = p_user_id AND sent_at > now() - interval '1 minute') >= 10
  THEN
    RETURN 'slow';
  END IF;

  DELETE FROM live_chat_sends WHERE sent_at < now() - interval '90 days';
  INSERT INTO live_chat_sends (client_id, user_id) VALUES (p_client_id, p_user_id);
  RETURN 'ok';
END;
$function$;

REVOKE ALL ON FUNCTION public.live_chat_claim(UUID, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.live_chat_claim(UUID, UUID) TO service_role;
