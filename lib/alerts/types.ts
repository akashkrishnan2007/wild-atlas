import type { Localized, PlanTier } from '@/lib/types';

export type { PlanTier };

export const ALERT_SEVERITIES = ['RED', 'AMBER', 'GREEN'] as const;
export type AlertSeverity = (typeof ALERT_SEVERITIES)[number];

export const ALERT_CATEGORIES = [
  'LANDSLIDE',
  'FLOOD',
  'ROAD_CLOSURE',
  'SEVERE_WEATHER',
  'WILDLIFE',
  'PROTEST',
  'FIRE',
  'OTHER',
] as const;
export type AlertCategory = (typeof ALERT_CATEGORIES)[number];

export const ALERT_SOURCE_KINDS = ['OFFICIAL', 'WEATHER', 'NEWS', 'SOCIAL'] as const;
export type AlertSourceKind = (typeof ALERT_SOURCE_KINDS)[number];

export const ALERT_SCOPES = ['POINT', 'AREA'] as const;
export type AlertScope = (typeof ALERT_SCOPES)[number];

export const ALERT_VIDEO_LANGUAGES = ['en', 'ta', 'hi'] as const;
export type AlertVideoLanguage = (typeof ALERT_VIDEO_LANGUAGES)[number];

export const ALERT_VIDEO_PREFERENCES = ['auto', ...ALERT_VIDEO_LANGUAGES] as const;
export type AlertVideoPreference = (typeof ALERT_VIDEO_PREFERENCES)[number];

export type AlertVideoDto = {
  language: AlertVideoLanguage;
  platform: 'YOUTUBE';
  kind: 'VIDEO' | 'SEARCH';
  url: string;
  title: string;
  channelTitle: string | null;
  thumbnailUrl: string | null;
};

export type SafetyAlertDto = {
  id: string;
  severity: AlertSeverity;
  category: AlertCategory;
  scope: AlertScope;
  headline: Localized;
  body: Localized;
  areaLabel: string | null;
  lat: number;
  lon: number;
  distanceM: number | null;
  radiusM: number;
  sourceKind: AlertSourceKind;
  sourceName: string;
  sourceUrl: string | null;
  verified: boolean;
  startsAt: string;
  endsAt: string;
  ageMinutes: number;
  video: AlertVideoDto | null;
};

export type AlertSourceHealthDto = {
  key: string;
  kind: AlertSourceKind;
  name: string;
  url: string | null;
  enabled: boolean;
  lastCheckedAt: string | null;
  lastStatus: string | null;
  lastError: string | null;
};

export type AlertsResponse = {
  count: number;
  alerts: SafetyAlertDto[];
  meta: {
    generatedAt: string;
    locationKnown: boolean;
    radiusM: number | null;
    planTier: PlanTier;
    safetyAlertsEnabled: boolean;
    safetyVideoLanguage: AlertVideoPreference;
    region: string;
    lockedCount: number;
    sources: AlertSourceHealthDto[];
  };
};

export type AlertIngestSourceResult = {
  key: string;
  status: 'OK' | 'SKIPPED' | 'FAILED';
  inserted: number;
  scanned: number;
  error?: string;
};

export type AlertIngestResult = {
  ok: boolean;
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  inserted: number;
  updated: number;
  sources: AlertIngestSourceResult[];
};

export const SEVERITY_LABELS: Record<AlertSeverity, Localized> = {
  RED: { en: 'Immediate danger', ta: 'உடனடி ஆபத்து' },
  AMBER: { en: 'Advisory', ta: 'எச்சரிக்கை' },
  GREEN: { en: 'Watch', ta: 'கவனத்தில்' },
};

export const CATEGORY_LABELS: Record<AlertCategory, Localized> = {
  LANDSLIDE: { en: 'Landslide', ta: 'நிலச்சரிவு' },
  FLOOD: { en: 'Flood', ta: 'வெள்ளம்' },
  ROAD_CLOSURE: { en: 'Road closure', ta: 'சாலை மூடல்' },
  SEVERE_WEATHER: { en: 'Severe weather', ta: 'கடும் வானிலை' },
  WILDLIFE: { en: 'Wildlife', ta: 'வனவிலங்கு' },
  PROTEST: { en: 'Protest / strike', ta: 'போராட்டம் / வேலைநிறுத்தம்' },
  FIRE: { en: 'Fire', ta: 'தீ' },
  OTHER: { en: 'Safety notice', ta: 'பாதுகாப்பு அறிவிப்பு' },
};

export const VIDEO_LANGUAGE_LABELS: Record<AlertVideoLanguage, string> = {
  en: 'English',
  ta: 'தமிழ்',
  hi: 'हिन्दी',
};
