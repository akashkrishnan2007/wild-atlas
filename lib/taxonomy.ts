export const FACETS = [
  'NATURE', 'WATER', 'SACRED', 'HERITAGE',
  'INDUSTRIAL', 'URBAN', 'DARK_HISTORY',
] as const;

export type Facet = (typeof FACETS)[number];

export const SIGNALS = ['OBSCURITY', 'NARRATIVE', 'RISING'] as const;
export type Signal = (typeof SIGNALS)[number];

export const ACCESS_STATUS = [
  'OPEN', 'SEASONAL', 'PERMIT', 'RESTRICTED', 'CLOSED',
] as const;
export type AccessStatus = (typeof ACCESS_STATUS)[number];

export const SAFETY_CLASS = ['LOW', 'MODERATE', 'HAZARDOUS', 'PROHIBITED'] as const;
export type SafetyClass = (typeof SAFETY_CLASS)[number];

export const CULTURAL_STATUS = ['SECULAR', 'RELIGIOUS_ACTIVE', 'SACRED', 'SENSITIVE'] as const;
export type CulturalStatus = (typeof CULTURAL_STATUS)[number];

export const CONFIDENCE = ['SOURCED', 'PARTIAL', 'UNVERIFIED'] as const;
export type Confidence = (typeof CONFIDENCE)[number];

export const LAST_MILE_SURFACE = ['PAVED', 'GRAVEL', 'JEEP', 'WALK', 'BOAT'] as const;
export type LastMileSurface = (typeof LAST_MILE_SURFACE)[number];

export const SOURCE_GRADE = ['A', 'B', 'C', 'D'] as const;
export type SourceGrade = (typeof SOURCE_GRADE)[number];

export const TOWN_SERVICE = [
  'FUEL', 'FUEL_24H', 'HOSPITAL', 'PHARMACY', 'ATM', 'BUS', 'EV', 'MECHANIC',
] as const;
export type TownService = (typeof TOWN_SERVICE)[number];

export const ROAD_IN = ['PAVED', 'GHAT', 'GRAVEL'] as const;
export type RoadIn = (typeof ROAD_IN)[number];

export const SEASONAL_RISK = ['NONE', 'MONSOON', 'LANDSLIDE'] as const;
export type SeasonalRisk = (typeof SEASONAL_RISK)[number];

export const LANGUAGES = ['en', 'ta'] as const;
export type Language = (typeof LANGUAGES)[number];

export const FACET_META: Record<Facet, { en: string; ta: string; token: string }> = {
  NATURE:       { en: 'Nature',       ta: 'இயற்கை',       token: '--facet-nature' },
  WATER:        { en: 'Water',        ta: 'நீர்நிலை',      token: '--facet-water' },
  SACRED:       { en: 'Sacred',       ta: 'தெய்வீகம்',     token: '--facet-sacred' },
  HERITAGE:     { en: 'Heritage',     ta: 'பாரம்பரியம்',   token: '--facet-heritage' },
  INDUSTRIAL:   { en: 'Industrial',   ta: 'தொழில்துறை',    token: '--facet-industrial' },
  URBAN:        { en: 'Urban',        ta: 'நகர்ப்புறம்',   token: '--facet-urban' },
  DARK_HISTORY: { en: 'Dark History', ta: 'இருண்ட வரலாறு', token: '--facet-dark' },
};

export const ACCESS_META: Record<AccessStatus, { en: string; ta: string; token: string }> = {
  OPEN:       { en: 'Open',        ta: 'திறந்துள்ளது',    token: '--status-open' },
  SEASONAL:   { en: 'Seasonal',    ta: 'பருவகாலம்',       token: '--status-seasonal' },
  PERMIT:     { en: 'Permit',      ta: 'அனுமதி தேவை',     token: '--status-permit' },
  RESTRICTED: { en: 'Restricted',  ta: 'கட்டுப்படுத்தப்பட்டது', token: '--status-restricted' },
  CLOSED:     { en: 'Closed',      ta: 'மூடப்பட்டுள்ளது', token: '--status-closed' },
};

export type AccessBadgeState = AccessStatus | 'UNKNOWN';

export const BANNED_UI_STRINGS = [
  'Mystery', 'Hidden Gems', 'Trending', 'Adventure',
] as const;

export const SERVICE_META: Record<TownService, { en: string; ta: string }> = {
  FUEL: { en: 'Fuel', ta: 'எரிபொருள்' },
  FUEL_24H: { en: '24h fuel', ta: '24 மணி நேர எரிபொருள்' },
  HOSPITAL: { en: 'Hospital', ta: 'மருத்துவமனை' },
  PHARMACY: { en: 'Pharmacy', ta: 'மருந்தகம்' },
  ATM: { en: 'ATM', ta: 'ஏ.டி.எம்' },
  BUS: { en: 'Bus', ta: 'பேருந்து' },
  EV: { en: 'EV charging', ta: 'மின் வாகன சார்ஜிங்' },
  MECHANIC: { en: 'Mechanic', ta: 'மெக்கானிக்' },
};

export const ROAD_IN_META: Record<RoadIn, { en: string; ta: string }> = {
  PAVED: { en: 'Paved road', ta: 'தார் சாலை' },
  GHAT: { en: 'Ghat road', ta: 'மலைச் சாலை' },
  GRAVEL: { en: 'Gravel road', ta: 'சரளைச் சாலை' },
};

export const SEASONAL_RISK_META: Record<SeasonalRisk, { en: string; ta: string }> = {
  NONE: { en: 'No seasonal risk noted', ta: 'பருவகால அபாயம் இல்லை' },
  MONSOON: { en: 'Monsoon disruption', ta: 'பருவமழை இடையூறு' },
  LANDSLIDE: { en: 'Landslide risk', ta: 'நிலச்சரிவு அபாயம்' },
};

export const LAST_MILE_META: Record<LastMileSurface, { en: string; ta: string }> = {
  PAVED: { en: 'Paved', ta: 'தார் சாலை' },
  GRAVEL: { en: 'Gravel', ta: 'சரளை' },
  JEEP: { en: 'Jeep track', ta: 'ஜீப் பாதை' },
  WALK: { en: 'Walk', ta: 'நடைபாதை' },
  BOAT: { en: 'Boat', ta: 'படகு' },
};

export type Corridor = {
  slug: string;
  label: { en: string; ta: string };
  originTown: string;
  bbox: [number, number, number, number];
};

export const CORRIDORS: readonly Corridor[] = [
  {
    slug: 'coimbatore-valparai',
    label: { en: 'Coimbatore → Valparai', ta: 'கோயம்புத்தூர் → வால்பாறை' },
    originTown: 'coimbatore',
    bbox: [76.6, 10.2, 77.3, 10.75],
  },
  {
    slug: 'coimbatore-anaikatti',
    label: { en: 'Coimbatore → Anaikatti', ta: 'கோயம்புத்தூர் → ஆனைக்கட்டி' },
    originTown: 'coimbatore',
    bbox: [76.55, 10.8, 77.1, 11.25],
  },
  {
    slug: 'coimbatore-topslip',
    label: { en: 'Coimbatore → Topslip', ta: 'கோயம்புத்தூர் → டாப்ஸ்லிப்' },
    originTown: 'coimbatore',
    bbox: [76.55, 10.2, 77.15, 10.75],
  },
] as const;

export const CORRIDOR_BY_SLUG: Record<string, Corridor> = Object.fromEntries(
  CORRIDORS.map((corridor) => [corridor.slug, corridor]),
);

export const isCorridorSlug = (slug: string): boolean => slug in CORRIDOR_BY_SLUG;

export const FACET_KEYS = FACETS;
export const ACCESS_STATUS_KEYS = ACCESS_STATUS;
export const SURFACE_KEYS = LAST_MILE_SURFACE;