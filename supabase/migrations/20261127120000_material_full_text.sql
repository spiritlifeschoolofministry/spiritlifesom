-- The whole text of a course material, for marking against.
--
-- `ai_excerpt` holds only the opening (8 pages / 12,000 characters), which is
-- enough to describe or tag a material but not to mark an exam on it: most
-- questions are set on later chapters. The marking assistant reads this column
-- instead, picking the passages relevant to each question, and falls back to
-- the excerpt for materials captured before it existed.
--
-- Read with the same policies as the rest of the row; nothing new is exposed,
-- since anyone who can read the row can already download the file.

ALTER TABLE public.course_materials
  ADD COLUMN IF NOT EXISTS ai_text TEXT;

COMMENT ON COLUMN public.course_materials.ai_text IS
  'Full text extracted from the file in the browser (all pages, capped at '
  '2,000,000 characters), with a [page N] marker before each page. Read by '
  'ai-mark to mark written answers against the course material.';
