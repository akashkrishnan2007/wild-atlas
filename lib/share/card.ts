import type { AccessStatus, Facet, Language } from '@/lib/taxonomy';
import { ACCESS_META } from '@/lib/taxonomy';
import type { Localized } from '@/lib/types';
import {
  accessSummary,
  type AccessWindowLike,
  type LastMileLike,
} from '@/lib/places/access-reality';

export type ShareCardInput = {
  slug: string;
  name: Localized;
  summary: Localized;
  facets: Facet[];
  accessStatus: AccessStatus;
  accessWindow: AccessWindowLike;
  lastMile: LastMileLike;
  /** Example: "Coimbatore · 32 km · 55 min". */
  distanceLabel: Localized | null;
  verifiedDate: string | null;
  siteUrl: string;
};

export type ShareCardModel = {
  width: number;
  height: number;
  lang: Language;
  eyebrow: string;
  title: string;
  titleAlt: string;
  summary: string;
  accessLine: string;
  statusLine: string;
  metaLine: string;
  footerLine: string;
  hashtags: string[];
  deepLink: string;
  caption: string;
  palette: {
    paper: string;
    ink: string;
    muted: string;
    forest: string;
    accent: string;
    accentSoft: string;
  };
};

const PALETTE = {
  paper: '#f3efe6',
  ink: '#181917',
  muted: '#525650',
  forest: '#153e31',
  accent: '#b06a12',
  accentSoft: '#f0e2ca',
} as const;

const HASHTAG_BY_FACET: Partial<Record<Facet, string>> = {
  NATURE: 'WesternGhats',
  WATER: 'Waterfalls',
  SACRED: 'Temples',
  HERITAGE: 'Heritage',
  INDUSTRIAL: 'IndustrialHeritage',
  URBAN: 'CityWalks',
  DARK_HISTORY: 'DarkHistory',
};

const pascalCase = (value: string): string =>
  value
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .map((word) => (word ? `${word[0].toUpperCase()}${word.slice(1)}` : ''))
    .join('');

export const buildDeepLink = (siteUrl: string, slug: string): string =>
  `${siteUrl.replace(/\/$/, '')}/place/${encodeURIComponent(slug)}`;

export const buildShareHashtags = (input: Pick<ShareCardInput, 'name' | 'slug' | 'facets'>): string[] => {
  const tags: string[] = ['#WildAtlas'];
  const slugTag = pascalCase(input.slug);
  if (slugTag) tags.push(`#${slugTag}`);
  tags.push('#Coimbatore');
  for (const facet of input.facets) {
    const tag = HASHTAG_BY_FACET[facet];
    if (tag) tags.push(`#${tag}`);
  }
  tags.push('#TamilNadu');
  return Array.from(new Set(tags)).slice(0, 6);
};

const formatDate = (value: string | null): string | null => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

export const buildShareCaption = (
  input: ShareCardInput,
  language: Language,
  deepLink: string,
  hashtags: string[],
): string => {
  const access = accessSummary(
    { window: input.accessWindow, lastMile: input.lastMile },
    language,
  );
  const lines: string[] = [];

  if (language === 'ta') {
    lines.push(`${input.name.ta} · ${input.name.en}`);
    if (access) lines.push(access);
    if (input.distanceLabel?.ta) lines.push(input.distanceLabel.ta);
    lines.push('ஆதாரங்கள் மேசை மதிப்பாய்வு செய்யப்பட்டவை; தனிப்பட்ட கள ஆய்வு அல்ல.');
    lines.push(`முழு ஆவணம்: ${deepLink}`);
  } else {
    lines.push(`${input.name.en} · ${input.name.ta}`);
    if (access) lines.push(access);
    if (input.distanceLabel?.en) lines.push(input.distanceLabel.en);
    lines.push('Desk-reviewed sources, not an independent field audit.');
    lines.push(`Full access notes: ${deepLink}`);
  }

  if (hashtags.length > 0) lines.push(hashtags.join(' '));
  return lines.filter(Boolean).join('\n');
};

export const buildShareCardModel = (
  input: ShareCardInput,
  language: Language,
): ShareCardModel => {
  const deepLink = buildDeepLink(input.siteUrl, input.slug);
  const hashtags = buildShareHashtags(input);
  const access = accessSummary(
    { window: input.accessWindow, lastMile: input.lastMile },
    language,
  );
  const status = ACCESS_META[input.accessStatus]?.[language] ?? input.accessStatus;
  const verifiedDate = formatDate(input.verifiedDate);
  const distance = input.distanceLabel?.[language] ?? null;

  const statusLine =
    language === 'ta'
      ? `${status} · மேசை மதிப்பாய்வு${verifiedDate ? ` · ${verifiedDate}` : ''}`
      : `${status} · Desk-reviewed${verifiedDate ? ` · ${verifiedDate}` : ''}`;

  const metaLine =
    language === 'ta'
      ? [distance, 'மூலங்கள் சரிபார்க்கப்பட்டவை'].filter(Boolean).join(' · ')
      : [distance, 'Sourced dossier'].filter(Boolean).join(' · ');

  let host = 'wildatlas.app';
  try {
    host = new URL(input.siteUrl).host || host;
  } catch {
    // Keep the production host for malformed origins.
  }

  return {
    width: 1080,
    height: 1350,
    lang: language,
    eyebrow: language === 'ta' ? 'வைல்ட் அட்லஸ் // கள ஆவணம்' : 'WILD ATLAS // FIELD DOSSIER',
    title: language === 'ta' ? input.name.ta : input.name.en,
    titleAlt: language === 'ta' ? input.name.en : input.name.ta,
    summary: input.summary[language] || input.summary.en,
    accessLine: access || (language === 'ta' ? 'அணுகல் விவரங்கள் இன்னும் பதிவாகவில்லை' : 'Access details not published yet'),
    statusLine,
    metaLine,
    footerLine: `${host}/place/${input.slug}`,
    hashtags,
    deepLink,
    caption: buildShareCaption(input, language, deepLink, hashtags),
    palette: { ...PALETTE },
  };
};

/** A short label used by the UI preview and downloadable file name. */
export const shareCardFileName = (slug: string, language: Language): string =>
  `wild-atlas-${slug}-${language}.png`;

/** Tamil/English caption pair for a copy-caption control. */
export const buildBilingualCaption = (
  input: ShareCardInput,
  siteUrl: string,
): { en: string; ta: string; deepLink: string; hashtags: string[] } => {
  const deepLink = buildDeepLink(siteUrl, input.slug);
  const hashtags = buildShareHashtags(input);
  return {
    en: buildShareCaption(input, 'en', deepLink, hashtags),
    ta: buildShareCaption(input, 'ta', deepLink, hashtags),
    deepLink,
    hashtags,
  };
};
