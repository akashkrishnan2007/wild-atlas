import { createHash } from 'node:crypto';
import type { MediaSpotOwnership } from '@/db/schema/media';

const GENERIC_PLACE_WORDS = new Set([
  'falls', 'fall', 'waterfalls', 'waterfall', 'dam', 'reservoir', 'viewpoint',
  'view', 'point', 'hill', 'hills', 'hillstation', 'temple', 'kovil', 'park',
  'forest', 'reserve', 'sanctuary', 'wildlife', 'lake', 'beach', 'peak',
  'estate', 'tea', 'factory', 'museum', 'eco', 'tourism', 'the', 'and', 'of',
  'near', 'road', 'route', 'hidden', 'secret', 'offbeat', 'beautiful', 'best',
  'top', 'must', 'visit', 'place', 'places', 'spot', 'spots', 'travel',
]);

export const normalizeName = (value: string): string =>
  value
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\u0B80-\u0BFF]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export const normalizePlaceKey = (value: string): string => {
  const tokens = normalizeName(value)
    .split(' ')
    .filter((token) => token.length > 1 && !GENERIC_PLACE_WORDS.has(token));
  return tokens.join(' ').trim();
};

const editDistance = (a: string, b: string): number => {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > 2) return 99;
  const previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= b.length; j += 1) {
      current[j] = Math.min(
        previous[j] + 1,
        current[j - 1] + 1,
        previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    for (let j = 0; j <= b.length; j += 1) previous[j] = current[j];
  }
  return previous[b.length];
};

const tokenAppears = (needle: string, haystackTokens: string[]): boolean => {
  if (needle.length < 3) return false;
  if (haystackTokens.includes(needle)) return true;
  if (needle.length < 5) return false;
  return haystackTokens.some(
    (token) => token.length >= 4 && editDistance(needle, token) <= (needle.length >= 8 ? 2 : 1),
  );
};

/** True when a known place label is present (allowing transliteration slips). */
export const labelAppearsInText = (label: string, text: string): boolean => {
  const labelTokens = normalizePlaceKey(label).split(' ').filter(Boolean);
  if (labelTokens.length === 0) return false;
  const textTokens = normalizeName(text).split(' ').filter(Boolean);
  // Every distinctive token must appear. This prevents "Coimbatore South"
  // from matching a post that only says "Coimbatore".
  return labelTokens.every((token) => tokenAppears(token, textTokens));
};

const FEATURE_WORD =
  /\b(falls?|waterfalls?|dam|reservoir|hills?|hillstation|peak|viewpoint|temple|kovil|forest|sanctuary|estate|lake|beach|park|museum|ashram|cave|trek|trail|mountains?)\b/i;

export const tokenSimilarity = (left: string, right: string): number => {
  const a = new Set(normalizePlaceKey(left).split(' ').filter(Boolean));
  const b = new Set(normalizePlaceKey(right).split(' ').filter(Boolean));
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const token of a) if (b.has(token)) intersection += 1;
  return (2 * intersection) / (a.size + b.size);
};

export const slugifySpot = (name: string): string => {
  const base = normalizePlaceKey(name)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 70);
  if (base.length >= 3) return base;
  const hash = createHash('sha1').update(name).digest('hex').slice(0, 10);
  return `spot-${hash}`;
};

export const parseCompactNumber = (raw: string | undefined | null): number | null => {
  if (!raw) return null;
  const cleaned = raw.replace(/,/g, '').trim().toLowerCase();
  const match = cleaned.match(/^([\d.]+)\s*([km])?$/);
  if (!match) return null;
  const value = Number(match[1]);
  if (!Number.isFinite(value)) return null;
  const unit = match[2];
  if (unit === 'k') return Math.round(value * 1_000);
  if (unit === 'm') return Math.round(value * 1_000_000);
  return Math.round(value);
};

const MONTHS: Record<string, number> = {
  january: 0, february: 1, march: 2, april: 3, may: 4, june: 5,
  july: 6, august: 7, september: 8, october: 9, november: 10, december: 11,
  jan: 0, feb: 1, mar: 2, apr: 3, jun: 5, jul: 6, aug: 7, sep: 8, sept: 8,
  oct: 9, nov: 10, dec: 11,
};

export const parseSocialDate = (text: string): Date | null => {
  const iso = text.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  if (iso) {
    const date = new Date(Date.UTC(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])));
    if (!Number.isNaN(date.getTime())) return date;
  }

  const named = text.match(
    /\b(?:on\s+)?(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\s+(\d{1,2}),?\s+(20\d{2})\b/i,
  );
  if (named) {
    const month = MONTHS[named[1].toLowerCase()];
    const date = new Date(Date.UTC(Number(named[3]), month, Number(named[2])));
    if (!Number.isNaN(date.getTime())) return date;
  }
  return null;
};

export interface ParsedSocialStats {
  likes?: number;
  comments?: number;
  views?: number;
  shares?: number;
  postedAt?: Date | null;
}

export const parseSocialStats = (text: string): ParsedSocialStats => {
  const stats: ParsedSocialStats = {};
  const numberPattern = '(\\d[\\d,.]*(?:[kKmM])?)';

  const likes = text.match(new RegExp(`${numberPattern}\\s*likes?\\b`, 'i'));
  if (likes) stats.likes = parseCompactNumber(likes[1]) ?? undefined;

  const comments = text.match(new RegExp(`${numberPattern}\\s*comments?\\b`, 'i'));
  if (comments) stats.comments = parseCompactNumber(comments[1]) ?? undefined;

  const views = text.match(new RegExp(`${numberPattern}\\s*(?:plays?|views?)\\b`, 'i'));
  if (views) stats.views = parseCompactNumber(views[1]) ?? undefined;

  const shares = text.match(new RegExp(`${numberPattern}\\s*shares?\\b`, 'i'));
  if (shares) stats.shares = parseCompactNumber(shares[1]) ?? undefined;

  stats.postedAt = parseSocialDate(text);
  return stats;
};

export const extractAuthorHandle = (text: string): string | null => {
  const parenthesized = text.match(/\(@([A-Za-z0-9._]+)\)/);
  if (parenthesized) return parenthesized[1];

  const descriptionStyle = text.match(/\b-\s*([A-Za-z0-9._]{3,30})\s+on\s+/);
  if (descriptionStyle) return descriptionStyle[1];

  const mention = text.match(/@([A-Za-z0-9._]{3,30})/);
  return mention ? mention[1] : null;
};

export const extractInstagramShortcode = (url: string): string | null => {
  const match = url.match(/instagram\.com\/(?:p|reel|tv)\/([A-Za-z0-9_-]+)/i);
  return match?.[1] ?? null;
};

export const extractYouTubeVideoId = (url: string): string | null => {
  const short = url.match(/youtu\.be\/([A-Za-z0-9_-]{6,})/i);
  if (short) return short[1];
  const watch = url.match(/[?&]v=([A-Za-z0-9_-]{6,})/i);
  if (watch) return watch[1];
  const embed = url.match(/youtube\.com\/(?:embed|shorts)\/([A-Za-z0-9_-]{6,})/i);
  return embed?.[1] ?? null;
};

/**
 * Extracts the most likely place label from a caption/title. `knownLabels` are
 * dynamic anchors (the site catalog, current search terms), never a hardcoded
 * place list.
 */
export const chooseLocationLabel = (
  text: string,
  fallback?: string | null,
  knownLabels: string[] = [],
): string | null => {
  const sorted = [...knownLabels]
    .filter((label) => label.trim().length >= 3)
    .sort((a, b) => normalizePlaceKey(b).length - normalizePlaceKey(a).length);

  const matched = sorted.filter((label) => labelAppearsInText(label, text));
  if (matched.length > 0) {
    // Prefer named features over broad city/locality anchors. This keeps a
    // post about Siruvani tagged to the falls, not to the district centroid.
    const specific = matched.filter((label) => FEATURE_WORD.test(label));
    const pool = specific.length > 0 ? specific : matched;
    return pool.sort(
      (a, b) => normalizePlaceKey(b).length - normalizePlaceKey(a).length || b.length - a.length,
    )[0];
  }

  const namedPlace = text.match(
    /\b([A-Z][A-Za-z'’]+(?:\s+[A-Z][A-Za-z'’]+){0,3})\s+(Falls|Waterfalls|Dam|Hills|Temple|Peak|Forest|Viewpoint|Reservoir|Lake|Estate|Park|Beach)\b/,
  );
  if (namedPlace) return `${namedPlace[1]} ${namedPlace[2]}`;

  const hashtags = text.match(/#[A-Za-z0-9_]+/g) ?? [];
  for (const hashtag of hashtags) {
    const compact = hashtag.slice(1).toLowerCase();
    if (compact.length < 5) continue;
    for (const label of sorted) {
      if (normalizePlaceKey(label).replace(/\s+/g, '') === compact) return label;
    }
  }

  return fallback?.trim() || null;
};

export const extractLocationLabels = (text: string, knownLabels: string[] = []): string[] => {
  const labels = new Set<string>();
  for (const label of knownLabels) {
    if (labelAppearsInText(label, text)) labels.add(label);
  }

  const pattern = /\b([A-Z][A-Za-z'’]+(?:\s+[A-Z][A-Za-z'’]+){0,3})\s+(Falls|Waterfalls|Dam|Hills|Temple|Peak|Forest|Viewpoint|Reservoir|Lake|Estate|Park|Beach)\b/g;
  for (const match of text.matchAll(pattern)) {
    labels.add(`${match[1]} ${match[2]}`);
  }
  return Array.from(labels).slice(0, 6);
};

export const inferOwnership = (text: string): MediaSpotOwnership => {
  const lower = text.toLowerCase();
  if (/\b(forest department|tamil nadu tourism|ttdc|government|reserve forest|wildlife sanctuary|archaeological|asi)\b/.test(lower)) {
    return 'GOVERNMENT';
  }
  if (/\b(private|resort|homestay|farm stay|estate|tea factory|ticket|entry fee|entry charge|booking|guest house|cafe|theme park)\b/.test(lower)) {
    return 'PRIVATE';
  }
  if (/\b(community|village|tribal|sacred grove)\b/.test(lower)) return 'COMMUNITY';
  return 'UNKNOWN';
};

export const inferAccessHint = (text: string): string | null => {
  const lower = text.toLowerCase();
  const hints: string[] = [];
  if (/\b(permit|forest permission|checkpost|check post)\b/.test(lower)) hints.push('permit mentioned');
  if (/\b(entry fee|entry charge|entry ticket|ticket|tickets)\b/.test(lower)) hints.push('entry fee mentioned');
  if (/\b(seasonal|monsoon|closed during|open only)\b/.test(lower)) hints.push('seasonal access mentioned');
  if (/\b(time slot|slot|timing|timings|opens at|closes at)\b/.test(lower)) hints.push('timings mentioned');
  if (/\b(restricted|no entry|private property|closed)\b/.test(lower)) hints.push('restricted access mentioned');
  if (/\b(booking|book in advance|reservation)\b/.test(lower)) hints.push('booking mentioned');
  if (/\b(night driving|night travel|ghat road)\b/.test(lower)) hints.push('road timing/night driving mentioned');

  if (hints.length > 0) return `${hints.slice(0, 3).join(', ')}; verify before visiting.`;
  return null;
};

export const detectScript = (text: string): 'tamil' | 'latin' | 'other' => {
  const tamil = (text.match(/[\u0B80-\u0BFF]/g) ?? []).length;
  const latin = (text.match(/[A-Za-z]/g) ?? []).length;
  if (tamil > latin && tamil > 3) return 'tamil';
  if (latin > 3) return 'latin';
  return 'other';
};
