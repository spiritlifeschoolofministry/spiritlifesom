-- Students see their exam score only once results are released.
--
-- Students could read their own exam_attempts rows directly, score and all,
-- the moment a paper was marked: the pages hid it until release, the database
-- did not. A row policy cannot hide one column, and staff share the same
-- database role, so a column grant cannot do it either. Instead students read
-- their sittings through `my_exam_attempts`, which blanks the score until the
-- exam's results are released, and (in 20261203100000) lose direct read access
-- to exam_attempts.
--
-- This first step is additive and changes no one's access: it adds the view,
-- and moves the "is this the student's own sitting" checks that other policies
-- made by reading exam_attempts into SECURITY DEFINER functions, so those
-- policies keep working once students can no longer read the table.

-- Is this attempt the calling student's own? `mode`: 'any', 'open' (not yet
-- submitted) or 'in_progress' (status in_progress). Text id, because the
-- storage policies take it from a folder name.
CREATE OR REPLACE FUNCTION public.student_owns_attempt(p_attempt_id text, p_mode text DEFAULT 'any')
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.exam_attempts a
     WHERE a.id::text = p_attempt_id
       AND a.student_id = get_my_student_id()
       AND (p_mode = 'any'
            OR (p_mode = 'open' AND a.submitted_at IS NULL)
            OR (p_mode = 'in_progress' AND a.status = 'in_progress'))
  );
$$;

-- Has the calling student sat (or started) this exam?
CREATE OR REPLACE FUNCTION public.student_attempted_exam(p_exam_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.exam_attempts a
     WHERE a.exam_id = p_exam_id AND a.student_id = get_my_student_id()
  );
$$;

REVOKE ALL ON FUNCTION public.student_owns_attempt(text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.student_attempted_exam(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.student_owns_attempt(text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.student_attempted_exam(uuid) TO authenticated;

-- The same seven checks, now through the functions. Behaviour is unchanged.
DROP POLICY IF EXISTS answers_student_read_open ON public.exam_answers;
CREATE POLICY answers_student_read_open ON public.exam_answers
  FOR SELECT TO authenticated
  USING (student_owns_attempt(attempt_id::text, 'open'));

DROP POLICY IF EXISTS events_student_view_own ON public.exam_events;
CREATE POLICY events_student_view_own ON public.exam_events
  FOR SELECT TO authenticated
  USING (student_owns_attempt(attempt_id::text, 'any'));

DROP POLICY IF EXISTS "Students insert own snapshots" ON public.exam_snapshots;
CREATE POLICY "Students insert own snapshots" ON public.exam_snapshots
  FOR INSERT TO authenticated
  WITH CHECK (student_id = get_my_student_id() AND student_owns_attempt(attempt_id::text, 'in_progress'));

DROP POLICY IF EXISTS "Students insert own audio clips" ON public.exam_audio_clips;
CREATE POLICY "Students insert own audio clips" ON public.exam_audio_clips
  FOR INSERT TO authenticated
  WITH CHECK (student_id = get_my_student_id() AND student_owns_attempt(attempt_id::text, 'in_progress'));

DROP POLICY IF EXISTS "Students upload own proctor snapshots" ON storage.objects;
CREATE POLICY "Students upload own proctor snapshots" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'proctor-snapshots' AND public.student_owns_attempt((storage.foldername(name))[1], 'in_progress'));

DROP POLICY IF EXISTS "Students upload own proctor audio" ON storage.objects;
CREATE POLICY "Students upload own proctor audio" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'proctor-audio' AND public.student_owns_attempt((storage.foldername(name))[1], 'in_progress'));

DROP POLICY IF EXISTS exams_student_view ON public.exams;
CREATE POLICY exams_student_view ON public.exams
  FOR SELECT TO authenticated
  USING (((status = ANY (ARRAY['published'::text, 'in_progress'::text, 'closed'::text]))
          AND exam_targets_student(id, get_my_student_id()))
         OR student_attempted_exam(id));

-- What a student may see of their own sittings. The score, any legacy typed
-- score and the grading time are blank until the exam's results are released;
-- the regrade history, network address, device details and proctoring
-- counters are not shown at all.
CREATE OR REPLACE VIEW public.my_exam_attempts AS
  SELECT a.id,
         a.exam_id,
         a.student_id,
         a.started_at,
         a.submitted_at,
         a.server_deadline_at,
         a.status,
         a.submission_reason,
         a.auto_submitted,
         a.max_points,
         a.created_at,
         CASE WHEN e.results_released THEN a.score END AS score,
         CASE WHEN e.results_released THEN a.manual_score_override END AS manual_score_override,
         CASE WHEN e.results_released THEN a.graded_at END AS graded_at
    FROM public.exam_attempts a
    JOIN public.exams e ON e.id = a.exam_id
   WHERE a.student_id = get_my_student_id()
     AND is_profile_complete(auth.uid());

REVOKE ALL ON public.my_exam_attempts FROM PUBLIC, anon;
GRANT SELECT ON public.my_exam_attempts TO authenticated;

COMMENT ON VIEW public.my_exam_attempts IS
  'A student''s own exam sittings. score, manual_score_override and graded_at are null until the exam''s results are released.';
