import {
  boolean, check, index, integer, pgTable, text, time, timestamp, uuid,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import type { Facet, Language } from '@/lib/taxonomy';
import type { AlertVideoPreference } from '@/lib/types';
import { place } from './place';

export const device = pgTable('device', {
  id: uuid('id').primaryKey().defaultRandom(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull().defaultNow(),
  /** Coarse home cell. Never returned by an API. */
  homeGeohash5: text('home_geohash5'),
  language: text('language').$type<Language>().notNull().default('ta'),
  /** Commercial entitlement. Safety RED alerts are never gated by this. */
  planTier: text('plan_tier').$type<'FREE' | 'PRO'>().notNull().default('FREE'),
  planUpdatedAt: timestamp('plan_updated_at', { withTimezone: true }),
}, (t) => [
  index('device_last_seen_idx').on(t.lastSeenAt),
  check('device_plan_tier_ck', sql`${t.planTier} IN ('FREE','PRO')`),
]);

export const preference = pgTable('preference', {
  deviceId: uuid('device_id').primaryKey().references(() => device.id, { onDelete: 'cascade' }),
  radiusM: integer('radius_m').notNull().default(10_000),
  facets: text('facets').array().$type<Facet[]>().notNull().default(sql`'{}'::text[]`),
  language: text('language').$type<Language>().notNull().default('ta'),
  quietStart: time('quiet_start'),
  quietEnd: time('quiet_end'),
  timezone: text('timezone').notNull().default('Asia/Kolkata'),
  notificationsEnabled: boolean('notifications_enabled').notNull().default(false),
  digestMode: boolean('digest_mode').notNull().default(true),
  pausedUntil: timestamp('paused_until', { withTimezone: true }),
  lastDigestAt: timestamp('last_digest_at', { withTimezone: true }),
  lastDigestGeohash5: text('last_digest_geohash5'),
  /** High-precision cell of the last search, used only for /radius retries. */
  lastSearchGeohash5: text('last_search_geohash5'),
  lastSearchAt: timestamp('last_search_at', { withTimezone: true }),
  notifyOnArrival: boolean('notify_on_arrival').notNull().default(true),
  notifyOnSearch: boolean('notify_on_search').notNull().default(true),
  /** Safety alerts are independent of the place-notification opt-in. */
  safetyAlertsEnabled: boolean('safety_alerts_enabled').notNull().default(true),
  safetyRadiusM: integer('safety_radius_m').notNull().default(15_000),
  safetyVideoLanguage: text('safety_video_language')
    .$type<AlertVideoPreference>()
    .notNull()
    .default('auto'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  check('preference_radius_ck', sql`${t.radiusM} IN (5000,10000,15000,25000)`),
  check('preference_safety_radius_ck', sql`${t.safetyRadiusM} IN (5000,10000,15000,25000)`),
  check(
    'preference_safety_video_language_ck',
    sql`${t.safetyVideoLanguage} IN ('auto','en','ta','hi')`,
  ),
]);

export const correction = pgTable('correction', {
  id: uuid('id').primaryKey().defaultRandom(),
  placeId: uuid('place_id').references(() => place.id, { onDelete: 'set null' }),
  deviceId: uuid('device_id').references(() => device.id, { onDelete: 'set null' }),
  field: text('field').$type<'accessWindow' | 'location' | 'lastMile' | 'sources' | 'other'>().notNull(),
  message: text('message').notNull(),
  channel: text('channel').$type<'WEB' | 'TELEGRAM'>().notNull().default('WEB'),
  status: text('status').$type<'OPEN' | 'REVIEWED' | 'ACCEPTED' | 'REJECTED'>().notNull().default('OPEN'),
  reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
  reviewedBy: text('reviewed_by'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index('correction_place_idx').on(t.placeId, t.createdAt),
  index('correction_status_idx').on(t.status),
  check('correction_field_ck', sql`${t.field} IN ('accessWindow','location','lastMile','sources','other')`),
  check('correction_channel_ck', sql`${t.channel} IN ('WEB','TELEGRAM')`),
  check('correction_status_ck', sql`${t.status} IN ('OPEN','REVIEWED','ACCEPTED','REJECTED')`),
  check('correction_message_len_ck', sql`char_length(${t.message}) BETWEEN 10 AND 2000`),
]);
