import { useEffect, useRef, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from '@/integrations/supabase/types';
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { QuestionRenderer } from "@/components/exam/QuestionRenderer";
import WebcamProctor from "@/components/exam/WebcamProctor";
import AudioProctor, { canRecordAudio } from "@/components/exam/AudioProctor";
import { detectExtensions, hasExtraScreen, onScreenChange } from "@/lib/exam-precheck";
import { browserInstallId, formatDuration, generateFingerprint, generateSessionId, isAnswered } from "@/lib/exam-utils";
import { fullscreenSupported, isFullscreen, requestFullscreen, exitFullscreen, onFullscreenChange } from "@/lib/fullscreen";
import { edgeErrorMessage } from "@/lib/edge-error";
import { AlertTriangle, ChevronLeft, ChevronRight, Send, ShieldAlert } from "lucide-react";
import { toast } from "sonner";

/**
 * The most characters one edit may add to a written answer. Typing adds one at
 * a time and a phone's word suggestions a word; dictation a phrase. A block
 * larger than this arrived from somewhere else.
 */
const MAX_SINGLE_INSERT = 60;

/**
 * How long a student has to restore a lost camera or microphone.
 *
 * Ten seconds was written for a desktop, where losing a device means another
 * application grabbed it and the student is sitting right there. On a phone it
 * is not a grace period at all: iOS ends the camera and microphone tracks
 * outright when the screen locks, a call arrives, or the student switches app,
 * and an iPhone locks itself after thirty seconds by default. A student pausing
 * to think could lose the paper before noticing anything had happened — which
 * is how Yetunde Sansa's September sitting ended, submitted as
 * microphone_blocked with nothing saved.
 *
 * A minute is long enough to answer a call, dismiss it, and come back. The
 * device is retried throughout, so a sitting that recovers never reaches the
 * end of the window at all.
 */
const GRACE_SECONDS = 60;

export default function ExamRunner() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [exam, setExam] = useState<Tables<'exams'> | null>(null);
  const [attempt, setAttempt] = useState<Tables<'exam_attempts'> | null>(null);
  const [questions, setQuestions] = useState<Tables<'exam_question_paper'>[]>([]);
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [dirty, setDirty] = useState<Set<string>>(new Set());
  const [idx, setIdx] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [tabSwitches, setTabSwitches] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [warning, setWarning] = useState<string | null>(null);
  // Set while the student is outside fullscreen on an exam that requires it:
  // the paper is covered until they come back.
  const [fullscreenBlocked, setFullscreenBlocked] = useState(false);
  const [fullscreenExits, setFullscreenExits] = useState(0);
  // Filled in when a submission could not be recorded. The sitting stays locked
  // rather than dropping the student back on the exam list, which is what let a
  // failed auto-submit be shrugged off and the paper resumed.
  const [submitFailed, setSubmitFailed] = useState<string | null>(null);
  const [deviceGrace, setDeviceGrace] = useState<{ device: string; reason: string; secondsLeft: number } | null>(null);
  // Bumped when a device comes back, to remount the proctors onto a fresh stream.
  const [proctorEpoch, setProctorEpoch] = useState(0);
  const sessionIdRef = useRef(generateSessionId());
  // Mirrors of the answer state, so the autosave callback can stay stable.
  const answersRef = useRef<Record<string, unknown>>({});
  const dirtyRef = useRef<Set<string>>(new Set());
  const submittedRef = useRef(false);
  // Counters read by the event handlers. State alone went stale inside the
  // listeners, which is how the third tab switch could be counted as the first.
  // Client clock minus server clock, in ms. Zero until exam-start answers.
  const clockOffsetRef = useRef(0);
  const tabSwitchesRef = useRef(0);
  const fullscreenExitsRef = useRef(0);
  // One grace window per device: a revoked camera fires several signals, and
  // each must not restart the countdown.
  const gracedDevicesRef = useRef<Set<string>>(new Set());
  const questionStartRef = useRef(Date.now());

  // --- Load + start ---
  useEffect(() => {
    (async () => {
      const { data: e } = await supabase.from("exams").select("*").eq("id", id).maybeSingle();
      if (!e) { toast.error("Exam not found"); navigate("/student/exams"); return; }
      setExam(e);

      const { data, error } = await supabase.functions.invoke("exam-start", {
        body: {
          exam_id: id,
          session_id: sessionIdRef.current,
          device_fingerprint: generateFingerprint(),
          browser_install_id: browserInstallId(),
        },
      });
      if (error || data?.error) {
        toast.error(await edgeErrorMessage(error, data, "Could not start exam"));
        navigate("/student/exams");
        return;
      }
      const att = data.attempt;
      // How far this device's clock is from the server's.
      //
      // The countdown used to compare the server's deadline against Date.now(),
      // so a phone running twenty minutes fast was auto-submitted twenty minutes
      // early — students lost most of a paper, and one lost all of it before
      // writing a word. The offset is measured once here and every later reading
      // is corrected by it, which is what makes the clock the server's rather
      // than the handset's. A device with no skew gives an offset near zero and
      // nothing changes.
      if (data.server_now) {
        const parsed = Date.parse(data.server_now);
        if (!Number.isNaN(parsed)) clockOffsetRef.current = Date.now() - parsed;
      }
      setAttempt(att);

      const qIds = att.question_order ?? [];
      // exam_question_paper, not question_bank: the bank is staff-only under RLS
      // and carries the answer key. The view exposes just the sittable columns.
      const { data: qs } = await supabase
        .from("exam_question_paper")
        .select("*")
        .eq("exam_id", id!)
        .in("id", qIds);
      const ordered = qIds.map((qid: string) => qs?.find((q) => q.id === qid)).filter(Boolean);
      setQuestions(ordered);

      // Load saved answers
      const { data: saved } = await supabase.from("exam_answers").select("*").eq("attempt_id", att.id);
      const map: Record<string, unknown> = {};
      (saved ?? []).forEach((a) => { map[a.question_id] = a.answer; });
      answersRef.current = map;
      setAnswers(map);
      tabSwitchesRef.current = att.tab_switch_count ?? 0;
      fullscreenExitsRef.current = att.fullscreen_exits ?? 0;
      setTabSwitches(tabSwitchesRef.current);
      setFullscreenExits(fullscreenExitsRef.current);
      // The lobby asks for fullscreen on the click that starts the exam, but the
      // browser can refuse it. Gate the paper rather than opening it anyway.
      // Only gate the paper on fullscreen where fullscreen is actually
      // obtainable. On a device without the API the overlay could never be
      // dismissed, so enforcing it here locked the student out of an exam they
      // were entitled to sit; the setting is treated as unenforceable instead.
      if (e.enforce_fullscreen && fullscreenSupported() && !isFullscreen()) setFullscreenBlocked(true);
    })();
  }, [id, navigate]);

  // --- Server-driven countdown ---
  useEffect(() => {
    if (!attempt) return;
    const calc = () => {
      // Date.now() corrected onto the server's clock, never the raw device time.
      const serverNow = Date.now() - clockOffsetRef.current;
      const remain = Math.floor((new Date(attempt.server_deadline_at).getTime() - serverNow) / 1000);
      setSecondsLeft(Math.max(0, remain));
      if (remain <= 0 && !submittedRef.current) submitExam("timeout");
    };
    calc();
    const t = setInterval(calc, 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line
  }, [attempt]);

  // --- Autosave loop ---
  //
  // Reads pending work from refs rather than state on purpose. With `answers`
  // and `dirty` as dependencies this callback changed identity on every
  // keystroke, which tore down and recreated the interval below — so a student
  // answering steadily kept restarting the countdown and the autosave never
  // fired at all.
  const autosave = useCallback(async (
    event?: { type: string; data?: unknown },
    opts?: { force?: boolean },
  ) => {
    if (!attempt) return;
    if (submittedRef.current && !opts?.force) return;
    const dirtyIds = Array.from(dirtyRef.current);
    const payload = dirtyIds.map((qid) => ({
      question_id: qid,
      answer: answersRef.current[qid],
      time_spent_seconds: 0,
    }));
    const { data, error } = await supabase.functions.invoke("exam-autosave", {
      body: { attempt_id: attempt.id, session_id: sessionIdRef.current, answers: payload, event },
    });
    if (data?.session_conflict) {
      setWarning("Another session has taken over this exam.");
      submittedRef.current = true;
      navigate("/student/exams");
      return;
    }
    if (data?.expired) {
      submitExam("timeout");
      return;
    }
    if (!error && !data?.error) {
      // Clear only what this call actually saved; anything answered while the
      // request was in flight has to stay pending.
      const remaining = new Set(dirtyRef.current);
      dirtyIds.forEach((qid) => remaining.delete(qid));
      dirtyRef.current = remaining;
      setDirty(remaining);
    }
    // The server counts the breaches, so it decides when a sitting is over: its
    // counters survive a reload, and the client's do not.
    if (data?.limit_exceeded?.reason) {
      toast.error(`${data.limit_exceeded.message} — submitting your exam`);
      await submitExam(data.limit_exceeded.reason);
    }
    return data;
    // eslint-disable-next-line
  }, [attempt, navigate]);

  useEffect(() => {
    if (!exam) return;
    const interval = setInterval(() => autosave(), (exam.autosave_interval_seconds ?? 15) * 1000);
    return () => clearInterval(interval);
  }, [exam, autosave]);

  // --- Anti-cheat handlers ---
  useEffect(() => {
    if (!exam) return;

    const onVisibility = () => {
      if (document.hidden) {
        if (submittedRef.current) return;
        const next = tabSwitchesRef.current + 1;
        tabSwitchesRef.current = next;
        setTabSwitches(next);
        // The submission itself is driven by the server's reply to this call —
        // it holds the authoritative count. Warn locally in the meantime.
        autosave({ type: "tab_switch", data: { count: next } });
        if (next < exam.max_tab_switches) {
          setWarning(`Warning: ${next}/${exam.max_tab_switches} tab switches used. Exam will auto-submit at the limit.`);
        }
      }
    };

    const onCopy = (e: Event) => { e.preventDefault(); toast.warning("Copy disabled"); };

    // Pasting is refused and recorded. The shortcut block above only ever
    // stopped Ctrl+V on a keyboard; the browser's own paste — a long-press
    // "Paste" on a phone, Shift+Insert, the Edit menu — went straight in and
    // left no trace, and two-thirds of sittings are on phones. Drag-and-drop of
    // text is the same thing by another route.
    const onPaste = (e: ClipboardEvent) => {
      if (submittedRef.current) return;
      e.preventDefault();
      const chars = e.clipboardData?.getData("text")?.length ?? 0;
      toast.error("Pasting is not allowed in this exam. Type your answer.");
      autosave({ type: "paste_blocked", data: { chars, via: "paste" } });
    };
    const onDrop = (e: DragEvent) => {
      if (submittedRef.current) return;
      e.preventDefault();
      const chars = e.dataTransfer?.getData("text")?.length ?? 0;
      toast.error("Dropping text into the exam is not allowed. Type your answer.");
      autosave({ type: "paste_blocked", data: { chars, via: "drop" } });
    };

    // Leaving the app without hiding the tab: split screen and floating
    // windows on a phone, or another window on a computer, keep the page
    // "visible", so visibilitychange never fires. Recorded with how long it
    // lasted; it does not count towards the tab-switch limit, because opening
    // a notification looks the same.
    let blurredAt: number | null = null;
    const onBlur = () => {
      if (submittedRef.current || document.hidden) return;
      blurredAt = Date.now();
    };
    const onFocus = () => {
      if (blurredAt === null) return;
      const seconds = Math.round((Date.now() - blurredAt) / 1000);
      blurredAt = null;
      if (submittedRef.current || seconds < 3) return;
      autosave({ type: "focus_lost", data: { seconds } });
    };
    const onContext = (e: Event) => { e.preventDefault(); };
    const onKey = (e: KeyboardEvent) => {
      if (!exam.block_shortcuts) return;
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && ["c", "v", "x", "a", "p", "s", "u"].includes(k)) {
        e.preventDefault(); toast.warning("Shortcut disabled");
      }
      if (k === "f12" || (e.ctrlKey && e.shiftKey && ["i", "j", "c"].includes(k))) {
        e.preventDefault(); toast.warning("Devtools blocked");
      }
    };
    const onFsChange = () => {
      // Submitting leaves fullscreen by design, and the browser fires this
      // before the page changes — so the student was told off for exiting
      // fullscreen as their paper went in. Only flag it while the exam is live.
      if (submittedRef.current) return;
      if (!exam.enforce_fullscreen || !fullscreenSupported()) return;

      if (!isFullscreen()) {
        // Leaving fullscreen now has a consequence. It used to be recorded and
        // warned about and nothing else, so a student could drop out of
        // fullscreen on the first question and sit the rest of the paper with
        // the rest of their desktop in view. The questions are covered until
        // they come back, the exit is counted, and the count is what the server
        // measures against the limit.
        const next = fullscreenExitsRef.current + 1;
        fullscreenExitsRef.current = next;
        setFullscreenExits(next);
        setFullscreenBlocked(true);
        autosave({ type: "fullscreen_exit", data: { count: next } });
        toast.error(`You left fullscreen (${next}/${exam.max_fullscreen_exits}). Return to fullscreen to carry on.`);
      } else {
        setFullscreenBlocked(false);
      }
    };
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!submittedRef.current) {
        e.preventDefault(); e.returnValue = "";
      }
    };

    document.addEventListener("visibilitychange", onVisibility);
    document.addEventListener("copy", onCopy);
    document.addEventListener("cut", onCopy);
    document.addEventListener("paste", onPaste, true);
    document.addEventListener("drop", onDrop, true);
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", onFocus);
    document.addEventListener("contextmenu", onContext);
    document.addEventListener("keydown", onKey);
    const offFsChange = onFullscreenChange(onFsChange);

    // A monitor plugged in mid-exam. Recorded, not counted against a limit:
    // a laptop lid or docking station can trigger it innocently.
    const onScreens = () => {
      if (submittedRef.current || hasExtraScreen() !== true) return;
      toast.error("A second monitor was connected. This has been recorded.");
      autosave({ type: "second_screen", data: {} });
    };
    const offScreens = onScreenChange(onScreens);
    if (hasExtraScreen() === true) onScreens();

    // Helper extensions that start injecting during the exam. Each name is
    // reported once; see detectExtensions for why this is only a hint.
    const reportedExtensions = new Set<string>();
    const scanExtensions = () => {
      if (submittedRef.current) return;
      const fresh = detectExtensions().filter((n) => !reportedExtensions.has(n));
      if (!fresh.length) return;
      fresh.forEach((n) => reportedExtensions.add(n));
      autosave({ type: "extension_detected", data: { names: fresh } });
    };
    const extTimer = setInterval(scanExtensions, 30_000);
    const extFirst = setTimeout(scanExtensions, 3_000);
    window.addEventListener("beforeunload", onBeforeUnload);

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      offScreens();
      clearInterval(extTimer);
      clearTimeout(extFirst);
      document.removeEventListener("copy", onCopy);
      document.removeEventListener("cut", onCopy);
      document.removeEventListener("paste", onPaste, true);
      document.removeEventListener("drop", onDrop, true);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("contextmenu", onContext);
      document.removeEventListener("keydown", onKey);
      offFsChange();
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }, [exam, autosave]);

  const updateAnswer = (qid: string, val: unknown) => {
    // A single edit that adds a large block of text did not come from typing.
    // This is the one place every route ends up — a phone's clipboard chip,
    // autofill, a paste the event handler above did not see — so it is checked
    // here as well. The edit is refused and recorded; the answer keeps what the
    // student had typed. Dictation adds a phrase at a time, well under this.
    const before = answersRef.current[qid];
    if (typeof val === "string" && !submittedRef.current) {
      const added = val.length - (typeof before === "string" ? before.length : 0);
      if (added > MAX_SINGLE_INSERT) {
        toast.error("That added a large block of text at once, which is not allowed. Type your answer.");
        autosave({ type: "large_insert", data: { chars: added, question_id: qid } });
        return;
      }
    }
    answersRef.current = { ...answersRef.current, [qid]: val };
    dirtyRef.current = new Set(dirtyRef.current).add(qid);
    setAnswers(answersRef.current);
    setDirty(dirtyRef.current);
  };

  /**
   * Losing a required device ends the exam — but not instantly.
   *
   * Entry is gated on the camera and microphone working, so carrying on without
   * one would let a student switch it off the moment the paper opened and sit
   * the rest unmonitored. Submitting on the first dropped signal was too harsh
   * the other way: a device grabbed by another app, or a laptop waking from
   * sleep, ended an otherwise honest sitting. So the student is told what
   * happened and given GRACE_SECONDS to put it right. The device is retried
   * throughout that window, so plugging the camera back in or re-allowing it
   * picks the sitting straight back up; only if the window runs out is the
   * exam submitted, with the reason recorded.
   */
  const beginDeviceGrace = useCallback((device: string, reason: string) => {
    if (submittedRef.current) return;
    if (gracedDevicesRef.current.has(device)) return;
    gracedDevicesRef.current.add(device);
    toast.error(`${reason}. Restore it within ${GRACE_SECONDS}s or your exam will be submitted.`);
    setDeviceGrace({ device, reason, secondsLeft: GRACE_SECONDS });
  }, []);

  const handleCameraLost = useCallback((reason: string) => {
    beginDeviceGrace("camera", reason);
  }, [beginDeviceGrace]);

  // When the last snapshot and audio clip were saved. Recording can stop
  // without the device ever reporting it — the camera gives no picture, an
  // upload keeps failing, the recorder never starts — and sittings ran for up
  // to 19 minutes like that. The watchdog below treats a long silence as the
  // device being lost.
  const lastSnapshotAtRef = useRef(Date.now());
  const lastClipAtRef = useRef(Date.now());
  const onSnapshotSaved = useCallback(() => { lastSnapshotAtRef.current = Date.now(); }, []);
  const onClipSaved = useCallback(() => { lastClipAtRef.current = Date.now(); }, []);

  /**
   * Losing the microphone is treated exactly as losing the camera: entry was
   * gated on it working.
   */
  const handleMicLost = useCallback((reason: string) => {
    beginDeviceGrace("microphone", reason);
  }, [beginDeviceGrace]);

  useEffect(() => {
    if (!exam || !attempt) return;
    // Counted from now, so a resumed paper is not caught by the gap before it.
    lastSnapshotAtRef.current = Date.now();
    lastClipAtRef.current = Date.now();
    const snapshotLimit = Math.max(90, 3 * (exam.snapshot_interval_seconds ?? 30)) * 1000;
    const clipLimit = (2 * Math.max(15, exam.audio_clip_seconds ?? 60) + 30) * 1000;
    const timer = setInterval(() => {
      if (submittedRef.current) return;
      const now = Date.now();
      if (exam.enable_webcam_proctoring && now - lastSnapshotAtRef.current > snapshotLimit) {
        lastSnapshotAtRef.current = now;
        beginDeviceGrace("camera", "No camera picture has been recorded for a while");
      }
      if (exam.enable_audio_proctoring && now - lastClipAtRef.current > clipLimit) {
        lastClipAtRef.current = now;
        beginDeviceGrace("microphone", "No sound has been recorded for a while");
      }
    }, 10_000);
    return () => clearInterval(timer);
  }, [exam, attempt, beginDeviceGrace]);

  const submitExam = async (reason: string) => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setSubmitting(true);
    // Forced, because the guard above has already been set: without this the
    // flush returned immediately and every answer since the last autosave —
    // in practice all of them — was lost.
    await autosave(undefined, { force: true });

    // Retried, because this is the call that ends the sitting. A single failed
    // attempt used to be reported in a toast and then the student was sent back
    // to the exam list, where the paper — still open in the database — offered
    // itself for resuming: an auto-submission for cheating became a warning the
    // student could click past.
    let lastError: string | null = null;
    for (let attemptNo = 0; attemptNo < 3; attemptNo++) {
      if (attemptNo > 0) await new Promise((r) => setTimeout(r, 1000 * attemptNo));
      const { data, error } = await supabase.functions.invoke("exam-submit", {
        body: { attempt_id: attempt.id, reason },
      });
      const failure = data?.success ? null : await edgeErrorMessage(error, data, "Submission failed");
      // An attempt already closed server-side is a success from here.
      if (!failure || /already submitted/i.test(failure)) {
        toast.success("Exam submitted");
        void exitFullscreen();
        navigate("/student/exams");
        return;
      }
      lastError = failure;
      console.error("exam-submit failed:", lastError);
    }

    // Still not recorded. Stay on this screen: the paper is closed to the
    // student either way, and the next exam-start will finish the attempt off.
    setSubmitting(false);
    setSubmitFailed(lastError);
    toast.error("Your exam could not be submitted. Do not close this page.");
  };

  // Keep trying the lost device for as long as the countdown runs.
  //
  // Ten seconds is not long enough to reload a page, and it should not have to
  // be: if the camera comes back — the app that grabbed it released it, the
  // cable went back in, the permission was re-allowed — the sitting simply
  // continues. The proctors are remounted so they pick up a live stream again.
  useEffect(() => {
    if (!deviceGrace) return;
    let cancelled = false;
    const probe = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia(
          deviceGrace.device === "camera" ? { video: true } : { audio: true },
        );
        stream.getTracks().forEach((t) => t.stop());
        if (cancelled || submittedRef.current) return;
        // A working microphone is no use if this browser cannot record it;
        // without this the paper would "restore" and lose it again forever.
        if (deviceGrace.device === "microphone" && !canRecordAudio()) return;
        gracedDevicesRef.current.delete(deviceGrace.device);
        setDeviceGrace(null);
        setProctorEpoch((n) => n + 1);
        toast.success(`${deviceGrace.device === "camera" ? "Camera" : "Microphone"} restored — carry on.`);
      } catch {
        // Still gone. The countdown in the effect below keeps running.
      }
    };
    probe();
    const t = setInterval(probe, 1000);
    return () => { cancelled = true; clearInterval(t); };
  }, [deviceGrace]);

  // Runs the grace countdown, then submits. Kept as an effect rather than a
  // timeout inside beginDeviceGrace so the remaining seconds can be shown, and
  // so a submission from any other cause cancels it.
  useEffect(() => {
    if (!deviceGrace) return;
    if (deviceGrace.secondsLeft <= 0) {
      submitExam(deviceGrace.device === "camera" ? "camera_blocked" : "microphone_blocked");
      setDeviceGrace(null);
      return;
    }
    const t = setTimeout(() => {
      if (submittedRef.current) { setDeviceGrace(null); return; }
      setDeviceGrace((g) => (g ? { ...g, secondsLeft: g.secondsLeft - 1 } : g));
    }, 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deviceGrace]);

  if (!exam || !attempt || !questions.length) {
    return <div className="min-h-screen flex items-center justify-center bg-background"><p>Loading exam…</p></div>;
  }

  // A submission that could not be recorded ends the sitting here rather than
  // sending the student back to a list where the paper is still resumable.
  if (submitFailed) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-6">
        <Card className="max-w-md p-6 text-center space-y-3">
          <AlertTriangle className="w-8 h-8 text-destructive mx-auto" />
          <h1 className="text-lg font-bold">Your exam is closed</h1>
          <p className="text-sm text-muted-foreground">
            Your answers were saved, but this device could not record the submission ({submitFailed}). Your attempt is
            finished — show this screen to your invigilator or contact your lecturer. Do not start the exam again.
          </p>
          <Button variant="outline" onClick={() => navigate("/student/exams")}>Back to my exams</Button>
        </Card>
      </div>
    );
  }

  const current = questions[idx];
  const optOrder = (attempt.option_orders as Record<string, number[]>)?.[current.id] ?? null;
  const answeredCount = questions.filter((q) => isAnswered(q, answers[q.id])).length;
  const progress = (answeredCount / questions.length) * 100;
  const urgent = secondsLeft < 300;

  return (
    <div className="min-h-screen bg-background select-none" onCopy={(e) => e.preventDefault()}>
      {exam.enable_webcam_proctoring && (
        <WebcamProctor
          key={`cam-${proctorEpoch}`}
          onCameraLost={handleCameraLost}
          onCaptured={onSnapshotSaved}
          attemptId={attempt.id}
          examId={exam.id}
          studentId={attempt.student_id}
          intervalSeconds={exam.snapshot_interval_seconds ?? 30}
        />
      )}
      {exam.enable_audio_proctoring && (
        <AudioProctor
          key={`mic-${proctorEpoch}`}
          onMicLost={handleMicLost}
          onCaptured={onClipSaved}
          attemptId={attempt.id}
          examId={exam.id}
          studentId={attempt.student_id}
          clipSeconds={exam.audio_clip_seconds ?? 60}
          onTalking={(seconds) => {
            if (submittedRef.current) return;
            autosave({ type: "talking_detected", data: { seconds } });
          }}
        />
      )}
      {/* Top bar */}
      <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground truncate">{exam.title}</p>
            <p className="text-[10px] text-muted-foreground">
              Q {idx + 1}/{questions.length} · Tab switches: {tabSwitches}/{exam.max_tab_switches}
              {exam.enforce_fullscreen && ` · Fullscreen exits: ${fullscreenExits}/${exam.max_fullscreen_exits}`}
            </p>
          </div>
          <div className={`text-2xl sm:text-3xl font-mono font-bold tabular-nums ${urgent ? "text-destructive animate-pulse" : "text-primary"}`}>
            {formatDuration(secondsLeft)}
          </div>
        </div>
        <Progress value={progress} className="h-1 rounded-none" />
      </header>

      {fullscreenBlocked && exam.enforce_fullscreen && fullscreenSupported() && (
        <div className="fixed inset-0 z-50 bg-background/98 backdrop-blur-sm flex items-center justify-center p-6">
          <Card className="max-w-md p-6 text-center space-y-3">
            <ShieldAlert className="w-8 h-8 text-destructive mx-auto" />
            <h1 className="text-lg font-bold">Return to fullscreen</h1>
            <p className="text-sm text-muted-foreground">
              This exam must be sat in fullscreen. Your questions are hidden until you go back, and{" "}
              <strong>the clock is still running</strong>. Leaving fullscreen {exam.max_fullscreen_exits} time
              {exam.max_fullscreen_exits === 1 ? "" : "s"} submits your exam automatically — you have used{" "}
              {fullscreenExits}.
            </p>
            <Button
              onClick={async () => {
                if (!(await requestFullscreen())) {
                  toast.error("Your browser refused fullscreen. Allow it and try again.");
                }
              }}
            >
              Re-enter fullscreen
            </Button>
          </Card>
        </div>
      )}

      {/* The camera and microphone are compulsory: while one is missing the
          questions are covered, as they are outside fullscreen, and the paper
          is submitted when the countdown ends. It used to be a banner over a
          paper that stayed fully usable. */}
      {deviceGrace && (
        <div className="fixed inset-0 z-50 bg-background/98 backdrop-blur-sm flex items-center justify-center p-6" role="alertdialog" aria-labelledby="device-lost-title">
          <Card className="max-w-md p-6 text-center space-y-3">
            <ShieldAlert className="w-8 h-8 text-destructive mx-auto" />
            <h1 id="device-lost-title" className="text-lg font-bold">Turn your {deviceGrace.device} back on</h1>
            <p className="text-sm text-muted-foreground">
              <strong>{deviceGrace.reason}.</strong> This exam must be recorded the whole time. Your questions are
              hidden until your {deviceGrace.device} is working again, and your answers are saved. If it is not back
              in <strong>{deviceGrace.secondsLeft} seconds</strong>, your exam is submitted.
            </p>
          </Card>
        </div>
      )}

      {warning && (
        <div className="bg-destructive/10 border-b border-destructive/30 px-4 py-2 flex items-center gap-2 max-w-4xl mx-auto">
          <ShieldAlert className="w-4 h-4 text-destructive shrink-0" />
          <p className="text-sm text-destructive">{warning}</p>
          <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setWarning(null)}>Dismiss</Button>
        </div>
      )}

      <main className="max-w-4xl mx-auto px-4 py-6">
        <Card className="p-4 sm:p-6">
          <Badge variant="outline" className="mb-3">Question {idx + 1} of {questions.length} · {current.points} pt</Badge>
          <QuestionRenderer
            question={current}
            optionOrder={optOrder}
            answer={answers[current.id]}
            onChange={(v) => updateAnswer(current.id, v)}
          />
        </Card>

        <div className="flex flex-wrap items-center justify-between gap-3 mt-4">
          <Button variant="outline" disabled={idx === 0} onClick={() => { setIdx(idx - 1); questionStartRef.current = Date.now(); }}>
            <ChevronLeft className="w-4 h-4 mr-1" /> Previous
          </Button>
          <p className="text-xs text-muted-foreground">Answered {answeredCount}/{questions.length}</p>
          {idx === questions.length - 1 ? (
            <Button onClick={() => {
              if (confirm(`Submit your exam? You answered ${answeredCount} of ${questions.length}.`)) submitExam("manual");
            }} disabled={submitting} className="bg-emerald-600 hover:bg-emerald-700">
              <Send className="w-4 h-4 mr-1" /> Submit Exam
            </Button>
          ) : (
            <Button onClick={() => { setIdx(idx + 1); questionStartRef.current = Date.now(); }}>
              Next <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          )}
        </div>

        <Card className="mt-6 p-3">
          <p className="text-xs text-muted-foreground mb-2">Question navigator</p>
          <div className="grid grid-cols-8 sm:grid-cols-12 gap-1.5">
            {questions.map((q, i) => {
              const answered = isAnswered(q, answers[q.id]);
              return (
                <button key={q.id} onClick={() => setIdx(i)}
                  className={`h-8 rounded text-xs font-medium border transition-colors ${
                    i === idx ? "bg-primary text-primary-foreground border-primary" :
                    answered ? "bg-emerald-500/20 border-emerald-500/40 text-foreground" :
                    "bg-muted border-border text-muted-foreground"
                  }`}>
                  {i + 1}
                </button>
              );
            })}
          </div>
        </Card>
      </main>
    </div>
  );
}
