import type {
  AccessStatus,
  Confidence,
  CulturalStatus,
  Facet,
  Language,
  LastMileSurface,
  RoadIn,
  SafetyClass,
  SeasonalRisk,
  SourceGrade,
  TownService,
} from './taxonomy';

export type Localized = { en: string; ta: string };

export type GeoPoint = { lon: number; lat: number };

export type RoadDistance = {
  kind: 'ROAD';
  roadKm: number;
  driveMinutes: number;
  fromTown: string;
  computedAt: string;
};

export type CrowDistance = { kind: 'CROW'; crowM: number };

export type UnknownDistance = { kind: 'UNKNOWN' };

export type Distance = RoadDistance | CrowDistance | UnknownDistance;

export type PlaceCard = {
  slug: string;
  name: Localized;
  summary: Localized;
  facets: Facet[];
  accessStatus: AccessStatus;
  accessPoint: GeoPoint;
  accessPointLabel: Localized;
  lastVerifiedAt: string;
  thumbnailUrl: string | null;
  distance: Distance | null;
  photos?: string[];
};

export type SourceDto = {
  id: string;
  grade: SourceGrade;
  kind: string;
  title: string;
  url: string | null;
  retrievedAt: string;
  notes: string | null;
};

export type ClaimSection = 'documented' | 'lore' | 'practical' | 'access';

export type ClaimDto = {
  id: string;
  section: ClaimSection;
  statement: Localized;
  sourceId: string | null;
  isFolklore: boolean;
};

export type ImageDto = {
  url: string;
  width: number | null;
  height: number | null;
  license: string;
  attribution: string;
  sourceUrl: string | null;
};

export type BaseTownDto = {
  slug: string;
  name: Localized;
  character: Localized;
  roadKm: number;
  driveMinutes: number;
  services: TownService[];
  isGateway: boolean;
};

export type LastMileDto = {
  surface: LastMileSurface | null;
  km: number | null;
  minutes: number | null;
  note: Localized | null;
};

export type AccessWindowDto = {
  opens: string | null;
  closes: string | null;
  closedDays: string | null;
  permitRequired: boolean;
  permitNote: Localized | null;
  nightDrivingBanned: boolean;
  seasonStartMonth: number | null;
  seasonEndMonth: number | null;
};

export type Dossier = {
  slug: string;
  name: Localized;
  summary: Localized;
  story: Localized;
  body: {
    documented: Localized | null;
    lore: Localized | null;
    gettingThere: Localized | null;
    practical: Localized | null;
  };
  facets: Facet[];
  accessStatus: AccessStatus;
  accessPoint: GeoPoint;
  accessPointLabel: Localized;
  safetyClass: SafetyClass;
  culturalStatus: CulturalStatus;
  confidence: Confidence;
  lastVerifiedAt: string;
  verifiedBy: string;
  sources: SourceDto[];
  claims: ClaimDto[];
  images: ImageDto[];
  baseTowns: BaseTownDto[];
  lastMile: LastMileDto;
  accessWindow: AccessWindowDto;
  carryingCapacityNote: Localized | null;
  narrativeScore: number | null;
};

export type TownMatrixInfo = {
  computedAt: string | null;
  stale: boolean;
};

export type TownDto = {
  slug: string;
  name: Localized;
  character: Localized;
  elevationM: number | null;
  stayCount: number;
  services: TownService[];
  roadIn: RoadIn | null;
  seasonalRisk: SeasonalRisk | null;
  isGateway: boolean;
  lastVerifiedAt: string | null;
  matrix: TownMatrixInfo;
};

export type TaxonomyFacet = {
  key: Facet;
  label: string;
  labelTa: string;
  token: string;
};

export type TaxonomyAccessStatus = {
  key: AccessStatus;
  label: string;
  labelTa: string;
  token: string;
};

export type TaxonomyResponse = {
  lang: Language;
  facets: TaxonomyFacet[];
  accessStatuses: TaxonomyAccessStatus[];
  surfaces: readonly LastMileSurface[];
  services: readonly TownService[];
  corridors: Array<{ slug: string; label: Localized; places: number }>;
};

export type PlacesFilterEcho = {
  town: string | null;
  withinMinutes: number | null;
  facets: Facet[];
  bbox: [number, number, number, number] | null;
};

export type PlacesResponse = {
  count: number;
  filter: PlacesFilterEcho;
  places: PlaceCard[];
  meta: {
    generatedAt: string;
    matrixStale: boolean;
    clamped: boolean;
  };
};

export type SearchIntent = {
  raw: string;
  facets: Facet[];
  signals: string[];
  townHint: string | null;
  placeHint: string | null;
  freeText: string;
};

export type ZeroResult = {
  reason: 'NO_MATCH' | 'OUT_OF_REGION';
  message: Localized;
  nearest: PlaceCard[];
};

export type SearchResponse = {
  intent: SearchIntent;
  count: number;
  places: PlaceCard[];
  zeroResult: ZeroResult | null;
  lang: Language;
};

export type SuggestType = 'place' | 'town' | 'facet';

export type Suggestion = {
  type: SuggestType;
  slug: string | null;
  label: string;
  subLabel: string;
};

export type SuggestResponse = {
  query: string;
  suggestions: Suggestion[];
};

export type NearbyResponse = {
  inRegion: boolean;
  count: number;
  places: PlaceCard[];
  hull: GeoJSONGeometry | null;
  meta: { radiusM: number; generatedAt: string };
};

export type ReachResponse = {
  town: {
    slug: string;
    name: Localized;
    services: TownService[];
    isGateway: boolean;
  };
  withinMinutes: number;
  count: number;
  places: PlaceCard[];
  hull: GeoJSONGeometry | null;
  hullLabel: 'approximate reach';
  matrix: {
    computedAt: string | null;
    stale: boolean;
    engine: string;
  };
};

export type PreferenceDto = {
  radiusM: number;
  facets: Facet[];
  language: Language;
  quietStart: string | null;
  quietEnd: string | null;
  timezone: string;
  notificationsEnabled: boolean;
  digestMode: boolean;
  pausedUntil: string | null;
  telegram: { linked: boolean; linkedAt: string | null };
  budget: { sentToday: number; dailyLimit: number; nextEligibleAt: string | null };
  updatedAt: string;
};

export type GeoJSONFeature<T = Record<string, unknown>> = {
  type: 'Feature';
  geometry: GeoJSONGeometry;
  properties: T;
};

export type GeoJSONGeometry =
  | { type: 'Point'; coordinates: [number, number] }
  | { type: 'LineString'; coordinates: [number, number][] }
  | { type: 'Polygon'; coordinates: [number, number][][] }
  | { type: 'MultiPoint'; coordinates: [number, number][] }
  | { type: 'MultiLineString'; coordinates: [number, number][][] }
  | { type: 'MultiPolygon'; coordinates: [number, number][][][] };

export type GeoJSONFeatureCollection<T = Record<string, unknown>> = {
  type: 'FeatureCollection';
  features: GeoJSONFeature<T>[];
};

export type PlaceGeoJSONProperties = {
  slug: string;
  nameEn: string;
  nameTa: string;
  facets: Facet[];
  accessStatus: AccessStatus;
  accessPoint?: [number, number];
  lastVerifiedAt?: string;
  thumbnailUrl?: string | null;
};

export type ApiErrorBody = {
  error: {
    code: string;
    message: string;
    details?: Array<{ path: string; message: string }>;
    requestId: string;
  };
};
