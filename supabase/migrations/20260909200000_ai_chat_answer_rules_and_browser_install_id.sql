-- Merged from two migrations that shared version 20260909200000: ai_chat_answer_rules.sql then browser_install_id.sql.
-- Production applied both together under this one version, so they stay one file.

-- ===== ai_chat_answer_rules.sql =====
-- Admin control over how the chatbox answers.
--
-- The thing worth being careful about here: a freely editable system prompt is
-- also a way to delete the guards. Someone tidying the box, or pasting in a
-- persona they liked elsewhere, could remove "never state a figure you were
-- not given" without any idea that it was the only thing standing between a
-- student and a confidently wrong balance.
--
-- So the prompt is layered rather than editable:
--
--   * The safety rules stay in `ai-chat/index.ts` as FIXED_RULES. They cannot
--     be edited, reordered or switched off from any screen, and they are
--     restated after the school's own text so that nothing added later can
--     read as overriding them. The admin screen shows them, so it is clear
--     what is being relied on — but shows them read-only.
--
--   * What an admin genuinely wants — the voice, the school's own guidance,
--     who to send someone to instead, what not to discuss — is editable, and
--     lives in these keys.
--
-- These are guidance, not a security boundary. `system_settings` is
-- world-readable by design (both portals need feature switches before anyone
-- signs in), so a signed-in student could read the decline list. That costs
-- nothing: what actually stops the assistant misbehaving is structural — reads
-- go through the caller's own RLS, figures come from the database rather than
-- from prose, and the function has no write path at all. Prompt text has never
-- been what was holding the line, and nothing sensitive belongs in these boxes.

INSERT INTO public.system_settings (key, value)
VALUES
  -- How it should sound, plus any school-specific guidance. Empty means the
  -- fixed rules alone, which are already a complete, usable instruction.
  ('ai_chat_voice', to_jsonb(''::text)),

  -- Length ceiling. Also lowers `maxTokens` on the call, so a shorter answer
  -- is genuinely cheaper rather than merely being asked for politely.
  ('ai_chat_max_words', to_jsonb(70)),

  -- Subjects to decline, in the school's own words. Doctrinal rulings and
  -- anything about another student are the obvious candidates.
  ('ai_chat_decline', to_jsonb(''::text)),

  -- Who to send someone to when the assistant cannot help. A named office
  -- beats "contact the school", and only the school knows what to put here.
  ('ai_chat_escalation', to_jsonb(''::text)),

  -- The strongest guard on this screen, and the reason it is a switch rather
  -- than a sentence in a prompt: with this off, a question that matches no
  -- known intent is never sent to a model at all. The chatbox still answers
  -- everything it can answer from the records and from the portal map, and
  -- says plainly that it cannot help with the rest. No model, so no
  -- possibility of an invented answer, and no tokens.
  ('ai_chat_model_fallback', to_jsonb(true))
ON CONFLICT (key) DO NOTHING;

-- ===== browser_install_id.sql =====
-- A random label for one browser, so "the same browser" can be told from "the
-- same kind of browser".
--
-- `device_fingerprint` was meant to do this and cannot: it is built from the
-- user agent, language, screen size, timezone and core count, which describes a
-- model rather than a device. Ten students on the same handset in the same city
-- produce one identical value, and reading that as a shared device marks half a
-- cohort. It is left in place, unread.
--
-- This is a random number generated once in a browser and kept there. It says
-- nothing about who owns it, what it is, or where it is. Its only use is
-- noticing that one browser was used by two different students in one exam,
-- which is a reason to ask a question and never an answer to one: a household
-- sharing a laptop looks exactly the same as anything else.
--
-- It describes nothing before the day it ships, and a cleared browser starts
-- again. Both are stated plainly wherever it is read.

ALTER TABLE public.exam_attempts
  ADD COLUMN IF NOT EXISTS browser_install_id TEXT;

COMMENT ON COLUMN public.exam_attempts.browser_install_id IS
  'Random id generated once per browser install and kept in its local storage. '
  'Used only to notice one browser used by two students in the same exam. Not '
  'an identity, not evidence, and empty for every attempt sat before it existed.';
