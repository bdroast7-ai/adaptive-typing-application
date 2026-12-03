// Split text into Unicode grapheme clusters, including Bengali conjuncts and vowel signs.
export const splitGraphemes = (text: string): string[] => {
  const normalized = text.normalize('NFC');
  const Segmenter = (Intl as unknown as {
    Segmenter?: new (locale?: string, options?: { granularity: 'grapheme' }) => {
      segment: (input: string) => Iterable<{ segment: string }>;
    };
  }).Segmenter;
  if (typeof Segmenter === 'function') {
    const segmenter = new Segmenter('bn', { granularity: 'grapheme' });
    return Array.from(segmenter.segment(normalized), part => part.segment);
  }
  // Array.from preserves Unicode code points on older browsers.
  return Array.from(normalized);
};

// IMEs can emit canonically equivalent Bengali sequences, and some insert
// optional joiners around virama. They should compare as the same typed unit.
export const normalizeGrapheme = (value: string): string =>
  value.normalize('NFC').replace(/[\u200B-\u200D\uFEFF]/g, '');

export const graphemesEqual = (actual: string, expected: string): boolean =>
  normalizeGrapheme(actual) === normalizeGrapheme(expected);
