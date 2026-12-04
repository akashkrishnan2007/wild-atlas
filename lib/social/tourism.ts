import type { Facet } from '@/lib/taxonomy';

/**
 * Tourism-intent helpers shared by the social adapters, the map
 * recommendations and the place social panel.
 *
 * The social APIs rank by engagement, not by travel relevance. Without an
 * explicit tourism query and a content guard, a generic "Coimbatore" search can
 * return disaster, crime, movie or real-estate videos that have nothing to do
 * with visiting the place.
 */

const STRONG_BLOCK_PHRASES = [
  // Disaster / accident / emergency
  'natural disaster',
  'disaster',
  'landslide',
  'landslides',
  'mudslide',
  'mudslides',
  'flash flood',
  'flood',
  'floods',
  'flooded',
  'flooding',
  'floodwater',
  'cloudburst',
  'cyclone',
  'cyclones',
  'death toll',
  'dead body',
  'body found',
  'killed',
  'killing',
  'died',
  'death',
  'deaths',
  'injured',
  'injury',
  'accident',
  'accidents',
  'road accident',
  'bus accident',
  'car accident',
  'collision',
  'crash',
  'overturned',
  'fell into',
  'missing person',
  'missing persons',
  'reported missing',
  'trapped',
  'rescue operation',
  'rescued',
  'evacuated',
  'evacuation',
  'washed away',
  'swept away',
  'drowned',
  'capsized',
  'boat capsized',
  'stampede',
  'crowd crush',
  'collapsed',
  'collapse',
  'building collapse',
  'bridge collapse',
  'fire accident',
  'fire broke out',
  'explosion',
  'rain havoc',
  'rain lashed',
  'rains lashed',
  'rain lash',
  'rains lash',
  'inundated',
  'waterlogging',
  'water logged',
  'tree uprooted',
  'bodies recovered',
  'lost their lives',
  'critical condition',
  'hospitalised',
  'hospitalized',
  'post-mortem',
  'ndrf',
  'sdrf',
  'fire and rescue',
  'police said',
  'officials said',
  'breaking news',
  'news update',
  'red alert',
  'heavy rain alert',
  'tragedy',
  'tragic',
  // Crime / politics / law
  'murder',
  'rape',
  'suicide',
  'protest',
  'bandh',
  'curfew',
  'riots',
  'rioting',
  'arrested',
  'arrest',
  'crime',
  'scam',
  'fraud',
  'corruption',
  'verdict',
  'court order',
  'election',
  'elections',
  'minister',
  'political party',
  // Off-topic feeds that ride along with place searches
  'job vacancy',
  'job openings',
  'recruitment',
  'admit card',
  'exam result',
  'syllabus',
  'house for sale',
  'home for sale',
  'home tour',
  'real estate',
  'property for sale',
  'apartment for sale',
  'villa for sale',
  'stock market',
  'share market',
  'personal loan',
  'video song',
  'movie song',
  'movie review',
  'film review',
  'teaser',
  'trailer',
  'comedy scene',
  'tv serial',
  'serial actress',
  'whatsapp status',
  'ringtone',
];

const TAMIL_BLOCK_TERMS = [
  'நிலச்சரிவு',
  'மண்சரிவு',
  'வெள்ளம்',
  'வெள்ளப்பெருக்கு',
  'மழை வெள்ளம்',
  'விபத்து',
  'சாலை விபத்து',
  'விபத்தில்',
  'மோதல்',
  'கவிழ்ந்தது',
  'உயிரிழப்பு',
  'உயிர் பறி',
  'இறந்த',
  'மரணம்',
  'பலி',
  'சடலம்',
  'காயம்',
  'காயமடைந்த',
  'மீட்பு',
  'மீட்புப் பணி',
  'போராட்டம்',
  'வேலைநிறுத்தம்',
  'காவல்துறை',
  'குற்றம்',
  'கொலை',
  'தற்கொலை',
  'கைது',
  'தீ விபத்து',
  'புயல்',
  'சூறாவளி',
  'வானிலை எச்சரிக்கை',
  'மரம் விழுந்து',
  'சாலை மூடப்பட்டது',
  'தேர்தல்',
  'அரசியல்',
  'நீதிமன்றம்',
  'ஊழல்',
  'வேலைவாய்ப்பு',
  'வீடு விற்பனை',
  'திரைப்படம்',
  'பாடல்',
];

const SOFT_BLOCK_PHRASES = [
  'heavy rain',
  'rainfall',
  'rain alert',
  'storm',
  'weather warning',
  'weather update',
  'weather report',
  'weather today',
  'damage',
  'damaged',
  'alert',
  'fire',
  'police',
  'government order',
  'road blocked',
  'road closed',
  'traffic diversion',
  'tree fall',
  'power cut',
  'power outage',
];

const TOURISM_PHRASES = [
  'waterfall',
  'waterfalls',
  'falls',
  'viewpoint',
  'view point',
  'trek',
  'trekking',
  'hiking',
  'hill station',
  'hillstation',
  'temple',
  'darshan',
  'festival',
  'forest',
  'wildlife',
  'safari',
  'sanctuary',
  'nature',
  'scenic',
  'sunset',
  'sunrise',
  'monsoon',
  'camping',
  'boating',
  'dam',
  'lake',
  'heritage',
  'history',
  'museum',
  'park',
  'beach',
  'tea estate',
  'estate',
  'tourism',
  'tourist',
  'tourists',
  'travel',
  'traveller',
  'traveler',
  'trip',
  'visit',
  'visiting',
  'guide',
  'vlog',
  'things to do',
  'places to visit',
  'weekend getaway',
  'road trip',
  'homestay',
  'resort',
  'adventure',
  'picnic',
  'must visit',
  'hidden place',
  'hidden places',
  'offbeat',
  'ecotourism',
  'eco tourism',
  'one day trip',
  'family trip',
];

const TAMIL_TOURISM_TERMS = [
  'சுற்றுலா',
  'அருவி',
  'நீர்வீழ்ச்சி',
  'கோயில்',
  'கோவில்',
  'மலை',
  'வனம்',
  'காடு',
  'பயணம்',
  'இயற்கை',
  'காட்சி',
  'ஒருநாள் பயணம்',
];

const escapeRegExp = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const phrasePattern = (phrases: string[]): RegExp =>
  new RegExp(`\\b(?:${phrases.map(escapeRegExp).join('|')})\\b`, 'gi');

const STRONG_BLOCK_PATTERN = phrasePattern(STRONG_BLOCK_PHRASES);
const SOFT_BLOCK_PATTERN = phrasePattern(SOFT_BLOCK_PHRASES);
const TOURISM_PATTERN = phrasePattern(TOURISM_PHRASES);

const countMatches = (text: string, pattern: RegExp): number => {
  const matches = text.match(pattern);
  return matches?.length ?? 0;
};

export interface TourismContentAssessment {
  tourism: boolean;
  score: number;
  tourismTerms: number;
  blockedTerms: number;
  reason: 'TOURISM' | 'NEUTRAL' | 'DISASTER_OR_NEWS' | 'OFF_TOPIC';
}

/** Combines the title/caption fields that the social APIs expose. */
export function socialContentText(item: {
  title?: string | null;
  caption?: string | null;
  description?: string | null;
  raw?: Record<string, unknown> | null;
}): string {
  const raw = item.raw ?? {};
  const snippet =
    raw.snippet && typeof raw.snippet === 'object' && !Array.isArray(raw.snippet)
      ? (raw.snippet as Record<string, unknown>)
      : {};
  const rawStrings = [
    'title',
    'scrapedTitle',
    'description',
    'markdown',
    'fullText',
    'caption',
    'text',
  ]
    .map((key) => {
      const value = raw[key];
      return typeof value === 'string' ? value : null;
    })
    .concat(
      ['title', 'description'].map((key) => {
        const value = snippet[key];
        return typeof value === 'string' ? value : null;
      }),
    );

  return [item.title, item.caption, item.description, ...rawStrings]
    .filter((value): value is string => Boolean(value && value.trim()))
    .join(' ')
    .slice(0, 4_000);
}

/**
 * Keeps travel content and drops disaster/news/off-topic posts. A strong block
 * wins even when a post also mentions a tourism word (for example a landslide
 * story with "tourism" in the headline).
 */
export function assessTourismContent(input: string): TourismContentAssessment {
  const text = input.trim();
  if (!text) {
    return {
      tourism: true,
      score: 0,
      tourismTerms: 0,
      blockedTerms: 0,
      reason: 'NEUTRAL',
    };
  }

  const lower = text.toLowerCase();
  const strongBlocked = countMatches(text, STRONG_BLOCK_PATTERN);
  const softBlocked = countMatches(text, SOFT_BLOCK_PATTERN);
  const tourismTerms = countMatches(text, TOURISM_PATTERN);
  const tamilBlocked = TAMIL_BLOCK_TERMS.filter((term) => lower.includes(term)).length;
  const tamilTourism = TAMIL_TOURISM_TERMS.filter((term) => lower.includes(term)).length;

  const blockedTerms = strongBlocked + tamilBlocked;
  const tourismCount = tourismTerms + tamilTourism;

  if (strongBlocked > 0 || tamilBlocked > 0) {
    return {
      tourism: false,
      score: -100,
      tourismTerms: tourismCount,
      blockedTerms,
      reason: 'DISASTER_OR_NEWS',
    };
  }

  if (softBlocked > 0 && tourismCount === 0) {
    return {
      tourism: false,
      score: -20,
      tourismTerms: 0,
      blockedTerms: softBlocked,
      reason: 'OFF_TOPIC',
    };
  }

  return {
    tourism: true,
    score: tourismCount * 2 + (softBlocked === 0 ? 1 : 0),
    tourismTerms: tourismCount,
    blockedTerms: softBlocked,
    reason: tourismCount > 0 ? 'TOURISM' : 'NEUTRAL',
  };
}

export const isTourismSocialContent = (input: string): boolean =>
  assessTourismContent(input).tourism;

export interface TourismSearchAnchor {
  name: string;
  nameTa?: string | null;
  facets?: readonly (Facet | string)[] | null;
}

const FEATURE_BY_NAME: Array<{
  match: RegExp;
  named: RegExp;
  noun: string;
}> = [
  { match: /(falls?|waterfalls?|aruv)/i, named: /(falls?|waterfalls?)/i, noun: 'waterfall' },
  { match: /(dam|reservoir|lake)/i, named: /(dam|reservoir|lake)/i, noun: 'dam view' },
  {
    match: /(temple|kovil|koil|church|mosque|ashram)/i,
    named: /(temple|kovil|koil|church|mosque|ashram)/i,
    noun: 'temple',
  },
  {
    match: /(view\s?point|view|peak|hill|mountain|malai)/i,
    named: /(view\s?point|view|peak|hill|mountain)/i,
    noun: 'viewpoint',
  },
  {
    match: /(forest|wildlife|sanctuary|tiger|elephant|safari)/i,
    named: /(forest|wildlife|sanctuary|safari)/i,
    noun: 'wildlife safari',
  },
  {
    match: /(fort|palace|museum|heritage|historic)/i,
    named: /(fort|palace|museum|heritage)/i,
    noun: 'heritage',
  },
  {
    match: /(tea|estate|factory|mill)/i,
    named: /(tea|estate|factory)/i,
    noun: 'tea estate',
  },
  { match: /(park|beach|garden)/i, named: /(park|beach|garden)/i, noun: 'park' },
];

const FACET_FEATURE: Partial<Record<Facet, string>> = {
  WATER: 'waterfall',
  SACRED: 'temple',
  HERITAGE: 'heritage',
  NATURE: 'nature',
  INDUSTRIAL: 'factory visit',
  URBAN: 'city tour',
  DARK_HISTORY: 'heritage',
};

const featureFor = (
  name: string,
  facets: readonly (Facet | string)[] | null | undefined,
): { noun: string; named: boolean } => {
  for (const feature of FEATURE_BY_NAME) {
    if (feature.match.test(name)) {
      return { noun: feature.noun, named: feature.named.test(name) };
    }
  }

  for (const facet of facets ?? []) {
    const noun = FACET_FEATURE[facet as Facet];
    if (noun) return { noun, named: false };
  }

  return { noun: 'tourist place', named: false };
};

/**
 * Builds several natural tourism queries instead of one generic city query.
 * The first anchors are the nearest tourist spots, so the search follows the
 * place the user is actually looking at and asks what it is known for.
 */
const normalizeSearchKey = (value: string): string =>
  value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

export function buildTourismSearchQueries(input: {
  anchors?: TourismSearchAnchor[] | null;
  areaName?: string | null;
  userQuery?: string | null;
  limit?: number;
}): string[] {
  const limit = Math.min(Math.max(input.limit ?? 4, 1), 8);
  const queries: string[] = [];
  const seen = new Set<string>();

  const push = (value: string | null | undefined) => {
    if (queries.length >= limit) return;
    const query = value?.replace(/\s+/g, ' ').trim();
    if (!query || query.length < 3) return;
    const key = query.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    if (!key || seen.has(key)) return;
    seen.add(key);
    queries.push(query);
  };

  push(input.userQuery);

  const areaName = input.areaName?.trim() || null;
  const areaKey = areaName ? normalizeSearchKey(areaName) : '';
  const withArea = (name: string): string => {
    if (!areaName || !areaKey) return name;
    const nameKey = normalizeSearchKey(name);
    return nameKey.includes(areaKey) || areaKey.includes(nameKey) ? name : `${name} ${areaName}`;
  };

  for (const anchor of input.anchors ?? []) {
    if (queries.length >= limit) break;
    const name = anchor.name.trim();
    if (!name) continue;
    const feature = featureFor(name, anchor.facets);
    const located = withArea(name);
    push(feature.named ? `${located} tourism` : `${located} ${feature.noun}`);
    push(`${located} famous for`);
  }

  push(areaName ? `${areaName} tourist places` : null);
  push(areaName ? `${areaName} tourism` : null);

  if (queries.length === 0) {
    const fallbackArea = areaName || 'Coimbatore';
    push(`${fallbackArea} tourist places`);
    push(`${fallbackArea} waterfalls`);
    push(`${fallbackArea} temples`);
    push(`${fallbackArea} viewpoints`);
  }

  return queries.slice(0, limit);
}

/** Platform search URLs for the multiple tourism keywords. */
export const tourismPlatformSearchUrl = (
  platform: 'INSTAGRAM' | 'YOUTUBE' | 'FACEBOOK',
  query: string,
): string => {
  const encoded = encodeURIComponent(query);
  if (platform === 'INSTAGRAM') {
    return `https://www.instagram.com/explore/search/keyword/?q=${encoded}`;
  }
  if (platform === 'YOUTUBE') {
    return `https://www.youtube.com/results?search_query=${encoded}`;
  }
  return `https://www.facebook.com/search/top?q=${encoded}`;
};
