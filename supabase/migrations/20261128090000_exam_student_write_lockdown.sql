-- Students may read their own exam sittings, but not write them.
--
-- Until now `attempts_student_own` and `answers_student_own` were FOR ALL, and
-- the authenticated role held UPDATE on every column. So a signed-in student
-- could, straight through the database API with their own login:
--   - set their own score, max_points, status or regrade history;
--   - reset tab_switch_count, fullscreen_exits and suspicious_events;
--   - move server_deadline_at to give themselves more time;
--   - edit answers after submitting, and write points_awarded or the AI's
--     suggested marks onto their own answers;
--   - delete their own attempt and sit the paper again.
-- A review of the first-semester data (28 November 2026) found no sign that
-- anyone did: every stored score matches its marks, and the two counters lower
-- than their event log are explained by a race in the old autosave. But
-- nothing prevented it.
--
-- Every legitimate write already goes through an edge function that checks
-- the caller owns the sitting: exam-start (create, resume), exam-autosave
-- (answers, events, counters), exam-submit and exam-close-attempts. Those now
-- write with the service role, so students need no write access at all.

-- exam_attempts: read own only.
DROP POLICY IF EXISTS attempts_student_own ON public.exam_attempts;
CREATE POLICY attempts_student_read ON public.exam_attempts
  FOR SELECT TO authenticated
  USING (student_id = get_my_student_id());

-- exam_answers: read own only, and only while the sitting is open — which is
-- what the exam page needs to resume. A finished paper is read back through
-- exam_result_answers, which shows marks only once results are released.
-- Without this, a student could read points_awarded, the examiner's feedback
-- and the AI's suggested marks on their own answers before release.
DROP POLICY IF EXISTS answers_student_own ON public.exam_answers;
CREATE POLICY answers_student_read_open ON public.exam_answers
  FOR SELECT TO authenticated
  USING (attempt_id IN (
    SELECT a.id FROM public.exam_attempts a
     WHERE a.student_id = get_my_student_id()
       AND a.submitted_at IS NULL
  ));

-- exam_events: the record of what happened in a sitting is written by the
-- server only. Students could insert anything into their own log.
DROP POLICY IF EXISTS events_student_insert ON public.exam_events;

COMMENT ON POLICY attempts_student_read ON public.exam_attempts IS
  'Students read their own attempts. Writes go through exam-start, exam-autosave, exam-submit and exam-close-attempts with the service role.';
COMMENT ON POLICY answers_student_read_open ON public.exam_answers IS
  'Students read their own answers only while the sitting is open (to resume). Marks are read through exam_result_answers after release.';

-- The question paper: a student who missed a paper could read it.
--
-- The view showed a paper to every targeted student from its start time on,
-- with no end. So a student who missed the September sitting could read the
-- questions at any time afterwards, weeks before a make-up window on the same
-- paper. Now a closed paper is visible only to students who sat it (for their
-- results) — anyone else sees it again only when a make-up window opens for
-- them, which exam_window_for already returns.
CREATE OR REPLACE VIEW public.exam_question_paper AS
 SELECT eq.exam_id,
    eq.display_order,
    q.id,
    q.question_type,
    q.question_text,
    q.image_url,
    q.code_snippet,
    q.code_language,
    q.options,
    COALESCE(eq.points_override, q.points) AS points
   FROM exam_questions eq
     JOIN question_bank q ON q.id = eq.question_id
  WHERE (get_my_role() = ANY (ARRAY['admin'::text, 'teacher'::text])) OR (EXISTS ( SELECT 1
           FROM exams e
             CROSS JOIN LATERAL exam_window_for(e.id, get_my_student_id()) w(start_at, end_at, overridden)
          WHERE e.id = eq.exam_id
            AND (e.status = ANY (ARRAY['published'::text, 'in_progress'::text, 'closed'::text]))
            AND now() >= w.start_at
            AND (w.end_at IS NULL OR now() <= w.end_at OR EXISTS (
                  SELECT 1 FROM exam_attempts a
                   WHERE a.exam_id = e.id AND a.student_id = get_my_student_id()))
            AND exam_targets_student(e.id, get_my_student_id())));
