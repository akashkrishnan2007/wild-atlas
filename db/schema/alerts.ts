import {
  boolean, check, doublePrecision, index, integer, jsonb, pgTable,
  text, timestamp, uniqueIndex, uuid,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import type {
  AlertCategory,
  AlertScope,
  AlertSeverity,
  AlertSourceKind,
  AlertVideoLanguage,
} from '@/lib/alerts/types';
import { device } from './identity';

/**
 * Registry of every feed the alert worker knows about. Ingestion is code-driven
 * but this table gives operators a health surface and a kill switch per source.
 */
export const alertSource = pgTable('alert_source', {
  id: uuid('id').primaryKey().defaultRandom(),
  key: text('key').notNull().unique(),
  kind: text('kind').$type<AlertSourceKind>().notNull(),
  name: text('name').notNull(),
  url: text('url'),
  language: text('language').notNull().default('en'),
  enabled: boolean('enabled').notNull().default(true),
  lastCheckedAt: timestamp('last_checked_at', { withTimezone: true }),
  lastStatus: text('last_status'),
  lastError: text('last_error'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index('alert_source_kind_idx').on(t.kind),
  check('alert_source_kind_ck', sql`${t.kind} IN ('OFFICIAL','WEATHER','NEWS','SOCIAL')`),
]);

/**
 * A single travel-safety event. `externalKey` is the idempotency key produced by
 * the ingester (feed URL, weather point + date + hazard, or a title hash).
 * Coordinates are stored as plain doubles: no PostGIS dependency for this feed.
 */
export const safetyAlert = pgTable('safety_alert', {
  id: uuid('id').primaryKey().defaultRandom(),
  externalKey: text('external_key').notNull().unique(),
  sourceKey: text('source_key').notNull(),
  sourceKind: text('source_kind').$type<AlertSourceKind>().notNull(),
  sourceName: text('source_name').notNull(),
  sourceUrl: text('source_url'),
  headlineEn: text('headline_en').notNull(),
  headlineTa: text('headline_ta').notNull().default(''),
  bodyEn: text('body_en').notNull().default(''),
  bodyTa: text('body_ta').notNull().default(''),
  severity: text('severity').$type<AlertSeverity>().notNull(),
  category: text('category').$type<AlertCategory>().notNull(),
  scope: text('scope').$type<AlertScope>().notNull().default('POINT'),
  lat: doublePrecision('lat').notNull(),
  lon: doublePrecision('lon').notNull(),
  areaLabel: text('area_label'),
  geohash5: text('geohash5').notNull(),
  radiusM: integer('radius_m').notNull().default(15_000),
  startsAt: timestamp('starts_at', { withTimezone: true }).notNull().defaultNow(),
  endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
  verified: boolean('verified').notNull().default(false),
  raw: jsonb('raw').$type<Record<string, unknown>>(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index('safety_alert_active_idx').on(t.endsAt, t.severity),
  index('safety_alert_geohash_idx').on(t.geohash5),
  index('safety_alert_source_idx').on(t.sourceKey),
  index('safety_alert_point_idx').on(t.lat, t.lon),
  check('safety_alert_severity_ck', sql`${t.severity} IN ('RED','AMBER','GREEN')`),
  check(
    'safety_alert_category_ck',
    sql`${t.category} IN ('LANDSLIDE','FLOOD','ROAD_CLOSURE','SEVERE_WEATHER','WILDLIFE','PROTEST','FIRE','OTHER')`,
  ),
  check('safety_alert_scope_ck', sql`${t.scope} IN ('POINT','AREA')`),
  check(
    'safety_alert_source_kind_ck',
    sql`${t.sourceKind} IN ('OFFICIAL','WEATHER','NEWS','SOCIAL')`,
  ),
  check('safety_alert_lat_ck', sql`${t.lat} BETWEEN -90 AND 90`),
  check('safety_alert_lon_ck', sql`${t.lon} BETWEEN -180 AND 180`),
  check('safety_alert_radius_ck', sql`${t.radiusM} BETWEEN 500 AND 100000`),
]);

/** One cached video per alert and language. SEARCH rows are honest fallbacks. */
export const alertVideo = pgTable('alert_video', {
  id: uuid('id').primaryKey().defaultRandom(),
  alertId: uuid('alert_id').notNull().references(() => safetyAlert.id, { onDelete: 'cascade' }),
  language: text('language').$type<AlertVideoLanguage>().notNull(),
  platform: text('platform').notNull().default('YOUTUBE'),
  kind: text('kind').$type<'VIDEO' | 'SEARCH'>().notNull().default('VIDEO'),
  url: text('url').notNull(),
  title: text('title').notNull().default(''),
  channelTitle: text('channel_title'),
  thumbnailUrl: text('thumbnail_url'),
  fetchedAt: timestamp('fetched_at', { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
}, (t) => [
  uniqueIndex('alert_video_alert_language_uq').on(t.alertId, t.language),
  index('alert_video_expiry_idx').on(t.expiresAt),
  check('alert_video_language_ck', sql`${t.language} IN ('en','ta','hi')`),
  check('alert_video_kind_ck', sql`${t.kind} IN ('VIDEO','SEARCH')`),
]);

/**
 * Delivery ledger. The unique key is what stops a live-location update loop from
 * sending the same RED alert on every ping.
 */
export const alertDelivery = pgTable('alert_delivery', {
  id: uuid('id').primaryKey().defaultRandom(),
  alertId: uuid('alert_id').notNull().references(() => safetyAlert.id, { onDelete: 'cascade' }),
  deviceId: uuid('device_id').notNull().references(() => device.id, { onDelete: 'cascade' }),
  channel: text('channel').$type<'TELEGRAM' | 'APP'>().notNull().default('TELEGRAM'),
  status: text('status').$type<'SENT' | 'FAILED' | 'SKIPPED'>().notNull().default('SENT'),
  error: text('error'),
  sentAt: timestamp('sent_at', { withTimezone: true }).notNull().defaultNow(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex('alert_delivery_unique_uq').on(t.alertId, t.deviceId, t.channel),
  index('alert_delivery_device_idx').on(t.deviceId, t.sentAt),
  check('alert_delivery_channel_ck', sql`${t.channel} IN ('TELEGRAM','APP')`),
  check('alert_delivery_status_ck', sql`${t.status} IN ('SENT','FAILED','SKIPPED')`),
]);
