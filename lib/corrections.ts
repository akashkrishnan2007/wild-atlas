import type { Localized } from './types';

export const CORRECTION_FIELDS = [
  'accessWindow',
  'location',
  'lastMile',
  'sources',
  'other',
] as const;

export type CorrectionField = (typeof CORRECTION_FIELDS)[number];

export const CORRECTION_SUCCESS: Localized = {
  en: 'Thank you. A reviewer checks this within 48 hours.',
  ta: 'நன்றி. 48 மணி நேரத்தில் ஒரு சரிபார்ப்பாளர் இதைப் பார்க்கிறார்.',
};

export const CORRECTION_RATE_LIMIT = { limit: 5, windowSeconds: 3600 } as const;
