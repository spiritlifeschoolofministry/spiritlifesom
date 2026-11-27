import { describe, expect, it } from 'vitest';
import { formatPassages, selectPassages, splitPassages } from '../../supabase/functions/_shared/material-passages';
import { formatFullText } from '@/lib/pdf-excerpt';

const filler = (topic: string, n: number) =>
  Array.from({ length: n }, (_, i) => `This paragraph ${i} talks at length about ${topic} and nothing else.`).join(' ');

const material = {
  title: 'SLM 106 - Principle of Honour',
  text: formatFullText([
    filler('the history of the school', 40),
    filler('prayer and fasting', 40),
    'Honour is to value, esteem and respect a person. The five dimensions of honour are: honour God, honour parents, honour leaders, honour one another and honour yourself. ' +
      filler('honour in families', 10),
    filler('stewardship of money', 40),
  ]),
};

describe('splitPassages', () => {
  it('keeps the page each passage starts on', () => {
    const passages = splitPassages(material);
    expect(passages[0].page).toBe(1);
    expect(passages.some((p) => p.page === 3 && p.text.includes('five dimensions of honour'))).toBe(true);
    expect(passages.every((p) => !p.text.includes('[page'))).toBe(true);
  });
});

describe('selectPassages', () => {
  it('returns short materials whole', () => {
    const short = { title: 'Notes', text: '[page 1]\nHonour is to value a person.' };
    expect(selectPassages('What is honour?', [short], 10_000)).toHaveLength(1);
  });

  it('picks the passage that answers the question from a long material', () => {
    const chosen = selectPassages('State the five dimensions of honour.', [material], 3_000);
    expect(chosen.length).toBeGreaterThan(0);
    expect(chosen.reduce((n, p) => n + p.text.length, 0)).toBeLessThanOrEqual(3_000);
    expect(chosen.some((p) => p.text.includes('five dimensions of honour'))).toBe(true);
    expect(chosen.some((p) => p.text.includes('stewardship of money'))).toBe(false);
  });

  it('keeps reading order and labels each passage', () => {
    const chosen = selectPassages('honour fasting', [material], 6_000);
    const pages = chosen.map((p) => p.page ?? 0);
    expect([...pages].sort((a, b) => a - b)).toEqual(pages);
    expect(formatPassages(chosen)).toContain('[SLM 106 - Principle of Honour, page');
  });

  it('returns nothing when no passage shares a word with the question', () => {
    expect(selectPassages('xylophone zebra', [material], 3_000)).toEqual([]);
  });
});

describe('formatFullText', () => {
  it('marks each page and gives nothing for a scan', () => {
    expect(formatFullText(['One', 'Two'])).toBe('[page 1]\nOne\n\n[page 2]\nTwo');
    expect(formatFullText(['', '  '])).toBe('');
  });
});
