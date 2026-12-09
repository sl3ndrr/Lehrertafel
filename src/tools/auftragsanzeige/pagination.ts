
export interface TextPage {
  readonly start: number;
  readonly text: string;
}

const graphemes = new Intl.Segmenter('de', { granularity: 'grapheme' });

function closestBoundary(boundaries: number[], limit: number): number {
  let left = 0;
  let right = boundaries.length;
  while (left < right) {
    const middle = Math.floor((left + right) / 2);
    if (boundaries[middle] <= limit) left = middle + 1;
    else right = middle;
  }
  return boundaries[left - 1] ?? 0;
}

export function paginateText(text: string, fits: (fragment: string) => boolean): TextPage[] {
  if (!text || fits(text)) return [{ start: 0, text }];
  const preferred = [
    { pattern: /(?:\r?\n[^\S\r\n]*){2,}/g, minimum: .5 },
    { pattern: /[.!?…][»“"’')\]]*\s+/gu, minimum: .62 },
    { pattern: /\s+/gu, minimum: .75 },
  ].map(({ pattern, minimum }) => ({
    minimum,
    ends: Array.from(text.matchAll(pattern), (match) => match.index + match[0].length),
  }));
  const offsets = Array.from(graphemes.segment(text), (part) => part.index);
  offsets.push(text.length);
  const pages: TextPage[] = [];
  let startIndex = 0;

  while (startIndex < offsets.length - 1) {
    const start = offsets[startIndex];
    const last = offsets.length - 1;
    let low = startIndex;
    let high = Math.min(last, startIndex + 32);
    while (fits(text.slice(start, offsets[high]))) {
      low = high;
      if (high === last) break;
      high = Math.min(last, startIndex + 2 * (high - startIndex));
    }
    while (low + 1 < high) {
      const middle = Math.floor((low + high) / 2);
      if (fits(text.slice(start, offsets[middle]))) low = middle;
      else high = middle;
    }
    // A very small viewport must still be able to advance one grapheme.
    let end = offsets[Math.max(startIndex + 1, low)];
    if (end < text.length) {
      for (const { ends, minimum } of preferred) {
        const boundary = closestBoundary(ends, end);
        if (boundary > start && boundary - start >= (end - start) * minimum) {
          end = boundary;
          break;
        }
      }
    }
    pages.push({ start, text: text.slice(start, end) });
    while (offsets[startIndex] < end) startIndex++;
  }

  return pages;
}
