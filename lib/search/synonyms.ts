import type { Facet, Signal } from '@/lib/taxonomy';
import type { Localized } from '@/lib/types';

export type Synonym = {
  terms: string[];
  facet?: Facet;
  signal?: Signal;
};

export const SYNONYMS: readonly Synonym[] = [
  { terms: ['waterfall', 'waterfalls', 'falls', 'cascade', 'அருவி', 'நீர்வீழ்ச்சி'], facet: 'WATER' },
  { terms: ['dam', 'reservoir', 'lake', 'check dam', 'boating', 'boat', 'அணை', 'நீர்த்தேக்கம்', 'ஏரி', 'படகு'], facet: 'WATER' },
  { terms: ['river', 'stream', 'brook', 'spring', 'ஆறு', 'ஓடை'], facet: 'WATER' },
  { terms: ['temple', 'temples', 'shrine', 'kovil', 'koil', 'murugan', 'shiva', 'amman', 'pilgrimage', 'கோயில்', 'கோவில்', 'திருக்கோயில்', 'ஆலயம்'], facet: 'SACRED' },
  { terms: ['church', 'mosque', 'ashram', 'meditation', 'spiritual', 'தேவாலயம்', 'மசூதி', 'தியானம்'], facet: 'SACRED' },
  { terms: ['fort', 'palace', 'monument', 'memorial', 'statue', 'கோட்டை', 'அரண்மனை', 'நினைவிடம்', 'சிலை'], facet: 'HERITAGE' },
  { terms: ['heritage', 'historic', 'history', 'museum', 'ancient', 'colonial', 'archaeology', 'art gallery', 'பாரம்பரியம்', 'வரலாறு', 'அருங்காட்சியகம்'], facet: 'HERITAGE' },
  { terms: ['forest', 'jungle', 'wildlife', 'sanctuary', 'national park', 'safari', 'காடு', 'வனம்', 'சரணாலயம்'], facet: 'NATURE' },
  { terms: ['hill', 'hills', 'mountain', 'peak', 'valley', 'ghat', 'ghats', 'mist', 'மலை'], facet: 'NATURE' },
  { terms: ['trek', 'trekking', 'hike', 'hiking', 'trail', 'camp', 'camping', 'adventure', 'டிரெக்கிங்', 'மலையேற்றம்'], facet: 'NATURE' },
  { terms: ['viewpoint', 'view point', 'scenic', 'sunset', 'sunrise', 'picnic', 'garden', 'botanical', 'park', 'zoo', 'காட்சி முனை', 'பூங்கா'], facet: 'NATURE' },
  { terms: ['tea', 'estate', 'plantation', 'coffee', 'தேயிலை', 'தோட்டம்'], facet: 'NATURE' },
  { terms: ['abandoned', 'ruin', 'ruins', 'பாழடைந்த'], facet: 'DARK_HISTORY' },
  { terms: ['dark history', 'tragedy', 'haunted', 'இருண்ட வரலாறு'], facet: 'DARK_HISTORY' },
  { terms: ['factory', 'mill', 'industrial', 'தொழிற்சாலை'], facet: 'INDUSTRIAL' },
  { terms: ['city', 'town', 'urban', 'நகரம்'], facet: 'URBAN' },
  { terms: ['hidden', 'obscure', 'quiet', 'uncrowded', 'offbeat', 'secret', 'மறைவான'], signal: 'OBSCURITY' },
  { terms: ['story', 'legend', 'lore', 'myth', 'கதை', 'புராணம்'], signal: 'NARRATIVE' },
  { terms: ['rising', 'trending', 'popular', 'newly popular', 'famous', 'புகழ்பெறும்'], signal: 'RISING' },
] as const;

export type FacetSuggestion = {
  facet: Facet;
  label: Localized;
  terms: string[];
};

export const FACET_SUGGESTIONS: readonly FacetSuggestion[] = [
  { facet: 'WATER', label: { en: 'Waterfalls & Lakes', ta: 'அருவிகள் & ஏரிகள்' }, terms: ['water', 'waterfall', 'falls', 'dam', 'lake', 'boating', 'அருவி', 'அணை'] },
  { facet: 'SACRED', label: { en: 'Temples & Shrines', ta: 'கோயில்கள்' }, terms: ['temple', 'sacred', 'kovil', 'ashram', 'pilgrimage', 'கோயில்'] },
  { facet: 'HERITAGE', label: { en: 'Heritage & Museums', ta: 'பாரம்பரியம்' }, terms: ['heritage', 'fort', 'museum', 'monument', 'history', 'கோட்டை'] },
  { facet: 'NATURE', label: { en: 'Nature, Hills & Treks', ta: 'இயற்கை & மலைகள்' }, terms: ['nature', 'forest', 'hill', 'trek', 'tea', 'safari', 'park', 'காடு', 'மலை'] },
  { facet: 'DARK_HISTORY', label: { en: 'Dark history', ta: 'இருண்ட வரலாறு' }, terms: ['dark', 'abandoned', 'ruins'] },
  { facet: 'INDUSTRIAL', label: { en: 'Industrial heritage', ta: 'தொழில்துறை' }, terms: ['industrial', 'factory', 'mill'] },
  { facet: 'URBAN', label: { en: 'Urban landmarks', ta: 'நகர்ப்புறம்' }, terms: ['urban', 'city'] },
] as const;

export const STOPWORDS = new Set([
  'near',
  'nearby',
  'around',
  'in',
  'at',
  'the',
  'a',
  'an',
  'of',
  'from',
  'to',
  'and',
  'or',
  'with',
  'for',
  'best',
  'top',
  'good',
  'places',
  'place',
  'visit',
  'tourist',
  'tourism',
  'sightseeing',
  'spots',
  'spot',
  'trip',
  'weekend',
  'அருகில்',
  'அருகே',
  'இல்',
  'உள்ள',
  'சுற்றுலா',
  'இடங்கள்',
]);

/** NFC, lowercase, punctuation to spaces, collapse whitespace. */
export const normalize = (value: string): string =>
  value
    .normalize('NFC')
    .toLowerCase()
    .replace(/[.,!?;:()[\]{}"'’‘“”/\\|]+/g, ' ')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const phrasePattern = (phrase: string): RegExp =>
  new RegExp(`(^|\\s)${escapeRegExp(phrase)}(?=\\s|$)`, 'u');

export const containsPhrase = (haystack: string, phrase: string): boolean =>
  phrasePattern(phrase).test(haystack);

export const removePhrase = (haystack: string, phrase: string): string =>
  haystack
    .replace(phrasePattern(phrase), ' ')
    .replace(/\s+/g, ' ')
    .trim();

export const removeStopwords = (value: string): string =>
  value
    .split(' ')
    .filter((token) => token && !STOPWORDS.has(token))
    .join(' ')
    .trim();
