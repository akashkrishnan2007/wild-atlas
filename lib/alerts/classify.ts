import type { AlertCategory, AlertSeverity, AlertSourceKind } from './types';

export type AlertClassification = {
  category: AlertCategory;
  severity: AlertSeverity;
  matched: string[];
};

const CATEGORY_PATTERNS: Array<{ category: AlertCategory; patterns: string[] }> = [
  {
    category: 'LANDSLIDE',
    patterns: [
      'landslide',
      'landslides',
      'mudslide',
      'mud slip',
      'rockfall',
      'rock fall',
      'slope failure',
      'நிலச்சரிவு',
      'மண்சரிவு',
      'பாறை சரிவு',
    ],
  },
  {
    category: 'FLOOD',
    patterns: [
      'flood',
      'floods',
      'flooding',
      'flash flood',
      'inundat',
      'waterlogging',
      'water logging',
      'river overflow',
      'வெள்ளம்',
      'வெள்ளப்பெருக்கு',
      'தண்ணீர் தேங்கி',
    ],
  },
  {
    category: 'ROAD_CLOSURE',
    patterns: [
      'road closed',
      'road blocked',
      'ghat road closed',
      'highway closed',
      'bridge collapsed',
      'bridge damaged',
      'traffic diversion',
      'diversion',
      'tree fall',
      'tree fell',
      'uprooted tree',
      'சாலை மூடப்பட்ட',
      'சாலை மூடல்',
      'பாலம் இடிந்த',
      'போக்குவரத்து மாற்றம்',
      'மரம் விழுந்து',
    ],
  },
  {
    category: 'FIRE',
    patterns: [
      'forest fire',
      'wildfire',
      'fire broke out',
      'fire accident',
      'காட்டுத்தீ',
      'தீ விபத்து',
      'தீ பரவல்',
    ],
  },
  {
    category: 'WILDLIFE',
    patterns: [
      'elephant',
      'elephants',
      'tiger',
      'tigress',
      'leopard',
      'bear',
      'wild elephant',
      'wildlife',
      'யானை',
      'புலி',
      'சிறுத்தை',
      'கரடி',
      'வனவிலங்கு',
    ],
  },
  {
    category: 'PROTEST',
    patterns: [
      'protest',
      'strike',
      'bandh',
      'road roko',
      'demonstration',
      'போராட்டம்',
      'வேலைநிறுத்தம்',
      'பந்த்',
      'சாலை மறியல்',
    ],
  },
  {
    category: 'SEVERE_WEATHER',
    patterns: [
      'heavy rain',
      'very heavy rain',
      'extreme heavy rain',
      'red alert',
      'orange alert',
      'cyclone',
      'cloudburst',
      'thunderstorm',
      'heatwave',
      'heat wave',
      'gale',
      'கனமழை',
      'மிக கனமழை',
      'புயல்',
      'இடியுடன் கூடிய மழை',
      'வானிலை எச்சரிக்கை',
      'வெப்ப அலை',
    ],
  },
];

const IMMEDIATE_PATTERNS = [
  'landslide',
  'mudslide',
  'rockfall',
  'flash flood',
  'flood',
  'washed away',
  'bridge collapsed',
  'road closed',
  'road blocked',
  'evacuat',
  'stranded',
  'death',
  'dead',
  'died',
  'casualt',
  'red alert',
  'cyclone',
  'cloudburst',
  'forest fire',
  'wildfire',
  'elephant attack',
  'tiger attack',
  'நிலச்சரிவு',
  'மண்சரிவு',
  'வெள்ளம்',
  'வெள்ளப்பெருக்கு',
  'பாலம் இடிந்த',
  'சாலை மூடப்பட்ட',
  'உயிரிழப்பு',
  'இறந்த',
  'மீட்பு',
  'வெளியேற்றம்',
  'சிக்கிய',
  'புயல்',
  'காட்டுத்தீ',
  'யானை தாக்குதல்',
  'புலி தாக்குதல்',
];

const ADVISORY_PATTERNS = [
  'heavy rain',
  'very heavy rain',
  'thunderstorm',
  'strong wind',
  'gust',
  'heatwave',
  'fog',
  'visibility',
  'wild elephant',
  'elephant movement',
  'leopard sighting',
  'protest',
  'strike',
  'bandh',
  'traffic diversion',
  'tree fall',
  'கனமழை',
  'மிக கனமழை',
  'இடியுடன் கூடிய மழை',
  'பலத்த காற்று',
  'பனிமூட்டம்',
  'யானை நடமாட்டம்',
  'சிறுத்தை',
  'போராட்டம்',
  'வேலைநிறுத்தம்',
  'போக்குவரத்து மாற்றம்',
  'மரம் விழுந்து',
];

const containsAny = (text: string, patterns: string[]): string[] =>
  patterns.filter((pattern) => text.includes(pattern));

export const classifyAlertText = (
  rawText: string,
  sourceKind: AlertSourceKind,
): AlertClassification => {
  const text = rawText.toLowerCase().replace(/\s+/g, ' ');
  const matched: string[] = [];

  let category: AlertCategory = 'OTHER';
  for (const entry of CATEGORY_PATTERNS) {
    const hits = containsAny(text, entry.patterns);
    if (hits.length > 0) {
      category = entry.category;
      matched.push(...hits);
      break;
    }
  }

  const immediate = containsAny(text, IMMEDIATE_PATTERNS);
  const advisory = containsAny(text, ADVISORY_PATTERNS);
  matched.push(...immediate, ...advisory);

  let severity: AlertSeverity = 'AMBER';
  if (sourceKind === 'SOCIAL') {
    severity = 'AMBER';
  } else if (sourceKind === 'OFFICIAL') {
    severity = immediate.length > 0 || category === 'LANDSLIDE' || category === 'FLOOD'
      ? 'RED'
      : 'AMBER';
  } else if (sourceKind === 'WEATHER') {
    severity = immediate.length > 0 ? 'RED' : 'AMBER';
  } else if (immediate.length > 0) {
    severity = 'RED';
  } else if (advisory.length === 0 && category === 'OTHER') {
    severity = 'GREEN';
  }

  // A road-closure report without a danger phrase is an advisory, not a RED.
  if (
    category === 'ROAD_CLOSURE' &&
    immediate.length === 0 &&
    severity === 'RED'
  ) {
    severity = 'AMBER';
  }

  return {
    category,
    severity,
    matched: Array.from(new Set(matched)).slice(0, 8),
  };
};

export const impactRadiusM = (category: AlertCategory): number => {
  switch (category) {
    case 'LANDSLIDE':
      return 15_000;
    case 'FLOOD':
      return 20_000;
    case 'ROAD_CLOSURE':
      return 12_000;
    case 'SEVERE_WEATHER':
      return 30_000;
    case 'WILDLIFE':
      return 8_000;
    case 'PROTEST':
      return 6_000;
    case 'FIRE':
      return 12_000;
    default:
      return 10_000;
  }
};

export const expiryHours = (severity: AlertSeverity, category: AlertCategory): number => {
  if (severity === 'RED') return 12;
  if (category === 'SEVERE_WEATHER') return 36;
  if (severity === 'AMBER') return 24;
  return 72;
};
