-- Students read their sittings only through my_exam_attempts (20261203090000),
-- which blanks the score until results are released. Applied once the student
-- pages had switched to the view, so nobody's list of papers went blank.
--
-- Staff keep full access through attempts_staff_all. Every server function
-- reads and writes exam_attempts with the service role, and the policies that
-- check ownership now do so through student_owns_attempt() and
-- student_attempted_exam(), so none of them depend on this policy.
DROP POLICY IF EXISTS attempts_student_read ON public.exam_attempts;
