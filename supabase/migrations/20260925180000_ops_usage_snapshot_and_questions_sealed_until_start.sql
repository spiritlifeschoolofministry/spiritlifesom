-- Merged from two migrations that shared version 20260925180000: ops_usage_snapshot.sql then questions_sealed_until_start.sql.
-- Production applied both together under this one version, so they stay one file.

-- ===== ops_usage_snapshot.sql =====
-- What the project is consuming, in one call.
--
-- Three numbers decide whether this project keeps working, and none of them is
-- reachable from an Edge Function on its own: the database size and the storage
-- totals live in schemas PostgREST does not expose, and a free-tier project
-- that quietly reaches its limit does not degrade -- it starts refusing writes,
-- which on this system means a student cannot submit a paper.
--
-- SECURITY DEFINER because storage.objects is not readable by the roles that
-- call this. It returns sizes only: no filenames, no owners, nothing about who
-- uploaded what.
CREATE OR REPLACE FUNCTION public.ops_usage_snapshot()
  RETURNS jsonb
  LANGUAGE sql
  SECURITY DEFINER
  SET search_path TO 'public', 'storage', 'pg_catalog'
AS $function$
  SELECT jsonb_build_object(
    'database_bytes', pg_database_size(current_database()),
    'storage_bytes', (
      SELECT COALESCE(SUM((metadata->>'size')::bigint), 0)
      FROM storage.objects
    ),
    'buckets', (
      SELECT COALESCE(jsonb_agg(bucket ORDER BY bucket->>'name'), '[]'::jsonb)
      FROM (
        SELECT jsonb_build_object(
                 'name', b.name,
                 'objects', COUNT(o.id),
                 'bytes', COALESCE(SUM((o.metadata->>'size')::bigint), 0)
               ) AS bucket
        FROM storage.buckets b
        LEFT JOIN storage.objects o ON o.bucket_id = b.id
        GROUP BY b.name
      ) per_bucket
    )
  );
$function$;

-- Only the service role should read this. It is not secret, but it is not
-- something a student session has any reason to ask for either.
REVOKE ALL ON FUNCTION public.ops_usage_snapshot() FROM PUBLIC, anon, authenticated;

-- ===== questions_sealed_until_start.sql =====
-- A paper stays sealed until the exam opens.
--
-- Starting early was already impossible: the lobby disables the button before
-- start_at and exam-start refuses outright, which is the layer that counts.
-- But the questions themselves were never gated on the clock. The sittable view
-- asked only whether the exam was published and whether the student was in its
-- audience — so from the moment a paper was published, anyone it targeted could
-- read every question straight from the API, hours or days ahead, without
-- starting anything and without leaving a trace.
--
-- Publishing is how staff tell a cohort an exam is coming. It should not also
-- hand them the paper.
--
-- The exam row stays visible before it opens, deliberately — a student needs to
-- see that it exists and when it starts. Only the questions wait.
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
    FROM public.exam_questions eq
    JOIN public.question_bank q ON q.id = eq.question_id
   WHERE get_my_role() = ANY (ARRAY['admin', 'teacher'])
      OR EXISTS (
           SELECT 1
             FROM public.exams e
            WHERE e.id = eq.exam_id
              AND e.status = ANY (ARRAY['published', 'in_progress', 'closed'])
              -- The seal. An attempt cannot exist before start_at either, so a
              -- resumed sitting is covered by the same condition.
              AND now() >= e.start_at
              AND public.exam_targets_student(e.id, public.get_my_student_id())
         );
