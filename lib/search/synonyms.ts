import type { Facet, Signal } from '@/lib/taxonomy';
import type { Localized } from '@/lib/types';

export type Synonym = {
  terms: string[];
  facet?: Facet;
  signal?: Signal;
};

export const SYNONYMS: readonly Synonym[] = [
  { terms: ['waterfall', 'waterfalls', 'falls', 'அருவி', 'நீர்வீழ்ச்சி'], facet: 'WATER' },
  { terms: ['dam', 'reservoir', 'lake', 'அணை', 'நீர்த்தேக்கம்'], facet: 'WATER' },
  { terms: ['river', 'stream', 'ஆறு', 'ஓடை'], facet: 'WATER' },
  { terms: ['temple', 'shrine', 'கோயில்', 'கோவில்', 'திருக்கோயில்'], facet: 'SACRED' },
  { terms: ['church', 'mosque', 'தேவாலயம்', 'மசூதி'], facet: 'SACRED' },
  { terms: ['fort', 'palace', 'கோட்டை', 'அரண்மனை'], facet: 'HERITAGE' },
  { terms: ['heritage', 'historic', 'history', 'பாரம்பரியம்', 'வரலாறு'], facet: 'HERITAGE' },
  { terms: ['forest', 'jungle', 'wildlife', 'காடு', 'வனம்'], facet: 'NATURE' },
  { terms: ['hill', 'hills', 'mountain', 'மலை'], facet: 'NATURE' },
  { terms: ['viewpoint', 'view point', 'காட்சி முனை'], facet: 'NATURE' },
  { terms: ['tea', 'estate', 'தேயிலை', 'தோட்டம்'], facet: 'NATURE' },
  { terms: ['abandoned', 'ruin', 'ruins', 'பாழடைந்த'], facet: 'DARK_HISTORY' },
  { terms: ['dark history', 'tragedy', 'இருண்ட வரலாறு'], facet: 'DARK_HISTORY' },
  { terms: ['factory', 'mill', 'industrial', 'தொழிற்சாலை'], facet: 'INDUSTRIAL' },
  { terms: ['city', 'town', 'urban', 'நகரம்'], facet: 'URBAN' },
  { terms: ['hidden', 'obscure', 'quiet', 'uncrowded', 'மறைவான'], signal: 'OBSCURITY' },
  { terms: ['story', 'legend', 'lore', 'கதை', 'புராணம்'], signal: 'NARRATIVE' },
  { terms: ['rising', 'newly popular', 'புகழ்பெறும்'], signal: 'RISING' },
] as const;

export type FacetSuggestion = {
  facet: Facet;
  label: Localized;
  terms: string[];
};

export const FACET_SUGGESTIONS: readonly FacetSuggestion[] = [
  { facet: 'WATER', label: { en: 'Waterfalls', ta: 'அருவிகள்' }, terms: ['water', 'waterfall', 'falls', 'அருவி'] },
  { facet: 'SACRED', label: { en: 'Temples', ta: 'கோயில்கள்' }, terms: ['temple', 'sacred', 'கோயில்'] },
  { facet: 'HERITAGE', label: { en: 'Heritage', ta: 'பாரம்பரியம்' }, terms: ['heritage', 'fort', 'கோட்டை'] },
  { facet: 'NATURE', label: { en: 'Nature', ta: 'இயற்கை' }, terms: ['nature', 'forest', 'காடு'] },
  { facet: 'DARK_HISTORY', label: { en: 'Dark history', ta: 'இருண்ட வரலாறு' }, terms: ['dark', 'abandoned'] },
  { facet: 'INDUSTRIAL', label: { en: 'Industrial', ta: 'தொழில்துறை' }, terms: ['industrial', 'factory'] },
  { facet: 'URBAN', label: { en: 'Urban', ta: 'நகர்ப்புறம்' }, terms: ['urban', 'city'] },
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
  'அருகில்',
  'அருகே',
  'இல்',
  'உள்ள',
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
