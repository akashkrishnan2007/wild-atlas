import { getAlertVideo, upsertAlertVideo } from '@/db/queries/alerts';
import type { Language } from '@/lib/taxonomy';
import type {
  AlertCategory,
  AlertVideoDto,
  AlertVideoLanguage,
  AlertVideoPreference,
  SafetyAlertDto,
} from './types';

const LANG_WORD: Record<AlertVideoLanguage, string> = {
  en: 'news',
  ta: 'செய்தி',
  hi: 'समाचार',
};

const CATEGORY_QUERY: Record<AlertCategory, Record<AlertVideoLanguage, string>> = {
  LANDSLIDE: {
    en: 'landslide',
    ta: 'நிலச்சரிவு',
    hi: 'भूस्खलन',
  },
  FLOOD: {
    en: 'flood',
    ta: 'வெள்ளம்',
    hi: 'बाढ़',
  },
  ROAD_CLOSURE: {
    en: 'road closed',
    ta: 'சாலை மூடல்',
    hi: 'सड़क बंद',
  },
  SEVERE_WEATHER: {
    en: 'heavy rain warning',
    ta: 'கனமழை எச்சரிக்கை',
    hi: 'भारी बारिश चेतावनी',
  },
  WILDLIFE: {
    en: 'wild elephant',
    ta: 'காட்டு யானை',
    hi: 'जंगली हाथी',
  },
  PROTEST: {
    en: 'protest',
    ta: 'போராட்டம்',
    hi: 'विरोध प्रदर्शन',
  },
  FIRE: {
    en: 'forest fire',
    ta: 'காட்டுத்தீ',
    hi: 'जंगल की आग',
  },
  OTHER: {
    en: 'travel advisory',
    ta: 'பயண எச்சரிக்கை',
    hi: 'यात्रा चेतावनी',
  },
};

export const resolveVideoLanguage = (
  preference: AlertVideoPreference,
  appLanguage: Language,
): AlertVideoLanguage => {
  if (preference === 'en' || preference === 'ta' || preference === 'hi') return preference;
  return appLanguage === 'ta' ? 'ta' : 'en';
};

const buildQuery = (alert: SafetyAlertDto, language: AlertVideoLanguage): string => {
  const area = alert.areaLabel ?? (language === 'ta' ? 'கோயம்புத்தூர்' : 'Coimbatore');
  const category = CATEGORY_QUERY[alert.category][language];
  return `${area} ${category} ${LANG_WORD[language]}`.trim();
};

const searchUrl = (query: string): string =>
  `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;

/**
 * Caches one video per alert and language. A search-results fallback is stored
 * as `kind = SEARCH`, so the UI never pretends an unrelated video is verified.
 */
export const ensureAlertVideo = async (
  alert: SafetyAlertDto,
  language: AlertVideoLanguage,
): Promise<AlertVideoDto | null> => {
  const cached = await getAlertVideo(alert.id, language).catch(() => null);
  if (cached) return cached;

  const query = buildQuery(alert, language);
  let video: AlertVideoDto | null = null;

  try {
    const { searchYouTubePublic } = await import('@/lib/social/youtube-public');
    const results = await searchYouTubePublic(query, 5);
    const first = results.find((item) => item.videoId && item.title);
    if (first) {
      video = {
        language,
        platform: 'YOUTUBE',
        kind: 'VIDEO',
        url: first.url,
        title: first.title,
        channelTitle: first.channelTitle ?? null,
        thumbnailUrl: first.thumbnailUrl ?? null,
      };
    }
  } catch {
    video = null;
  }

  if (!video) {
    video = {
      language,
      platform: 'YOUTUBE',
      kind: 'SEARCH',
      url: searchUrl(query),
      title: query,
      channelTitle: null,
      thumbnailUrl: null,
    };
  }

  const expiresAt = new Date(Date.now() + 12 * 3_600_000).toISOString();
  await upsertAlertVideo({ alertId: alert.id, video, expiresAt }).catch(() => undefined);
  return video;
};

/** Adds cached/generated videos to the highest-priority alerts only. */
export const attachAlertVideos = async (
  alerts: SafetyAlertDto[],
  language: AlertVideoLanguage,
  maxVideos = 2,
): Promise<SafetyAlertDto[]> => {
  let attached = 0;
  const out: SafetyAlertDto[] = [];
  for (const alert of alerts) {
    if (attached >= maxVideos || alert.severity === 'GREEN') {
      out.push(alert);
      continue;
    }
    const video = await ensureAlertVideo(alert, language);
    out.push({ ...alert, video });
    attached += 1;
  }
  return out;
};
