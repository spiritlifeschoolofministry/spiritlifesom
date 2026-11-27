/**
 * Choosing which parts of a course material to show the marking assistant.
 *
 * A course's material can be 60,000 characters; a prompt per answer that size
 * is slow and costly, and most of it is about other questions. So the material
 * is cut into passages, each passage is scored by how many of the question's
 * own words it uses (rarer words count for more), and the best are kept up to
 * a budget, then put back in the order they appear in the material so the
 * model reads them as the lecturer wrote them.
 *
 * Plain word overlap rather than embeddings: it needs no second model, no
 * stored vectors and no extra key, and an exam question set on a course
 * material almost always repeats that material's own vocabulary.
 *
 * Pure, so it is tested from vitest (`src/test/material-passages.test.ts`).
 */

export interface MaterialSource {
  title: string;
  text: string;
}

export interface Passage {
  title: string;
  /** The `[page N]` the passage starts on, where the text carries markers. */
  page: number | null;
  text: string;
}

/** Roughly two paragraphs: enough to hold a point, small enough to be precise. */
const PASSAGE_CHARS = 1_400;

/** Words that say nothing about what a question is on. */
const STOP = new Set(
  (
    "a an and are as at be been but by can could did do does for from had has have how i if in into is it its " +
    "list mention name not of on or our should so state such than that the their them then there these they " +
    "this those to was we were what when where which who whom why will with would you your give explain " +
    "discuss describe write briefly define according points marks question answer five four three two one " +
    "least also about any each other some more most out up"
  ).split(" "),
);

const words = (text: string): string[] =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP.has(w))
    // A crude stem, so "leaders" finds "leader" and "honouring" finds "honour".
    .map((w) => w.replace(/(ing|ed|es|s)$/, "") || w);

/** Splits one material into passages, keeping track of the page each starts on. */
export const splitPassages = (source: MaterialSource): Passage[] => {
  const passages: Passage[] = [];
  let page: number | null = null;
  let current = "";
  let currentPage: number | null = null;

  const flush = () => {
    const text = current.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
    if (text) passages.push({ title: source.title, page: currentPage, text });
    current = "";
  };

  // Paragraphs where the text has them; sentences where a PDF gave one long line.
  const blocks = source.text.split(/\n\s*\n|(?<=[.!?])\s+(?=[A-Z0-9"“])/);
  for (const raw of blocks) {
    const marker = raw.match(/^\s*\[page (\d+)\]\s*/);
    // A new page starts a new passage, so every passage has one page to cite.
    if (marker) {
      flush();
      page = Number(marker[1]);
    }
    const block = marker ? raw.slice(marker[0].length) : raw;
    if (!block.trim()) continue;
    if (!current) currentPage = page;
    current += (current ? "\n" : "") + block.trim();
    if (current.length >= PASSAGE_CHARS) flush();
  }
  flush();
  return passages;
};

/**
 * The passages of `sources` most relevant to `question`, in reading order,
 * totalling at most `budget` characters.
 *
 * When the materials fit in the budget whole, they are returned whole — the
 * selection only exists for materials too long to send.
 */
export const selectPassages = (
  question: string,
  sources: MaterialSource[],
  budget: number,
): Passage[] => {
  const all = sources.flatMap(splitPassages);
  const total = all.reduce((n, p) => n + p.text.length, 0);
  if (total <= budget) return all;

  const tokenised = all.map((p) => new Set(words(p.text)));
  // How many passages each word appears in, so a word on every page ("God",
  // "ministry" in a ministry course) counts for little and a rare one for a lot.
  const df = new Map<string, number>();
  for (const set of tokenised) for (const w of set) df.set(w, (df.get(w) ?? 0) + 1);

  const asked = new Set(words(question));
  const scored = all.map((passage, index) => {
    let score = 0;
    for (const w of asked) {
      if (tokenised[index].has(w)) score += Math.log(1 + all.length / (df.get(w) ?? 1));
    }
    return { index, score };
  });

  const scoreOf = new Map(scored.map((s) => [s.index, s.score]));
  const chosen: number[] = [];
  let used = 0;
  for (const { index, score } of scored.sort((a, b) => b.score - a.score)) {
    if (score <= 0) break;
    const length = all[index].text.length;
    if (used + length > budget) continue;
    chosen.push(index);
    used += length;
    // A relevant passage's neighbour often finishes its point (the list it
    // began), so it comes along when it is on the subject at all.
    const next = index + 1;
    if (next < all.length && !chosen.includes(next) && (scoreOf.get(next) ?? 0) > 0 &&
      used + all[next].text.length <= budget && all[next].title === all[index].title) {
      chosen.push(next);
      used += all[next].text.length;
    }
  }

  return chosen.sort((a, b) => a - b).map((i) => all[i]);
};

/** The passages as prompt text, each labelled with its material and page. */
export const formatPassages = (passages: Passage[]): string =>
  passages
    .map((p) => `[${p.title}${p.page ? `, page ${p.page}` : ""}]\n${p.text}`)
    .join("\n\n---\n\n");
