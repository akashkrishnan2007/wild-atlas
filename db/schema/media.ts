import {
  check, index, integer, jsonb, numeric, pgTable, text, timestamp,
  uniqueIndex, uuid, varchar,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { geographyPoint } from './geo';
import { place } from './place';
import { candidate } from './signals';

export const MEDIA_PLATFORMS = ['INSTAGRAM', 'FACEBOOK', 'YOUTUBE', 'TIKTOK'] as const;
export type MediaPlatform = (typeof MEDIA_PLATFORMS)[number];

export const MEDIA_TYPES = ['PHOTO', 'VIDEO', 'REEL', 'CAROUSEL', 'TEXT'] as const;
export type MediaType = (typeof MEDIA_TYPES)[number];

export const MEDIA_LOCATION_SOURCES = [
  'PLATFORM_TAG',
  'CAPTION_MENTION',
  'HASHTAG',
  'SEARCH_QUERY',
  'GEO_ESTIMATE',
  'MANUAL',
] as const;
export type MediaLocationSource = (typeof MEDIA_LOCATION_SOURCES)[number];

export const MEDIA_GEO_PRECISIONS = ['EXACT', 'APPROX', 'UNKNOWN'] as const;
export type MediaGeoPrecision = (typeof MEDIA_GEO_PRECISIONS)[number];

export const MEDIA_SPOT_STATUSES = ['SOCIAL_ONLY', 'PLACE_LINKED', 'CANDIDATE_LINKED'] as const;
export type MediaSpotStatus = (typeof MEDIA_SPOT_STATUSES)[number];

export const MEDIA_SPOT_OWNERSHIPS = ['GOVERNMENT', 'PRIVATE', 'COMMUNITY', 'UNKNOWN'] as const;
export type MediaSpotOwnership = (typeof MEDIA_SPOT_OWNERSHIPS)[number];

export type MediaEngagement = {
  views?: number;
  likes?: number;
  comments?: number;
  shares?: number;
  plays?: number;
};

export type MediaPlatformCounts = Partial<Record<MediaPlatform, number>>;

/**
 * One social photo/reel/video discovered from a platform. `platformId` is the
 * stable shortcode (Instagram), post id (Facebook) or video id (YouTube).
 */
export const mediaAsset = pgTable('media_asset', {
  id: uuid('id').primaryKey().defaultRandom(),
  platform: varchar('platform', { length: 16 }).$type<MediaPlatform>().notNull(),
  platformId: varchar('platform_id', { length: 512 }).notNull(),
  mediaType: varchar('media_type', { length: 16 }).$type<MediaType>().notNull().default('PHOTO'),
  url: text('url').notNull(),
  thumbnailUrl: text('thumbnail_url'),
  caption: text('caption'),
  authorHandle: text('author_handle'),
  authorUrl: text('author_url'),

  /** Platform-provided place tag, when the platform exposes one. */
  locationLabel: text('location_label'),
  locationPlatformId: text('location_platform_id'),
  locationSource: varchar('location_source', { length: 24 })
    .$type<MediaLocationSource>()
    .notNull()
    .default('SEARCH_QUERY'),

  /** Nullable because some public search results do not expose coordinates. */
  point: geographyPoint('point'),
  geoPrecision: varchar('geo_precision', { length: 16 })
    .$type<MediaGeoPrecision>()
    .notNull()
    .default('UNKNOWN'),

  engagement: jsonb('engagement').$type<MediaEngagement>().notNull().default(sql`'{}'::jsonb`),
  postedAt: timestamp('posted_at', { withTimezone: true }),
  fetchedAt: timestamp('fetched_at', { withTimezone: true }).notNull().defaultNow(),
  discoveryQuery: text('discovery_query'),
  discoveryRadiusM: integer('discovery_radius_m'),
  raw: jsonb('raw').$type<Record<string, unknown>>(),

  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex('media_asset_platform_external_uq').on(t.platform, t.platformId),
  index('media_asset_platform_idx').on(t.platform),
  index('media_asset_posted_idx').on(t.postedAt),
  index('media_asset_location_label_idx').on(t.locationLabel),
  index('media_asset_point_gix').using('gist', t.point),
  check(
    'media_asset_platform_ck',
    sql`${t.platform} IN ('INSTAGRAM','FACEBOOK','YOUTUBE','TIKTOK')`,
  ),
  check(
    'media_asset_type_ck',
    sql`${t.mediaType} IN ('PHOTO','VIDEO','REEL','CAROUSEL','TEXT')`,
  ),
  check(
    'media_asset_location_source_ck',
    sql`${t.locationSource} IN ('PLATFORM_TAG','CAPTION_MENTION','HASHTAG','SEARCH_QUERY','GEO_ESTIMATE','MANUAL')`,
  ),
  check(
    'media_asset_geo_precision_ck',
    sql`${t.geoPrecision} IN ('EXACT','APPROX','UNKNOWN')`,
  ),
]);

/**
 * A social location cluster ("spot"). Social-only spots are the raw hidden
 * spots discovered from Instagram/Facebook/YouTube before human verification.
 */
export const mediaSpot = pgTable('media_spot', {
  id: uuid('id').primaryKey().defaultRandom(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  nameTa: text('name_ta'),
  normalizedName: text('normalized_name').notNull(),
  nameVariants: text('name_variants').array().notNull().default(sql`'{}'::text[]`),

  point: geographyPoint('point').notNull(),
  geoPrecision: varchar('geo_precision', { length: 16 })
    .$type<MediaGeoPrecision>()
    .notNull()
    .default('APPROX'),
  radiusM: integer('radius_m').notNull().default(1500),
  nearestSettlement: text('nearest_settlement'),
  district: text('district'),

  /** Set when the social spot matches a reviewed place dossier. */
  placeId: uuid('place_id').references(() => place.id, { onDelete: 'set null' }),
  /** Set when a Scout candidate was created from this social spot. */
  candidateId: uuid('candidate_id').references(() => candidate.id, { onDelete: 'set null' }),

  status: varchar('status', { length: 24 })
    .$type<MediaSpotStatus>()
    .notNull()
    .default('SOCIAL_ONLY'),
  ownership: varchar('ownership', { length: 16 })
    .$type<MediaSpotOwnership>()
    .notNull()
    .default('UNKNOWN'),
  accessHint: text('access_hint'),

  mediaCount: integer('media_count').notNull().default(0),
  platformCounts: jsonb('platform_counts')
    .$type<MediaPlatformCounts>()
    .notNull()
    .default(sql`'{}'::jsonb`),
  coverImageUrl: text('cover_image_url'),
  coverSourceUrl: text('cover_source_url'),
  coverAttribution: text('cover_attribution'),

  score: numeric('score', { precision: 8, scale: 3 }).notNull().default('0'),
  firstSeenAt: timestamp('first_seen_at', { withTimezone: true }).notNull().defaultNow(),
  lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull().defaultNow(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index('media_spot_normalized_idx').on(t.normalizedName),
  index('media_spot_status_idx').on(t.status),
  index('media_spot_place_idx').on(t.placeId),
  index('media_spot_candidate_idx').on(t.candidateId),
  index('media_spot_score_idx').on(t.score),
  index('media_spot_point_gix').using('gist', t.point),
  check(
    'media_spot_status_ck',
    sql`${t.status} IN ('SOCIAL_ONLY','PLACE_LINKED','CANDIDATE_LINKED')`,
  ),
  check(
    'media_spot_ownership_ck',
    sql`${t.ownership} IN ('GOVERNMENT','PRIVATE','COMMUNITY','UNKNOWN')`,
  ),
  check(
    'media_spot_geo_precision_ck',
    sql`${t.geoPrecision} IN ('EXACT','APPROX','UNKNOWN')`,
  ),
]);

export const mediaSpotLink = pgTable('media_spot_link', {
  id: uuid('id').primaryKey().defaultRandom(),
  spotId: uuid('spot_id')
    .notNull()
    .references(() => mediaSpot.id, { onDelete: 'cascade' }),
  mediaId: uuid('media_id')
    .notNull()
    .references(() => mediaAsset.id, { onDelete: 'cascade' }),
  distanceM: numeric('distance_m', { precision: 8, scale: 1 }),
  matchMethod: varchar('match_method', { length: 24 })
    .$type<'PLATFORM_TAG' | 'CAPTION_MENTION' | 'RADIUS' | 'MANUAL'>()
    .notNull()
    .default('CAPTION_MENTION'),
  confidence: numeric('confidence', { precision: 4, scale: 3 }).notNull().default('0.500'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex('media_spot_link_uq').on(t.spotId, t.mediaId),
  index('media_spot_link_spot_idx').on(t.spotId),
  index('media_spot_link_media_idx').on(t.mediaId),
]);

/**
 * Audit/caching row for a location-scoped crawl. Public discovery reuses a
 * successful run for a short window so the map does not hammer social APIs.
 */
export const mediaDiscoveryRun = pgTable('media_discovery_run', {
  id: uuid('id').primaryKey().defaultRandom(),
  center: geographyPoint('center').notNull(),
  radiusM: integer('radius_m').notNull(),
  query: text('query'),
  queryHash: text('query_hash').notNull(),
  geohash: text('geohash').notNull(),
  platforms: text('platforms').array().notNull().default(sql`'{}'::text[]`),
  status: varchar('status', { length: 16 })
    .$type<'RUNNING' | 'OK' | 'FAILED'>()
    .notNull()
    .default('RUNNING'),
  providerModes: jsonb('provider_modes').$type<Record<string, string>>(),
  mediaFound: integer('media_found').notNull().default(0),
  mediaNew: integer('media_new').notNull().default(0),
  spotsFound: integer('spots_found').notNull().default(0),
  errors: text('errors').array().notNull().default(sql`'{}'::text[]`),
  startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
  finishedAt: timestamp('finished_at', { withTimezone: true }),
  durationMs: integer('duration_ms'),
}, (t) => [
  index('media_discovery_run_geohash_idx').on(t.geohash, t.startedAt),
  index('media_discovery_run_status_idx').on(t.status),
  index('media_discovery_run_started_idx').on(t.startedAt),
]);

/** Geocoding cache for social location labels. Nominatim is rate limited. */
export const geocodeCache = pgTable('geocode_cache', {
  cacheKey: text('cache_key').primaryKey(),
  label: text('label').notNull(),
  lat: numeric('lat', { precision: 9, scale: 6 }).notNull(),
  lon: numeric('lon', { precision: 9, scale: 6 }).notNull(),
  displayName: text('display_name'),
  provider: text('provider').notNull().default('nominatim'),
  confidence: numeric('confidence', { precision: 4, scale: 3 }).notNull().default('0.500'),
  raw: jsonb('raw').$type<Record<string, unknown>>(),
  fetchedAt: timestamp('fetched_at', { withTimezone: true }).notNull().defaultNow(),
});

/** OAuth credentials captured by the Meta callback. Env vars remain the fallback. */
export const integrationCredential = pgTable('integration_credential', {
  id: uuid('id').primaryKey().defaultRandom(),
  provider: varchar('provider', { length: 24 })
    .$type<'INSTAGRAM' | 'FACEBOOK' | 'YOUTUBE'>()
    .notNull(),
  accountId: text('account_id').notNull().default(''),
  accountName: text('account_name'),
  accessToken: text('access_token').notNull(),
  tokenType: text('token_type'),
  scopes: text('scopes').array().notNull().default(sql`'{}'::text[]`),
  expiresAt: timestamp('expires_at', { withTimezone: true }),
  metadata: jsonb('metadata').$type<Record<string, unknown>>(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex('integration_credential_provider_account_uq').on(t.provider, t.accountId),
  index('integration_credential_provider_idx').on(t.provider),
]);
