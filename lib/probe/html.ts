/**
 * A deliberately tiny HTML-to-text reader for government pages. We do not
 * execute scripts and we do not follow arbitrary links: a probe only reads the
 * page an adapter explicitly requested. Keeping this local avoids pulling a
 * DOM implementation into the server bundle.
 */

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  hellip: '…',
  ndash: '–',
  mdash: '—',
  rsquo: '’',
  lsquo: '‘',
  ldquo: '“',
  rdquo: '”',
};

export const decodeEntities = (value: string): string =>
  value
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) =>
      String.fromCodePoint(Number.parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number(dec)))
    .replace(/&([a-z]+);/gi, (match, name: string) => ENTITIES[name.toLowerCase()] ?? match);

export const htmlToText = (html: string): string => {
  const withoutCode = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ');

  const spaced = withoutCode
    .replace(/<\/(p|div|section|article|li|h[1-6]|tr|br)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');

  return decodeEntities(spaced)
    .replace(/\u00a0/g, ' ')
    .replace(/\r/g, '')
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .filter(Boolean)
    .join('\n')
    .trim();
};

/** Collapses a text blob to one line, capped for API payloads. */
export const oneLine = (value: string, max = 320): string => {
  const clean = value.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const boundary = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('; '), cut.lastIndexOf(' '));
  return `${cut.slice(0, boundary > max * 0.6 ? boundary + 1 : max).trim()}…`;
};

/** Extracts a readable window around the first matching term. */
export const excerptAround = (text: string, terms: string[], max = 320): string | null => {
  const haystack = text.toLowerCase();
  for (const term of terms) {
    const needle = term.toLowerCase().trim();
    if (needle.length < 3) continue;
    const index = haystack.indexOf(needle);
    if (index < 0) continue;
    const start = Math.max(0, index - 120);
    const end = Math.min(text.length, index + max - 120);
    const slice = text.slice(start, end);
    return oneLine(`${start > 0 ? '…' : ''}${slice}`, max);
  }
  return null;
};

export const safeText = (html: string, max = 20_000): string =>
  htmlToText(html).slice(0, max);

/**
 * Extracts prose from a government content page while dropping header, menu
 * and accessibility chrome. Paragraphs, table cells and list items survive;
 * this is what a reader would call "the page", not its navigation.
 */
export const structuredText = (html: string, max = 30_000): string => {
  const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1] ?? html;
  const cleaned = main
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<header[\s\S]*?<\/header>/gi, ' ')
    .replace(/<footer[\s\S]*?<\/footer>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ');

  const blocks: string[] = [];
  for (const match of cleaned.matchAll(/<(p|td|li)\b[^>]*>([\s\S]*?)<\/\1>/gi)) {
    const tag = match[1].toLowerCase();
    const line = oneLine(htmlToText(match[2]), 400);
    // Table cells and list items are often deliberately short ("35 km",
    // "06:00–18:00"). Paragraphs need a little more context to be useful.
    const minimum = tag === 'p' ? 24 : 3;
    if (line.length >= minimum && !blocks.includes(line)) blocks.push(line);
  }

  const text = blocks.join('\n');
  return (text.length > 0 ? text : htmlToText(cleaned)).slice(0, max);
};
