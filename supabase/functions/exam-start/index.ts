import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Not authenticated" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );

    // question_bank is staff-only under RLS — it carries the answer key, so no
    // student may read it and none ever should. Every other table this function
    // touches has a student policy, so one caller-scoped client looked like
    // enough; the bank read then came back empty for students rather than
    // failing, and the empty result was reported as "Exam has no questions".
    // Staff previews sail through the same policy, so the paper looked fine
    // right up until a real student tried to sit it.
    //
    // Reading the bank with the service role is safe here: this function has
    // already established who the caller is and that they are entitled to this
    // exam, and it hands back only the shuffled id order — never the answers.
    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { persistSession: false } },
    );

    /**
     * Note that this student came to this exam, and what happened.
     *
     * Every refusal below used to leave nothing behind: a student turned away
     * looked identical to one who never opened the page, which is precisely
     * backwards — the turned-away student is the one who will be asking why.
     * Deliberately never awaited and never able to throw; the record is worth
     * having, but not at the cost of a sitting.
     */
    const noteAccess = (
      studentId: string | null,
      event: "refused" | "started" | "resumed",
      detail?: string,
    ) => {
      if (!studentId) return;
      admin
        .from("exam_access_events")
        .insert({
          student_id: studentId,
          exam_id: exam_id ?? null,
          event,
          detail: detail ?? null,
          user_agent: (req.headers.get("user-agent") ?? "").slice(0, 400),
        })
        .then(({ error }) => {
          if (error) console.error("Access log write failed:", error.message);
        });
    };

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return new Response(JSON.stringify({ error: "Invalid token" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const { exam_id, session_id, device_fingerprint, browser_install_id } = await req.json();

    // A random label the browser keeps, or null where storage is refused. Only
    // ever compared with other attempts at the same exam; see the column's own
    // comment for why the fingerprint above cannot do this job.
    const browserId = typeof browser_install_id === "string" && browser_install_id.length <= 64
      ? browser_install_id
      : null;
    if (!exam_id || !session_id) {
      return new Response(JSON.stringify({ error: "Missing exam_id or session_id" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Get exam and user's student record
    const [examRes, studentRes] = await Promise.all([
      supabase.from("exams").select("*").eq("id", exam_id).single(),
      supabase.from("students").select("id, profile_id, is_staff_preview").eq("profile_id", user.id).single(),
    ]);

    if (examRes.error || !examRes.data) {
      return new Response(JSON.stringify({ error: "Exam not found" }), { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    if (studentRes.error || !studentRes.data) {
      return new Response(JSON.stringify({ error: "Student record not found" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const exam = examRes.data;
    const student = studentRes.data;

    // Shape of the select below; the edge client is untyped.
    type ExistingAttempt = {
      id: string;
      status: string | null;
      submitted_at: string | null;
      device_fingerprint: string | null;
      tab_switch_count: number | null;
      fullscreen_exits: number | null;
    };

    // Check if student already has an active/submitted attempt
    // Service role: students no longer read exam_attempts directly. Filtered
    // to this student's own id, established above.
    const { data: existingAttempts } = await admin
      .from("exam_attempts")
      .select("id, status, submitted_at, device_fingerprint, tab_switch_count, fullscreen_exits")
      .eq("exam_id", exam_id)
      .eq("student_id", student.id);

    // submitted_at is the authority on whether a sitting is over, not the status
    // string. Matching status === "submitted" missed every attempt that had gone
    // straight to "graded" — which is most of them, since a paper with nothing
    // for a lecturer to mark is graded on submission — so a finished exam came
    // back as "active" and was handed to the student to resume and re-answer.
    const finished = (a: ExistingAttempt) => !!a.submitted_at || a.status !== "in_progress";
    const activeAttempt = existingAttempts?.find((a: ExistingAttempt) => !finished(a));
    const submittedAttempt = existingAttempts?.find((a: ExistingAttempt) => finished(a));

    // Resume, rather than refuse.
    //
    // The runner calls this endpoint on every mount, including when the student
    // taps Resume, so answering an unfinished attempt with 409 made a crashed
    // browser unrecoverable — the rules promise a resume and the list offers the
    // button, but both dead-ended here. Hand back the attempt already in flight:
    // its question order, option order and server deadline are the ones this
    // student was working to, and the runner reloads saved answers from
    // exam_answers.
    //
    // The session id has to move to this tab or exam-autosave, which rejects a
    // mismatched session, would refuse every save from the resumed sitting.
    if (activeAttempt) {
      // An attempt that already broke the rules is not resumable.
      //
      // The runner submits when a student passes the tab-switch or fullscreen
      // limit, but that call can fail — a dropped connection, a closed laptop,
      // or the rejected write this endpoint used to see — and the attempt then
      // stayed in_progress. Coming back here handed the paper straight back to
      // the student who had just been cut off. The counters are written by
      // exam-autosave before the submission is attempted, so they are the
      // authoritative record: if they show a breach, finish the attempt here
      // (through exam-submit, so it is graded and filed like any other) and
      // refuse entry either way.
      const tabLimit = Number(exam.max_tab_switches);
      const fsLimit = Number(exam.max_fullscreen_exits);
      const breach =
        tabLimit > 0 && (activeAttempt.tab_switch_count ?? 0) >= tabLimit
          ? { reason: "tab_switch_exceeded", message: "Your attempt was ended for exceeding the tab switch limit." }
          : exam.enforce_fullscreen && fsLimit > 0 && (activeAttempt.fullscreen_exits ?? 0) >= fsLimit
          ? { reason: "fullscreen_exceeded", message: "Your attempt was ended for leaving fullscreen too many times." }
          : null;

      if (breach) {
        try {
          const res = await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/exam-submit`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: authHeader,
              apikey: Deno.env.get("SUPABASE_ANON_KEY")!,
            },
            body: JSON.stringify({ attempt_id: activeAttempt.id, reason: breach.reason }),
          });
          if (!res.ok) console.error("Breach submit failed:", activeAttempt.id, res.status, await res.text());
        } catch (err) {
          console.error("Breach submit threw:", err);
        }
        return new Response(
          JSON.stringify({ error: `${breach.message} Ask your lecturer to reset your attempt if you believe this is wrong.` }),
          { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }

      // One device per sitting. A fresh tab or a browser restart on the same
      // machine still resumes, because the fingerprint is unchanged; a second
      // device cannot pick the paper up mid-flight.
      if (
        activeAttempt.device_fingerprint &&
        device_fingerprint &&
        activeAttempt.device_fingerprint !== device_fingerprint
      ) {
        noteAccess(student.id, "refused", "Attempt already open on another device");
        return new Response(
          JSON.stringify({
            error: "This exam was started on another device. Continue on that device, or ask your lecturer to reset your attempt.",
          }),
          { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }

      // Written with the service role: students can read their attempts but no
      // longer write them (20261128090000). Ownership is settled above.
      const { data: resumed, error: resumeError } = await admin
        .from("exam_attempts")
        .update({
          active_session_id: session_id,
          device_fingerprint,
          browser_install_id: browserId,
          last_heartbeat_at: new Date().toISOString(),
        })
        .eq("id", activeAttempt.id)
        .select()
        .single();

      if (resumeError || !resumed) {
        console.error("Resume attempt error:", resumeError);
        return new Response(JSON.stringify({ error: "Failed to resume your exam attempt" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      noteAccess(student.id, "resumed");
      return new Response(
        JSON.stringify({ attempt: resumed, resumed: true, server_now: new Date().toISOString() }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // One sitting each — the rules page says so, and without this a student
    // could submit and immediately sit the paper again for a second score.
    // Staff rehearsals are exempt so a dry run can be repeated.
    if (submittedAttempt && !student.is_staff_preview) {
      noteAccess(student.id, "refused", "Already submitted this exam");
      return new Response(
        JSON.stringify({ error: "You have already submitted this exam" }),
        { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Clear the rehearsal out of the way before starting another.
    //
    // exam_attempts is UNIQUE(exam_id, student_id), so exempting staff previews
    // from the check above was not enough on its own: the insert below hit the
    // constraint and the rehearsal came back as a bare 500. Answers and
    // snapshots cascade off the row, which is what a dry run wants — the
    // previous rehearsal is discarded, not kept alongside.
    if (submittedAttempt) {
      const { error: clearError } = await admin
        .from("exam_attempts")
        .delete()
        .eq("id", submittedAttempt.id);
      if (clearError) {
        console.error("Clear preview attempt error:", clearError);
        return new Response(
          JSON.stringify({ error: "Could not clear your previous preview attempt" }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
    }

    // Is this exam for this student at all?
    //
    // Nothing checked before now. target_audience was read nowhere, and the
    // visibility rule combined the named list with OR, so naming students
    // widened the audience rather than limiting it — an exam meant for three
    // people was startable by the whole cohort. Hiding a card was never the
    // control anyway: this endpoint is what creates an attempt, so this is
    // where the answer has to be enforced.
    //
    // Same function the policy and the question view call, so a student can
    // never be shown a paper the runner then refuses, or vice versa.
    const { data: isTargeted, error: targetError } = await admin.rpc("exam_targets_student", {
      p_exam_id: exam_id,
      p_student_id: student.id,
    });

    if (targetError) {
      console.error("Targeting check error:", targetError);
      return new Response(JSON.stringify({ error: "Could not check whether this exam is for you" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    if (!isTargeted) {
      noteAccess(student.id, "refused", "Not in this exam's audience");
      return new Response(
        JSON.stringify({ error: "This exam has not been set for you. Ask your lecturer if you think it should have been." }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Questions hang off an exam through exam_questions — question_bank has no
    // exam_id of its own. Querying it by exam_id failed at the schema level, and
    // because the error was dropped it surfaced as "Exam has no questions",
    // which is why no attempt had ever been created.
    const { data: links, error: linksError } = await supabase
      .from("exam_questions")
      .select("question_id, display_order")
      .eq("exam_id", exam_id)
      .order("display_order", { ascending: true });

    if (linksError) {
      console.error("Load exam questions error:", linksError);
      return new Response(JSON.stringify({ error: "Failed to load exam questions" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const linkedIds = (links ?? []).map((l) => l.question_id).filter(Boolean);
    if (linkedIds.length === 0) {
      noteAccess(student.id, "refused", "Exam has no questions");
      return new Response(JSON.stringify({ error: "Exam has no questions" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const { data: questions, error: questionsError } = await admin
      .from("question_bank")
      .select("id, options, points")
      .in("id", linkedIds);

    if (questionsError) {
      console.error("Load question bank error:", questionsError);
      return new Response(JSON.stringify({ error: "Failed to load exam questions" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    if (!questions || questions.length === 0) {
      noteAccess(student.id, "refused", "Exam has no questions");
      return new Response(JSON.stringify({ error: "Exam has no questions" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Honour the builder's toggles rather than always shuffling. linkedIds is
    // already in display_order, so the un-randomised path is the order the
    // teacher set.
    // Shape of the select above. Without it `byId.get()` yields unknown and
    // reading `.options` off it does not type-check.
    type BankQuestion = { id: string; options: unknown; points: number | null };
    const byId = new Map<string, BankQuestion>(
      questions.map((q: BankQuestion) => [q.id, q]),
    );
    let questionIds = linkedIds.filter((qid) => byId.has(qid));
    if (exam.randomize_questions) {
      questionIds = shuffle(questionIds);
    }

    const perAttempt = exam.questions_per_attempt;
    if (perAttempt && perAttempt > 0 && perAttempt < questionIds.length) {
      questionIds = questionIds.slice(0, perAttempt);
    }

    // Build option_orders: for each question, shuffle its options
    const optionOrders: Record<string, number[]> = {};
    if (exam.randomize_options) {
      for (const qid of questionIds) {
        const q = byId.get(qid);
        const options = q?.options;
        if (Array.isArray(options) && options.length > 0) {
          const indices = Array.from({ length: options.length }, (_, i) => i);
          optionOrders[qid] = shuffle(indices);
        }
      }
    }

    // Entry window.
    //
    // The exam's own window is authoritative here, not just in the lobby: a
    // request can arrive straight from the runner. late_entry_cutoff_minutes
    // was stored and never read, so a student could stroll in at any point
    // before the exam closed.
    // The window this student is working to, which is not always the paper's.
    //
    // A concession used to mean reopening the exam for the whole cohort or
    // building the student a duplicate of it; both were done in September, and
    // both say something false about the sitting. An override replaces one or
    // both ends for one student, and the same function answers here and on the
    // page that tells them when their paper closes — so what a student is told
    // and what they are allowed can never drift apart.
    const { data: windowRows, error: windowError } = await admin
      .rpc("exam_window_for", { p_exam_id: exam_id, p_student_id: student.id });

    if (windowError) {
      console.error("Resolve exam window error:", windowError);
      return new Response(JSON.stringify({ error: "Could not work out when this exam is open for you" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const resolved = Array.isArray(windowRows) ? windowRows[0] : windowRows;
    const nowMs = Date.now();
    const startMs = new Date(resolved?.start_at ?? exam.start_at).getTime();
    const endMs = new Date(resolved?.end_at ?? exam.end_at).getTime();
    const hasOverride = !!resolved?.overridden;

    if (nowMs < startMs) {
      noteAccess(student.id, "refused", hasOverride ? "Arrived before their own opening time" : "Arrived before the exam opened");
      return new Response(JSON.stringify({ error: "This exam has not opened yet" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    if (nowMs > endMs) {
      noteAccess(student.id, "refused", hasOverride ? "Arrived after their own closing time" : "Arrived after the exam closed");
      return new Response(JSON.stringify({ error: "This exam has closed" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    // Late entry off used to refuse from the instant after start_at, which made
    // an exam saved with the builder's default impossible to start: a student
    // clicking Start a second after it opened was already late. Off now means a
    // short grace instead of none. Kept in step with entryClosesAt() in
    // src/lib/exam-utils.ts, which is what lets the lobby say when entry shuts
    // rather than offering a Start button that dead-ends here.
    const NO_LATE_ENTRY_GRACE_MINUTES = 5;
    const cutoff = exam.allow_late_entry
      ? Number(exam.late_entry_cutoff_minutes) || 0
      : NO_LATE_ENTRY_GRACE_MINUTES;
    const entryClosesMs = cutoff ? Math.min(startMs + cutoff * 60 * 1000, endMs) : endMs;

    if (nowMs > entryClosesMs) {
      const minutes = Math.round((entryClosesMs - startMs) / 60000);
      noteAccess(student.id, "refused", `Entry closed ${minutes} minutes after the exam opened`);
      return new Response(
        JSON.stringify({
          error: exam.allow_late_entry
            ? `Entry closed ${minutes} minutes after the exam opened. Ask your lecturer if you need to be let in.`
            : `This exam does not allow late entry. Entry closed ${minutes} minutes after it opened. Ask your lecturer if you need to be let in.`,
        }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Calculate server deadline, capped at the exam's closing time.
    //
    // Uncapped, starting a 60-minute paper 10 minutes before the window shuts
    // handed out the full hour and let the sitting run well past the close.
    const durationMinutes = exam.duration_minutes || 60;
    const serverDeadline = new Date(
      Math.min(nowMs + durationMinutes * 60 * 1000, endMs),
    ).toISOString();

    // What this sitting is marked out of.
    //
    // Recorded per attempt rather than read back off the exam, because the exam
    // is the whole paper and this is the part of it the student was given. With
    // questions_per_attempt they differ already; with count_best_n they differ
    // again, and an exam edited later must not restate what an earlier student
    // was marked against.
    //
    // Best-n takes the highest-valued questions served, which is the ceiling a
    // student could reach — the marks themselves decide which ones actually
    // count, and that is settled at submission.
    const pointsOf = (qid: string) => Number(byId.get(qid)?.points) || 0;
    const servedPoints = questionIds.map(pointsOf).sort((a, b) => b - a);
    const bestN = Number(exam.count_best_n) || 0;
    const counted = bestN > 0 ? servedPoints.slice(0, bestN) : servedPoints;
    const maxPoints = counted.reduce((sum, p) => sum + p, 0);

    // Create exam attempt — with the service role, for the same reason as the
    // resume above. Every value here is set by this function, never the client.
    const { data: attempt, error: createError } = await admin
      .from("exam_attempts")
      .insert({
        exam_id,
        student_id: student.id,
        question_order: questionIds,
        option_orders: optionOrders,
        server_deadline_at: serverDeadline,
        device_fingerprint,
        browser_install_id: browserId,
        ip_address: req.headers.get("x-forwarded-for") || "unknown",
        user_agent: req.headers.get("user-agent") || "unknown",
        active_session_id: session_id,
        max_points: maxPoints,
      })
      .select()
      .single();

    if (createError || !attempt) {
      console.error("Create attempt error:", createError);
      // The database's own words, not just "failed": a rejected insert is
      // otherwise a dead end for whoever has to work out why.
      return new Response(
        JSON.stringify({ error: `Failed to create exam attempt${createError?.message ? `: ${createError.message}` : ""}` }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    noteAccess(student.id, "started");
    return new Response(
      JSON.stringify({ attempt, server_now: new Date().toISOString() }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (error) {
    console.error("exam-start error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
