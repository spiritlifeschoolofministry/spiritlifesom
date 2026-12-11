import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

/**
 * Events the exam page may report. Anything else is ignored, so a student
 * calling this endpoint by hand cannot fill the record with noise.
 */
const CLIENT_EVENTS = new Set(["tab_switch", "fullscreen_exit", "paste_blocked", "large_insert", "focus_lost", "second_screen", "talking_detected", "extension_detected"]);

/**
 * An answer growing by at least this many characters, at at least this rate,
 * between two saves did not come from typing. 600 characters a minute is about
 * 120 words a minute — beyond a fast typist on a keyboard, let alone a phone.
 * The rate is measured from the previous save of that answer, so a student who
 * typed offline for a while and then reconnected is not caught by it.
 */
const BURST_CHARS = 200;

/** Seconds without a saved snapshot after which the server ends the sitting. */
const CAMERA_SILENCE_LIMIT = 180;
const BURST_CPM = 600;

/** The visible text of an answer, whatever shape it was saved in. */
const plainLength = (answer: unknown): number =>
  typeof answer === "string" ? answer.replace(/<[^>]+>/g, "").trim().length : 0;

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

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return new Response(JSON.stringify({ error: "Invalid token" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const { attempt_id, session_id, answers, event } = await req.json();
    if (!attempt_id || !session_id || !Array.isArray(answers)) {
      return new Response(JSON.stringify({ error: "Missing required fields" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Get the attempt to verify ownership and check status
    // Read with the service role: students no longer read exam_attempts
    // directly (20261203100000). Ownership is checked just below.
    const reader = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { persistSession: false } },
    );
    const { data: attempt, error: attemptError } = await reader
      .from("exam_attempts")
      // fullscreen_exits and suspicious_events are read below to build their
      // next value. They were missing from this list, so both came back
      // undefined: the exit counter reset to 1 every time, and each new
      // suspicious event overwrote the whole log instead of appending to it.
      .select("id, exam_id, student_id, started_at, submitted_at, server_deadline_at, active_session_id, tab_switch_count, status, fullscreen_exits, suspicious_events")
      .eq("id", attempt_id)
      .single();

    if (attemptError || !attempt) {
      return new Response(JSON.stringify({ error: "Attempt not found" }), { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Get student to verify ownership
    const { data: student } = await supabase
      .from("students")
      .select("id, profile_id")
      .eq("profile_id", user.id)
      .single();

    if (!student || student.id !== attempt.student_id) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Check if already submitted
    if (attempt.submitted_at) {
      return new Response(
        JSON.stringify({ error: "Exam already submitted", expired: true }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Check if deadline passed
    const now = new Date();
    const deadline = new Date(attempt.server_deadline_at);
    if (now > deadline) {
      return new Response(
        JSON.stringify({ error: "Exam time expired", expired: true }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Check session conflict
    if (attempt.active_session_id && attempt.active_session_id !== session_id) {
      return new Response(
        JSON.stringify({ error: "Another session has taken over", session_conflict: true }),
        { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // From here on every write uses the service role. The checks above have
    // established that this is the student's own sitting, still open, in its
    // own session — and students no longer have write access to exam_attempts,
    // exam_answers or exam_events themselves (20261128090000), because with it
    // a signed-in student could rewrite their own score, marks, deadline or
    // tab-switch count straight through the database API.
    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { persistSession: false } },
    );
    const nowIso = new Date().toISOString();

    // How each answer has grown since its last save, measured here where the
    // student cannot reach it. A paste blocked on the page can still be sent
    // to this endpoint by hand; the growth rate catches that too.
    const questionIds = answers.map((a: { question_id?: string }) => a.question_id).filter(Boolean);
    const { data: previous } = questionIds.length
      ? await admin
        .from("exam_answers")
        .select("question_id, answer, autosaved_at")
        .eq("attempt_id", attempt_id)
        .in("question_id", questionIds)
      : { data: [] };
    const before = new Map(
      ((previous ?? []) as { question_id: string; answer: unknown; autosaved_at: string | null }[])
        .map((row) => [row.question_id, row]),
    );
    const lengths: Record<string, number> = {};
    const bursts: { question_id: string; chars: number; seconds: number }[] = [];

    // Save/update answers.
    //
    // Write failures are reported, not swallowed. This loop used to ignore its
    // errors, so a rejected write looked identical to a successful one and the
    // runner would clear the answer as saved — the student loses work and
    // nobody finds out until the paper is marked.
    for (const ans of answers) {
      if (!ans.question_id) continue;

      const prior = before.get(ans.question_id);
      const newLength = plainLength(ans.answer);
      const grew = newLength - plainLength(prior?.answer);
      if (newLength !== plainLength(prior?.answer)) lengths[ans.question_id] = newLength;
      const since = Date.parse(prior?.autosaved_at ?? attempt.started_at ?? nowIso);
      const seconds = Math.max(5, (Date.now() - since) / 1000);
      if (grew >= BURST_CHARS && grew / (seconds / 60) >= BURST_CPM) {
        bursts.push({ question_id: ans.question_id, chars: grew, seconds: Math.round(seconds) });
      }

      const { error: saveError } = await admin
        .from("exam_answers")
        .upsert({
          attempt_id,
          question_id: ans.question_id,
          answer: ans.answer,
          time_spent_seconds: ans.time_spent_seconds || 0,
          autosaved_at: nowIso,
        }, { onConflict: "attempt_id,question_id" });

      if (saveError) {
        console.error("Autosave write error:", saveError, { attempt_id, question_id: ans.question_id });
        return new Response(
          JSON.stringify({ error: "Your answer could not be saved. Check your connection." }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
    }

    // The growth record: one row per save that changed anything, so how an
    // answer was built can be read back afterwards rather than only its final
    // form. Bursts get a row of their own, which the integrity review counts.
    const progressRows: { attempt_id: string; event_type: string; event_data: unknown }[] = [];
    if (Object.keys(lengths).length) {
      progressRows.push({ attempt_id, event_type: "answer_progress", event_data: { lengths } });
    }
    for (const burst of bursts) {
      progressRows.push({ attempt_id, event_type: "answer_burst", event_data: burst });
    }
    if (progressRows.length) {
      const { error: progressError } = await admin.from("exam_events").insert(progressRows);
      if (progressError) console.error("Progress log error:", progressError, { attempt_id });
    }

    // Log event if provided
    let limitExceeded: { reason: string; message: string } | null = null;

    if (event && event.type && CLIENT_EVENTS.has(String(event.type))) {
      const eventData = {
        type: event.type,
        ...event.data,
      };

      // Logged first, then counted. The counters used to be read, incremented
      // and written back, so two tab switches arriving together both read the
      // old value and one was lost — two real attempts show fewer switches on
      // their counter than in their log. Counting the log is race-free.
      const { error: eventError } = await admin.from("exam_events").insert({
        attempt_id,
        event_type: event.type,
        event_data: eventData,
      });
      if (eventError) console.error("Event log error:", eventError, { attempt_id, type: event.type });

      const updates: Record<string, unknown> = { last_heartbeat_at: nowIso };
      const countOf = async (type: string) => {
        const { count } = await admin
          .from("exam_events")
          .select("id", { count: "exact", head: true })
          .eq("attempt_id", attempt_id)
          .eq("event_type", type);
        return count ?? 0;
      };

      let tabSwitches = attempt.tab_switch_count || 0;
      let fullscreenExits = attempt.fullscreen_exits || 0;
      if (event.type === "tab_switch") {
        tabSwitches = await countOf("tab_switch");
        updates.tab_switch_count = tabSwitches;
      }
      if (event.type === "fullscreen_exit") {
        fullscreenExits = await countOf("fullscreen_exit");
        updates.fullscreen_exits = fullscreenExits;
      }

      const suspiciousEvents = attempt.suspicious_events || [];
      suspiciousEvents.push({ type: event.type, timestamp: nowIso, ...event.data });
      updates.suspicious_events = suspiciousEvents;

      const { error: eventUpdateError } = await admin
        .from("exam_attempts")
        .update(updates)
        .eq("id", attempt_id);
      if (eventUpdateError) console.error("Event update error:", eventUpdateError, { attempt_id, type: event.type });

      // Tell the runner when a limit has gone, so the decision to end the
      // sitting is made against the stored counters rather than a tab's own
      // idea of how many times it has been left.
      if (["tab_switch", "fullscreen_exit"].includes(event.type)) {
        const { data: exam } = await admin
          .from("exams")
          .select("max_tab_switches, max_fullscreen_exits, enforce_fullscreen")
          .eq("id", attempt.exam_id)
          .maybeSingle();

        const tabLimit = Number(exam?.max_tab_switches ?? 0);
        const fsLimit = Number(exam?.max_fullscreen_exits ?? 0);

        if (tabLimit > 0 && tabSwitches >= tabLimit) {
          limitExceeded = { reason: "tab_switch_exceeded", message: "Tab switch limit exceeded" };
        } else if (exam?.enforce_fullscreen && fsLimit > 0 && fullscreenExits >= fsLimit) {
          limitExceeded = { reason: "fullscreen_exceeded", message: "Fullscreen exit limit exceeded" };
        }
      }
    } else {
      // Just update heartbeat
      await admin
        .from("exam_attempts")
        .update({ last_heartbeat_at: nowIso })
        .eq("id", attempt_id);
    }

    // The camera and microphone are compulsory, and the exam page watches for
    // recording stopping — but the page is the student's to tamper with. So the
    // server checks too: if the newest saved snapshot or clip is older than
    // this, the sitting is ended, with the device recorded as the reason. The
    // page's own countdown fires well before, so an honest student who loses a
    // device sees the warning first.
    if (!limitExceeded) {
      const { data: rules } = await admin
        .from("exams")
        .select("enable_webcam_proctoring, enable_audio_proctoring, audio_clip_seconds")
        .eq("id", attempt.exam_id)
        .maybeSingle();
      const started = Date.parse(attempt.started_at ?? nowIso);
      const newest = async (table: string, column: string) => {
        const { data } = await admin.from(table).select(column).eq("attempt_id", attempt_id)
          .order(column, { ascending: false }).limit(1).maybeSingle();
        const at = (data as Record<string, string> | null)?.[column];
        return at ? Date.parse(at) : started;
      };
      const silentFor = async (table: string, column: string) => (Date.now() - await newest(table, column)) / 1000;
      const clipLimit = 2 * Math.max(15, Number(rules?.audio_clip_seconds ?? 60)) + 120;

      if (rules?.enable_webcam_proctoring && await silentFor("exam_snapshots", "captured_at") > CAMERA_SILENCE_LIMIT) {
        limitExceeded = { reason: "camera_blocked", message: "No camera picture was recorded for 3 minutes" };
      } else if (rules?.enable_audio_proctoring && await silentFor("exam_audio_clips", "recorded_at") > clipLimit) {
        limitExceeded = { reason: "microphone_blocked", message: "No sound was recorded for several minutes" };
      }
      if (limitExceeded) {
        await admin.from("exam_events").insert({
          attempt_id,
          event_type: "recording_stopped",
          event_data: { reason: limitExceeded.reason },
        });
      }
    }

    return new Response(
      JSON.stringify({ success: true, limit_exceeded: limitExceeded }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (error) {
    console.error("exam-autosave error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
