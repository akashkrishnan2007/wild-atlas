/**
 * Hard geo-fence for social discovery.
 *
 * Broad searches for "waterfalls near Coimbatore" can return posts about
 * Colorado or Bali. This module refuses to attach those posts to a radius
 * result: every kept post must name a place in the current result set, and the
 * linked place must itself be inside the requested radius.
 */

export type SocialFencePlace = {
  /** Stable recommendation id. For catalog/web places this equals the slug. */
  id: string;
  slug: string;
  name: string;
  nameTa?: string | null;
  /** Straight-line distance from the request centre, when known. */
  distanceM?: number | null;
};

export type SocialFenceItem = {
  url: string;
  title?: string | null;
  caption?: string | null;
  description?: string | null;
  mentionedLocations?: string[] | null;
  hashtags?: string[] | null;
};

export type SocialMatchMethod = 'NAME' | 'LOCATION_TAG' | 'HASHTAG';

export type SocialPlaceLink = {
  placeId: string;
  placeSlug: string;
  placeName: string;
  placeNameTa: string | null;
  matchedBy: SocialMatchMethod;
  matchScore: number;
};

export type FencedSocialItem<T extends SocialFenceItem> = T & SocialPlaceLink;

export type SocialFenceDropped = {
  noPlace: number;
  outsideRadius: number;
  duplicate: number;
};

export type SocialFenceResult<T extends SocialFenceItem> = {
  kept: Array<FencedSocialItem<T>>;
  dropped: SocialFenceDropped;
};

type CandidateKey = {
  value: string;
  weight: number;
  token: boolean;
};

const GENERIC_TOKENS = new Set([
  // English category words
  'falls',
  'fall',
  'waterfall',
  'waterfalls',
  'water',
  'temple',
  'temples',
  'kovil',
  'koil',
  'hills',
  'hill',
  'view',
  'viewpoint',
  'point',
  'lake',
  'park',
  'forest',
  'river',
  'dam',
  'beach',
  'cave',
  'fort',
  'palace',
  'garden',
  'estate',
  'tea',
  'road',
  'trek',
  'trail',
  'peak',
  'mountain',
  'valley',
  'sanctuary',
  'reserve',
  'wildlife',
  // Region words that are too broad to prove a specific place
  'coimbatore',
  'kovai',
  'india',
  'tamil',
  'nadu',
  'tamilnadu',
  'western',
  'ghats',
  'wild',
  'atlas',
  'travel',
  'tourism',
  'tourist',
  'places',
  'place',
  'near',
  'nearby',
  // Tamil category words
  'அருவி',
  'நீர்வீழ்ச்சி',
  'கோவில்',
  'கோயில்',
  'மலை',
  'ஏரி',
  'காடு',
  'அணை',
  'பூங்கா',
  'கோயம்புத்தூர்',
  'சுற்றுலா',
]);

const normalize = (value: string): string =>
  value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const compact = (value: string): string => normalize(value).replace(/[^\p{L}\p{N}]/gu, '');

const splitWords = (value: string): string[] =>
  normalize(value)
    .split(/[\s\-–—/|]+/)
    .map((word) => word.trim())
    .filter(Boolean);

const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const tokenRegexCache = new Map<string, RegExp>();

const tokenPattern = (token: string): RegExp => {
  const cached = tokenRegexCache.get(token);
  if (cached) return cached;
  const pattern = new RegExp(`(^|[^\\p{L}\\p{N}])${escapeRegExp(token)}([^\\p{L}\\p{N}]|$)`, 'u');
  tokenRegexCache.set(token, pattern);
  return pattern;
};

const placeKeys = (place: SocialFencePlace): CandidateKey[] => {
  const keys = new Map<string, CandidateKey>();

  const push = (raw: string | null | undefined, weight: number, token: boolean): void => {
    if (!raw) return;
    const value = normalize(raw);
    if (value.length < 4) return;
    if (!token && GENERIC_TOKENS.has(value)) return;
    const existing = keys.get(value);
    if (!existing || existing.weight < weight) {
      keys.set(value, { value, weight, token });
    }
  };

  push(place.name, 100, false);
  push(place.nameTa, 95, false);

  const slugPhrase = place.slug.replace(/-/g, ' ');
  if (normalize(slugPhrase) !== normalize(place.name)) {
    push(slugPhrase, 90, false);
  }

  for (const source of [place.name, place.nameTa ?? '', slugPhrase]) {
    for (const word of splitWords(source)) {
      if (GENERIC_TOKENS.has(word)) continue;
      if (word.length < 4) continue;
      push(word, 55, true);
    }
  }

  return Array.from(keys.values()).sort((a, b) => b.weight - a.weight);
};

const itemText = (item: SocialFenceItem): string =>
  normalize(
    [item.title, item.caption, item.description, ...(item.hashtags ?? [])]
      .filter((part): part is string => Boolean(part))
      .join(' '),
  );

const itemHashtags = (item: SocialFenceItem, text: string): Set<string> => {
  const tags = new Set<string>();
  for (const tag of item.hashtags ?? []) {
    const value = compact(tag.replace(/^#/, ''));
    if (value) tags.add(value);
  }
  for (const match of text.matchAll(/#([\p{L}\p{N}_]+)/gu)) {
    const value = compact(match[1] ?? '');
    if (value) tags.add(value);
  }
  return tags;
};

const matchAgainstPlace = (
  place: SocialFencePlace,
  text: string,
  locationText: string,
  hashtags: Set<string>,
): SocialPlaceLink | null => {
  let best: SocialPlaceLink | null = null;
  const consider = (score: number, matchedBy: SocialMatchMethod): void => {
    if (best && best.matchScore >= score) return;
    best = {
      placeId: place.id,
      placeSlug: place.slug,
      placeName: place.name,
      placeNameTa: place.nameTa ?? null,
      matchedBy,
      matchScore: score,
    };
  };

  for (const key of placeKeys(place)) {
    const compactKey = compact(key.value);
    if (compactKey && hashtags.has(compactKey)) {
      consider(key.weight + 35, 'HASHTAG');
    }

    if (!key.token) {
      if (text.includes(key.value)) {
        consider(key.weight + 20, 'NAME');
      }
      if (
        locationText.includes(key.value) ||
        (locationText.length >= 4 && key.value.includes(locationText))
      ) {
        consider(key.weight + 8, 'LOCATION_TAG');
      }
      continue;
    }

    if (tokenPattern(key.value).test(text)) {
      consider(key.weight + 12, 'NAME');
    }
    if (tokenPattern(key.value).test(locationText)) {
      consider(key.weight + 4, 'LOCATION_TAG');
    }
  }

  return best;
};

/** Chooses the single best place match for a post, or null. */
export const matchSocialItemToPlace = <T extends SocialFenceItem>(
  item: T,
  places: SocialFencePlace[],
): SocialPlaceLink | null => {
  if (!item.url?.trim()) return null;
  const text = itemText(item);
  const locationText = normalize((item.mentionedLocations ?? []).join(' '));
  if (!text && !locationText) return null;

  const hashtags = itemHashtags(item, text);
  let best: SocialPlaceLink | null = null;
  for (const place of places) {
    const match = matchAgainstPlace(place, text, locationText, hashtags);
    if (match && (!best || match.matchScore > best.matchScore)) {
      best = match;
    }
  }
  return best;
};

export type SocialFenceOptions = {
  radiusM?: number | null;
};

/**
 * Filters posts to those naming a place in `places`, then enforces the radius
 * on the linked place. Duplicate URLs keep the strongest match.
 */
export const fenceSocialItems = <T extends SocialFenceItem>(
  items: T[],
  places: SocialFencePlace[],
  options: SocialFenceOptions = {},
): SocialFenceResult<T> => {
  const dropped: SocialFenceDropped = { noPlace: 0, outsideRadius: 0, duplicate: 0 };
  const keptByUrl = new Map<string, FencedSocialItem<T>>();
  const order: string[] = [];
  const radiusM =
    typeof options.radiusM === 'number' && Number.isFinite(options.radiusM)
      ? options.radiusM
      : null;

  for (const item of items) {
    const url = item.url?.trim();
    if (!url) {
      dropped.noPlace += 1;
      continue;
    }
    const match = matchSocialItemToPlace(item, places);
    if (!match) {
      dropped.noPlace += 1;
      continue;
    }
    const linkedPlace = places.find((place) => place.slug === match.placeSlug);
    if (radiusM !== null) {
      if (
        !linkedPlace ||
        typeof linkedPlace.distanceM !== 'number' ||
        !Number.isFinite(linkedPlace.distanceM)
      ) {
        dropped.outsideRadius += 1;
        continue;
      }
      if (linkedPlace.distanceM > radiusM) {
        dropped.outsideRadius += 1;
        continue;
      }
    }

    const existing = keptByUrl.get(url);
    if (existing) {
      dropped.duplicate += 1;
      if (match.matchScore > existing.matchScore) {
        keptByUrl.set(url, { ...item, ...match });
      }
      continue;
    }

    keptByUrl.set(url, { ...item, ...match });
    order.push(url);
  }

  return {
    kept: order.map((url) => keptByUrl.get(url)!).filter(Boolean),
    dropped,
  };
};
