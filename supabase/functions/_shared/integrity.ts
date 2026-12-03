/**
 * Ranking exam attempts by how much they warrant a human looking at them.
 *
 * Every signal here is computed, not judged. That is the whole design: a model
 * asked "does this look like cheating" will answer confidently either way, and
 * a wrongly accused student in a school of this size is a serious harm. So the
 * arithmetic happens in code where it can be tested and shown, and the model's
 * only job downstream is to say the same numbers in a sentence.
 *
 * Nothing here concludes anything. A signal means "unusual compared with this
 * exam's own cohort", which is a reason to open the footage, not a verdict. The
 * words used deliberately stop short: "unusual", "worth checking", never
 * "cheated" or "suspicious".
 *
 * The comparisons are within one exam, never across exams. A paper everybody
 * finishes in ten minutes makes ten minutes normal, and a rule imported from
 * another exam would flag the whole cohort.
 */

export interface AttemptFacts {
  attemptId: string;
  studentId: string;
  /** For display only; never used in the arithmetic. */
  studentName: string;
  durationSeconds: number | null;
  tabSwitches: number;
  fullscreenExits: number;
  submissionReason: string | null;
  autoSubmitted: boolean;
  ipAddress: string | null;
  deviceFingerprint: string | null;
  /** The browser's own random label, or null where storage was refused. */
  browserInstallId: string | null;
  /** Question id -> the answer given, already normalised to a string. */
  answers: Record<string, string>;
  scorePercent: number | null;
  snapshots: number;
  audioClips: number;
  /**
   * Every written answer on the attempt as plain text, joined. Used for the
   * copying, speed and formatting checks; empty where nothing was written.
   */
  writtenText?: string;
  /** What the exam page and the server recorded during the sitting. */
  events?: IntegrityEvents;
  /** The longest stretch, in seconds, with no saved webcam snapshot. */
  longestCameraGapSeconds?: number | null;
  /** Seconds of audio recorded, against the sitting's length. */
  audioSeconds?: number | null;
  /** Whether this paper required the camera / microphone. */
  cameraRequired?: boolean;
  microphoneRequired?: boolean;
}

/** Counts of the recorded events that bear on integrity. */
export interface IntegrityEvents {
  /** Pastes and drag-and-drops the exam page refused. */
  pasteBlocked: number;
  /** Edits that added a large block of text at once (clipboard chips, autofill). */
  largeInserts: number;
  /** Autosaves where an answer grew faster than anyone types, measured by the server. */
  answerBursts: number;
  /** Times focus left the exam without the tab being hidden (split screen, floating apps). */
  focusLost: number;
  /** Seconds spent away across those times. */
  focusLostSeconds: number;
  /** Refused attempts to use the portal's AI during the sitting. */
  aiBlocked: number;
}

export interface Signal {
  /** Stable name, so the UI can style or filter without parsing prose. */
  kind:
    | "tab_switching"
    | "fullscreen_exits"
    | "stopped_for_breach"
    | "unusually_fast"
    | "shared_network"
    | "same_browser"
    | "matching_answers"
    | "no_footage"
    | "copied_from_notes"
    | "typing_speed"
    | "paste_attempts"
    | "answer_bursts"
    | "paste_formatting"
    | "ai_attempt"
    | "left_the_app"
    | "camera_gap"
    | "missing_audio";
  /** What was measured, in plain words. Carries the numbers. */
  detail: string;
  /** 1 worth a glance, 2 worth checking, 3 look at this one first. */
  weight: 1 | 2 | 3;
}

export interface RankedAttempt {
  attemptId: string;
  studentId: string;
  studentName: string;
  signals: Signal[];
  /** Sum of weights. Ordering only — not a probability, and not a score. */
  concern: number;
}

/** The middle value, for comparing an attempt against its own cohort. */
export const median = (values: number[]): number | null => {
  const sorted = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (sorted.length === 0) return null;
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle];
};

/**
 * How alike two attempts' answers are, over the questions both answered.
 *
 * Agreement on its own means little — everyone gets the easy ones right, and a
 * well-taught cohort agreeing is the system working. What carries weight is
 * agreement on answers that are *wrong*: two students independently arriving at
 * the same wrong answer to the same question is the coincidence worth noticing.
 */
export const answerAgreement = (
  a: Record<string, string>,
  b: Record<string, string>,
): { shared: number; same: number; rate: number } => {
  let shared = 0;
  let same = 0;
  for (const [question, answer] of Object.entries(a)) {
    const other = b[question];
    if (other === undefined || answer === "" || other === "") continue;
    shared += 1;
    if (answer === other) same += 1;
  }
  return { shared, same, rate: shared === 0 ? 0 : same / shared };
};

/** Past this, over enough shared questions, two papers are worth comparing by eye. */
export const MATCHING_ANSWERS = 0.9;
/** Below this many shared questions the rate says nothing. */
export const MIN_SHARED_QUESTIONS = 5;
/** An attempt this much faster than the cohort's middle is unusual for this paper. */
export const FAST_FRACTION = 0.4;

/** Identical words in a row before a match with the notes stops being coincidence. */
export const COPY_RUN = 8;
/** Below this many written words a percentage copied says nothing. */
export const MIN_WORDS_FOR_COPYING = 50;
/** A sitting this many times faster than the paper's middle is worth checking. */
export const SPEED_MULTIPLE = 2.5;
/** And never below this, so a slow cohort does not make normal typing look fast. */
export const MIN_SUSPECT_CPM = 200;
/** Below this many characters a speed means nothing. */
export const MIN_CHARS_FOR_SPEED = 300;

const words = (text: string): string[] =>
  (text.toLowerCase().replace(/’/g, "'").match(/[a-z0-9']+/g) ?? []);

/**
 * Scripture quoted from memory is not copying, even when the notes quote the
 * same verse. A copied stretch is set aside when it reads as a verse: King
 * James wording, or a short stretch beside a chapter-and-verse reference.
 */
const KJV = /\b(thee|thou|thy|thine|unto|hath|ye|saith|shalt|doth|whereunto|spue|strengtheneth|partakers)\b/i;
const VERSE_REF = /\b\d?\s?[A-Z][a-z]+\.?\s\d{1,3}:\d{1,3}/;

export interface CopyMeasure {
  words: number;
  copiedWords: number;
  /** The longest unbroken run of words identical to the notes. */
  longestRun: number;
}

/**
 * How much of `text` repeats `material` word for word.
 *
 * Counts every word inside a run of at least COPY_RUN words that also appears
 * in the material, ignoring runs that merely repeat the question and runs that
 * read as a quoted Bible verse.
 */
export const copiedFromNotes = (
  text: string,
  material: string,
  questions: string[] = [],
): CopyMeasure => {
  const raw = [...(text ?? "").matchAll(/[A-Za-z0-9'’]+/g)];
  const w = raw.map((m) => m[0].toLowerCase().replace(/’/g, "'"));
  if (w.length < COPY_RUN || !material) return { words: w.length, copiedWords: 0, longestRun: 0 };

  const grams = (list: string[]) => {
    const set = new Set<string>();
    for (let i = 0; i + COPY_RUN <= list.length; i += 1) set.add(list.slice(i, i + COPY_RUN).join(" "));
    return set;
  };
  const fromNotes = grams(words(material));
  const fromQuestions = grams(questions.flatMap((q) => [...words(q), "\u0000"]));

  const covered = new Array<boolean>(w.length).fill(false);
  for (let i = 0; i + COPY_RUN <= w.length; i += 1) {
    const gram = w.slice(i, i + COPY_RUN).join(" ");
    if (fromNotes.has(gram) && !fromQuestions.has(gram)) covered.fill(true, i, i + COPY_RUN);
  }

  let copiedWords = 0;
  let longestRun = 0;
  for (let i = 0; i < w.length;) {
    if (!covered[i]) { i += 1; continue; }
    let j = i;
    while (j < w.length && covered[j]) j += 1;
    const from = raw[i].index!;
    const to = raw[j - 1].index! + raw[j - 1][0].length;
    const stretch = text.slice(from, to);
    // A reference just before or after is how a verse is usually quoted.
    const around = text.slice(Math.max(0, from - 60), Math.min(text.length, to + 60));
    const scripture = KJV.test(stretch) || (VERSE_REF.test(around) && j - i < 40);
    if (!scripture) {
      copiedWords += j - i;
      longestRun = Math.max(longestRun, j - i);
    }
    i = j;
  }
  return { words: w.length, copiedWords, longestRun };
};

/**
 * Formatting a phone or keyboard does not produce when typing into the exam
 * box, but which text copied from a notes app, a document or an AI chat
 * carries with it — and phrasing an AI tool uses about a document it was given.
 */
export const pasteFormatting = (text: string): string[] => {
  const found: string[] = [];
  if (/\t/.test(text)) found.push("tab characters");
  if (/[•●▪◦\uf0b7]/.test(text)) found.push("bullet symbols");
  if (/\*\*[^*]+\*\*|^#{1,3} /m.test(text)) found.push("markdown formatting");
  if (/\b(per|according to|from) the (handout|document|text provided|provided text)\b|\bthe handout (says|holds|states|builds|defines)\b/i.test(text)) {
    found.push('refers to "the handout" the way an AI tool describes a document');
  }
  return found;
};

export interface ReviewOptions {
  /** The full text of the exam course's material, for the copying check. */
  materialText?: string;
  /** The paper's question texts, so repeating a question is not counted as copying. */
  questionTexts?: string[];
}

export const reviewAttempts = (
  attempts: AttemptFacts[],
  options: ReviewOptions = {},
): RankedAttempt[] => {
  const durations = attempts
    .map((a) => a.durationSeconds)
    .filter((d): d is number => typeof d === "number" && d > 0);
  const middleDuration = median(durations);

  // Writing speed is characters written over minutes in the paper, which
  // includes reading and thinking, so it understates the real typing speed.
  // Compared with this paper's own middle, never with another exam's.
  const speedOf = (a: AttemptFacts): number | null => {
    const chars = (a.writtenText ?? "").trim().length;
    if (!a.durationSeconds || a.durationSeconds < 60 || chars < MIN_CHARS_FOR_SPEED) return null;
    return chars / (a.durationSeconds / 60);
  };
  const middleSpeed = median(attempts.map(speedOf).filter((v): v is number => v !== null));

  // Networks and devices are only interesting where they are shared, so the
  // counting happens once rather than per attempt.
  const perIp = new Map<string, Set<string>>();
  for (const a of attempts) {
    if (a.ipAddress) {
      if (!perIp.has(a.ipAddress)) perIp.set(a.ipAddress, new Set());
      perIp.get(a.ipAddress)!.add(a.studentId);
    }
  }

  const perBrowser = new Map<string, Set<string>>();
  for (const a of attempts) {
    if (a.browserInstallId) {
      if (!perBrowser.has(a.browserInstallId)) perBrowser.set(a.browserInstallId, new Set());
      perBrowser.get(a.browserInstallId)!.add(a.studentId);
    }
  }

  /**
   * `device_fingerprint` is deliberately not a signal.
   *
   * It is built from the user agent, language, screen size, timezone offset and
   * core count, which identifies a *model* rather than a device: ten students
   * on the same handset, same browser and same timezone produce one identical
   * value. Run against this school's real attempts it marked ten students per
   * exam as sharing a device — half the cohort, at the top of the list, wrongly.
   *
   * Making it usable needs a random id generated once per install and kept in
   * that browser's storage. That is a real change to the runner, it only ever
   * describes devices from the day it ships, and it is still defeated by a
   * cleared browser. Until then, silence is the honest output.
   */

  const ranked: RankedAttempt[] = attempts.map((a) => {
    const signals: Signal[] = [];

    if (a.tabSwitches > 0) {
      signals.push({
        kind: "tab_switching",
        detail: `Left the exam tab ${a.tabSwitches} time${a.tabSwitches === 1 ? "" : "s"}.`,
        weight: a.tabSwitches >= 5 ? 3 : a.tabSwitches >= 2 ? 2 : 1,
      });
    }

    if (a.fullscreenExits > 0) {
      signals.push({
        kind: "fullscreen_exits",
        detail: `Left fullscreen ${a.fullscreenExits} time${a.fullscreenExits === 1 ? "" : "s"}.`,
        weight: a.fullscreenExits >= 3 ? 3 : 2,
      });
    }

    // The system already stopped this one. It is at the top of the list not
    // because the software judged it, but because a rule the school set was hit.
    const reason = String(a.submissionReason ?? "").toLowerCase();
    if (reason && reason !== "manual" && reason !== "timeout") {
      signals.push({
        kind: "stopped_for_breach",
        detail: `The attempt was stopped automatically (${a.submissionReason}).`,
        weight: 3,
      });
    }

    if (
      middleDuration !== null && typeof a.durationSeconds === "number" &&
      a.durationSeconds > 0 && a.durationSeconds < middleDuration * FAST_FRACTION
    ) {
      signals.push({
        kind: "unusually_fast",
        detail: `Finished in ${Math.round(a.durationSeconds / 60)} minutes, against ${
          Math.round(middleDuration / 60)
        } for the middle of this cohort.`,
        weight: 2,
      });
    }

    const ipShare = a.ipAddress ? perIp.get(a.ipAddress)! : null;
    if (ipShare && ipShare.size > 1) {
      signals.push({
        kind: "shared_network",
        detail:
          `Sat from the same network as ${ipShare.size - 1} other student${
            ipShare.size === 2 ? "" : "s"
          }. Normal for anyone sitting on campus or sharing a household connection.`,
        weight: 1,
      });
    }

    /**
     * One browser, two students, one exam.
     *
     * Weighted below a breach and below matching answers on purpose. It is a
     * fact about equipment, not about a person: a couple studying together on
     * one laptop, a student who borrowed a phone because theirs died, and two
     * people taking turns to help each other all look identical here. So the
     * innocent reading is given in the same sentence as the finding, and the
     * word "shared" is used rather than anything implying intent.
     */
    const browserShare = a.browserInstallId ? perBrowser.get(a.browserInstallId)! : null;
    if (browserShare && browserShare.size > 1) {
      signals.push({
        kind: "same_browser",
        detail: `This exam was also sat by ${browserShare.size - 1} other student${
          browserShare.size === 2 ? "" : "s"
        } on the same browser. Households and shared computers look the same as anything else, so this is a question to ask rather than a finding.`,
        weight: 2,
      });
    }

    const text = a.writtenText ?? "";

    if (options.materialText && text) {
      const copy = copiedFromNotes(text, options.materialText, options.questionTexts ?? []);
      const pct = copy.words ? (100 * copy.copiedWords) / copy.words : 0;
      if (copy.words >= MIN_WORDS_FOR_COPYING && (pct >= 20 || copy.longestRun >= 40)) {
        signals.push({
          kind: "copied_from_notes",
          detail: `${Math.round(pct)}% of the written answers (${copy.copiedWords} of ${copy.words} words) match the course notes word for word, the longest run ${copy.longestRun} words. Bible verses are not counted. Close study can explain short runs; long unbroken ones are worth reading side by side with the notes.`,
          weight: pct >= 50 || copy.longestRun >= 40 ? 3 : pct >= 30 ? 2 : 1,
        });
      }
    }

    const speed = speedOf(a);
    if (speed !== null && middleSpeed !== null && speed >= Math.max(MIN_SUSPECT_CPM, middleSpeed * SPEED_MULTIPLE)) {
      signals.push({
        kind: "typing_speed",
        detail: `Wrote ${Math.round(speed)} characters a minute across the sitting, ${(speed / middleSpeed).toFixed(1)} times this paper's middle of ${Math.round(middleSpeed)}. That includes reading time, so the real typing speed was higher still.`,
        weight: speed >= middleSpeed * 4 ? 3 : 2,
      });
    }

    const formatting = text ? pasteFormatting(text) : [];
    if (formatting.length) {
      signals.push({
        kind: "paste_formatting",
        detail: `The answers contain ${formatting.join(", ")}, which typing into the exam box does not produce.`,
        weight: 3,
      });
    }

    const ev = a.events;
    if (ev) {
      const pastes = ev.pasteBlocked + ev.largeInserts;
      if (pastes > 0) {
        signals.push({
          kind: "paste_attempts",
          detail: `Tried to paste or insert a block of text ${pastes} time${pastes === 1 ? "" : "s"}. The exam page refused ${pastes === 1 ? "it" : "them"}.`,
          weight: pastes >= 3 ? 3 : 2,
        });
      }
      if (ev.answerBursts > 0) {
        signals.push({
          kind: "answer_bursts",
          detail: `An answer grew faster than anyone types ${ev.answerBursts} time${ev.answerBursts === 1 ? "" : "s"}, measured by the server between autosaves.`,
          weight: 3,
        });
      }
      if (ev.aiBlocked > 0) {
        signals.push({
          kind: "ai_attempt",
          detail: `Tried to use the portal's AI assistant during the paper ${ev.aiBlocked} time${ev.aiBlocked === 1 ? "" : "s"}; it was refused.`,
          weight: 3,
        });
      }
      if (ev.focusLost > 0) {
        signals.push({
          kind: "left_the_app",
          detail: `The exam lost focus ${ev.focusLost} time${ev.focusLost === 1 ? "" : "s"} without the tab being hidden, ${Math.round(ev.focusLostSeconds)} seconds in all. Split screen and floating apps look like this; so does a notification being opened.`,
          weight: ev.focusLostSeconds >= 60 ? 2 : 1,
        });
      }
    }

    if (a.cameraRequired && (a.longestCameraGapSeconds ?? 0) >= 180) {
      const minutes = Math.round((a.longestCameraGapSeconds ?? 0) / 60);
      signals.push({
        kind: "camera_gap",
        detail: `No webcam picture was saved for ${minutes} minute${minutes === 1 ? "" : "s"} in a row. A poor connection or a phone locking can do this; so can a covered or switched-off camera.`,
        weight: minutes >= 10 ? 3 : 2,
      });
    }
    if (a.microphoneRequired && a.durationSeconds && a.durationSeconds > 300 && typeof a.audioSeconds === "number") {
      const share = a.audioSeconds / a.durationSeconds;
      if (share < 0.5) {
        signals.push({
          kind: "missing_audio",
          detail: a.audioSeconds === 0
            ? "No sound was recorded at all, though this paper required the microphone."
            : `Sound was recorded for only ${Math.round(share * 100)}% of the sitting.`,
          weight: share === 0 ? 3 : 2,
        });
      }
    }

    if (a.snapshots === 0 && a.audioClips === 0) {
      signals.push({
        kind: "no_footage",
        detail:
          "No webcam or audio recording was captured, so there is nothing to review for this attempt.",
        weight: 1,
      });
    }

    return {
      attemptId: a.attemptId,
      studentId: a.studentId,
      studentName: a.studentName,
      signals,
      concern: signals.reduce((sum, s) => sum + s.weight, 0),
    };
  });

  // Matching answers are a property of a pair, so both sides are told, and the
  // other student is named — an admin cannot check one paper against another
  // without knowing which.
  const byId = new Map(ranked.map((r) => [r.attemptId, r]));
  for (let i = 0; i < attempts.length; i += 1) {
    for (let j = i + 1; j < attempts.length; j += 1) {
      const a = attempts[i];
      const b = attempts[j];
      if (a.studentId === b.studentId) continue;
      const { shared, same, rate } = answerAgreement(a.answers, b.answers);
      if (shared < MIN_SHARED_QUESTIONS || rate < MATCHING_ANSWERS) continue;

      for (const [self, other] of [[a, b], [b, a]] as const) {
        byId.get(self.attemptId)!.signals.push({
          kind: "matching_answers",
          detail: `Gave the same answer as ${other.studentName} on ${same} of ${shared} shared questions.`,
          weight: 3,
        });
      }
    }
  }

  for (const row of byId.values()) {
    row.concern = row.signals.reduce((sum, s) => sum + s.weight, 0);
  }

  // Highest concern first; a stable name order under it so the list does not
  // reshuffle between two identical readings.
  return [...byId.values()].sort((x, y) =>
    y.concern - x.concern || x.studentName.localeCompare(y.studentName)
  );
};
