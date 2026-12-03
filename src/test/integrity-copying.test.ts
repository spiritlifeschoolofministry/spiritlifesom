/**
 * The copying, speed, paste and focus signals added after the first-semester
 * integrity review. Each must fire on the pattern that review found, and stay
 * quiet on the innocent look-alike next to it.
 */
import { describe, expect, it } from 'vitest';
import {
  copiedFromNotes,
  pasteFormatting,
  reviewAttempts,
  type AttemptFacts,
} from '../../supabase/functions/_shared/integrity';

const NOTES =
  'The word canon is derived from the Greek term kanon which originally meant a measuring rod or a ruler, ' +
  'a standard of measurement. In time this word was applied to scripture to describe the books that the church ' +
  'discerned were authoritative and inspired by God. All Scripture is given by inspiration of God, and is profitable ' +
  'for doctrine, for reproof, for correction, for instruction in righteousness (2 Timothy 3:16).';

const own = (n: number) =>
  Array.from({ length: n }, (_, i) => `In my understanding point ${i} matters because believers grow together.`).join(' ');

const attempt = (over: Partial<AttemptFacts> & { attemptId: string }): AttemptFacts => ({
  studentId: over.attemptId,
  studentName: `Student ${over.attemptId}`,
  durationSeconds: 1500,
  tabSwitches: 0,
  fullscreenExits: 0,
  submissionReason: 'manual',
  autoSubmitted: false,
  ipAddress: null,
  deviceFingerprint: null,
  browserInstallId: null,
  answers: {},
  scorePercent: 60,
  snapshots: 10,
  audioClips: 5,
  writtenText: own(20),
  ...over,
});

const kinds = (rows: ReturnType<typeof reviewAttempts>, id: string) =>
  rows.find((r) => r.attemptId === id)!.signals.map((s) => s.kind);

describe('copiedFromNotes', () => {
  it('counts a long run copied from the notes', () => {
    const text = 'The word canon is derived from the Greek term kanon which originally meant a measuring rod or a ruler. ' + own(2);
    const m = copiedFromNotes(text, NOTES);
    expect(m.longestRun).toBeGreaterThanOrEqual(18);
    expect(m.copiedWords).toBe(m.longestRun);
  });

  it('does not count a Bible verse the notes also quote', () => {
    const text = 'As Paul wrote in 2 Timothy 3:16, all scripture is given by inspiration of God, and is profitable for doctrine, for reproof. ' + own(2);
    expect(copiedFromNotes(text, NOTES).copiedWords).toBe(0);
    // Without a reference or King James wording it cannot be told apart from the notes.
    expect(copiedFromNotes('all scripture is given by inspiration of God, and is profitable for doctrine, for reproof. ' + own(2), NOTES).copiedWords).toBeGreaterThan(0);
    // Same verse in modern wording beside its reference is still treated as scripture.
    const withRef = 'All Scripture is given by inspiration of God, and is profitable for doctrine (2 Timothy 3:16).';
    expect(copiedFromNotes(withRef, NOTES).copiedWords).toBe(0);
  });

  it('does not count words that only repeat the question', () => {
    const q = 'The word canon is derived from the Greek term kanon. Explain.';
    const text = 'The word canon is derived from the Greek term kanon, and I think it means a list we trust.';
    expect(copiedFromNotes(text, NOTES, [q]).copiedWords).toBe(0);
  });

  it('ignores short coincidences', () => {
    expect(copiedFromNotes('the books that the church accepted', NOTES).copiedWords).toBe(0);
  });
});

describe('pasteFormatting', () => {
  it('finds tabs, bullets and the AI tool phrasing', () => {
    expect(pasteFormatting('Exegesis: drawing out\n\t•\tEisegesis: reading in')).toEqual(['tab characters', 'bullet symbols']);
    expect(pasteFormatting('Which Is Correct (per the handout)')[0]).toMatch(/handout/);
    expect(pasteFormatting('The handout holds the 66-book canon')[0]).toMatch(/handout/);
  });

  it('leaves ordinary typed text alone', () => {
    expect(pasteFormatting('I read the notes and the material says honour is due - see Rom 13:7')).toEqual([]);
  });
});

describe('reviewAttempts: new signals', () => {
  const cohort = () => Array.from({ length: 8 }, (_, i) => attempt({ attemptId: `c${i}` }));

  it('flags a paper mostly copied from the notes, only when given the notes', () => {
    const copier = attempt({
      attemptId: 'copier',
      writtenText: `${NOTES.split('All Scripture')[0]} ${NOTES.split('All Scripture')[0]} ${own(1)}`,
    });
    expect(kinds(reviewAttempts([...cohort(), copier], { materialText: NOTES }), 'copier')).toContain('copied_from_notes');
    expect(kinds(reviewAttempts([...cohort(), copier]), 'copier')).not.toContain('copied_from_notes');
    expect(kinds(reviewAttempts([...cohort(), copier], { materialText: NOTES }), 'c0')).not.toContain('copied_from_notes');
  });

  it('flags writing far faster than the paper, not a fast cohort', () => {
    // 7,600 characters in 25 minutes against a cohort writing ~1,450.
    const fast = attempt({ attemptId: 'fast', writtenText: own(105) });
    const rows = reviewAttempts([...cohort(), fast]);
    expect(kinds(rows, 'fast')).toContain('typing_speed');
    expect(kinds(rows, 'c0')).not.toContain('typing_speed');
    // Everyone fast: nobody stands out.
    const allFast = Array.from({ length: 5 }, (_, i) => attempt({ attemptId: `f${i}`, writtenText: own(105) }));
    expect(reviewAttempts(allFast).flatMap((r) => r.signals.map((s) => s.kind))).not.toContain('typing_speed');
  });

  it('reports pasted formatting, refused pastes, bursts, AI attempts and leaving the app', () => {
    const a = attempt({
      attemptId: 'a',
      writtenText: 'Restore the person gently\n\tAct with humility',
      events: { pasteBlocked: 2, largeInserts: 1, answerBursts: 1, focusLost: 2, focusLostSeconds: 95, aiBlocked: 1 },
    });
    const k = kinds(reviewAttempts([...cohort(), a]), 'a');
    expect(k).toEqual(expect.arrayContaining(['paste_formatting', 'paste_attempts', 'answer_bursts', 'ai_attempt', 'left_the_app']));
  });

  it('keeps an attempt with no events quiet', () => {
    const quiet = attempt({ attemptId: 'q', events: { pasteBlocked: 0, largeInserts: 0, answerBursts: 0, focusLost: 0, focusLostSeconds: 0, aiBlocked: 0 } });
    expect(kinds(reviewAttempts([...cohort(), quiet], { materialText: NOTES }), 'q')).toEqual([]);
  });
});

describe('reviewAttempts: recording coverage', () => {
  const base = { attemptId: 'r', cameraRequired: true, microphoneRequired: true, durationSeconds: 2400 };
  it('flags a long camera gap and missing sound', () => {
    const k = kinds(reviewAttempts([attempt({ ...base, longestCameraGapSeconds: 1170, audioSeconds: 0 })]), 'r');
    expect(k).toEqual(expect.arrayContaining(['camera_gap', 'missing_audio']));
  });
  it('stays quiet on normal coverage, or when the paper did not require recording', () => {
    expect(kinds(reviewAttempts([attempt({ ...base, longestCameraGapSeconds: 34, audioSeconds: 2300 })]), 'r')).toEqual([]);
    expect(kinds(reviewAttempts([attempt({ ...base, cameraRequired: false, microphoneRequired: false, longestCameraGapSeconds: 1170, audioSeconds: 0 })]), 'r')).toEqual([]);
  });
});
