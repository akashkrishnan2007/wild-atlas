import type {
  MediaEngagement,
  MediaGeoPrecision,
  MediaLocationSource,
  MediaPlatform,
  MediaPlatformCounts,
  MediaSpotOwnership,
  MediaSpotStatus,
  MediaType,
} from '@/db/schema/media';

export type { MediaPlatform, MediaType, MediaEngagement, MediaPlatformCounts };

export interface LatLon {
  lat: number;
  lon: number;
}

export interface DiscoveredMedia {
  platform: MediaPlatform;
  platformId: string;
  mediaType: MediaType;
  url: string;
  thumbnailUrl?: string | null;
  caption?: string | null;
  authorHandle?: string | null;
  authorUrl?: string | null;
  locationLabel?: string | null;
  locationPlatformId?: string | null;
  locationSource: MediaLocationSource;
  lat?: number | null;
  lon?: number | null;
  geoPrecision: MediaGeoPrecision;
  engagement: MediaEngagement;
  postedAt?: Date | string | null;
  raw?: Record<string, unknown>;
  discoveryQuery?: string;
  discoveryRadiusM?: number;
}

export interface MediaAssetDTO {
  id: string;
  platform: MediaPlatform;
  platformId: string;
  mediaType: MediaType;
  url: string;
  thumbnailUrl: string | null;
  caption: string | null;
  title: string | null;
  authorHandle: string | null;
  locationLabel: string | null;
  locationSource: MediaLocationSource;
  lat: number | null;
  lon: number | null;
  geoPrecision: MediaGeoPrecision;
  engagement: MediaEngagement;
  postedAt: string | null;
  distanceM: number | null;
}

export interface MediaSpotPlaceDTO {
  slug: string;
  nameEn: string;
  nameTa: string;
  accessStatus: string;
}

export interface MediaSpotDTO {
  id: string;
  slug: string;
  name: string;
  nameTa: string | null;
  lat: number;
  lon: number;
  distanceM: number;
  radiusM: number;
  status: MediaSpotStatus;
  ownership: MediaSpotOwnership;
  accessHint: string | null;
  mediaCount: number;
  platformCounts: MediaPlatformCounts;
  coverImageUrl: string | null;
  coverSourceUrl: string | null;
  score: number;
  lastSeenAt: string;
  place: MediaSpotPlaceDTO | null;
  media: MediaAssetDTO[];
}

export interface DiscoveryProviderStatus {
  configured: boolean;
  mode: string;
  items: number;
  errors: string[];
}

export interface MediaDiscoveryStats {
  spots: number;
  media: number;
  mediaNew: number;
  byPlatform: Record<string, number>;
  cached: boolean;
  runId: string | null;
}

export interface MediaDiscoveryResponse {
  center: LatLon;
  radiusM: number;
  query: string | null;
  inRegion: boolean;
  spots: MediaSpotDTO[];
  media: MediaAssetDTO[];
  stats: MediaDiscoveryStats;
  providers: Record<'instagram' | 'facebook' | 'youtube', DiscoveryProviderStatus>;
  generatedAt: string;
  nextRefreshAt: string | null;
  message?: string;
}

export interface AdapterResult {
  items: DiscoveredMedia[];
  mode: string;
  configured: boolean;
  errors: string[];
}

export interface AdapterContext {
  center: LatLon;
  radiusM: number;
  /** Tourism-intent queries for content search (waterfalls, famous for, ...). */
  terms: string[];
  /** Plain place names for Graph place/location lookups. */
  placeTerms: string[];
  knownLabels: string[];
  limit: number;
  maxScrapes: number;
}
