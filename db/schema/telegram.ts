import {
  bigint, boolean, check, index, integer, jsonb, numeric, pgTable, primaryKey,
  text, timestamp, uniqueIndex, uuid,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { place } from './place';
import { device } from './identity';

export const telegramConn = pgTable('telegram_conn', {
  id: uuid('id').primaryKey().defaultRandom(),
  deviceId: uuid('device_id').notNull().references(() => device.id, { onDelete: 'cascade' }),
  /** Never returned by any API. */
  chatId: text('chat_id').notNull(),
  isActive: boolean('is_active').notNull().default(false),
  linkedAt: timestamp('linked_at', { withTimezone: true }),
  disconnectedAt: timestamp('disconnected_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex('telegram_conn_chat_uq').on(t.chatId),
  uniqueIndex('telegram_conn_device_active_uq').on(t.deviceId).where(sql`${t.isActive}`),
  index('telegram_conn_device_idx').on(t.deviceId),
]);

export const linkToken = pgTable('link_token', {
  id: uuid('id').primaryKey().defaultRandom(),
  deviceId: uuid('device_id').notNull().references(() => device.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull(),
  code: text('code').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  attempts: integer('attempts').notNull().default(0),
  usedAt: timestamp('used_at', { withTimezone: true }),
  invalidatedAt: timestamp('invalidated_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex('link_token_hash_uq').on(t.tokenHash),
  index('link_token_device_idx').on(t.deviceId, t.expiresAt),
  index('link_token_expiry_idx').on(t.expiresAt),
]);

export const telegramUpdate = pgTable('telegram_update', {
  updateId: bigint('update_id', { mode: 'bigint' }).primaryKey(),
  receivedAt: timestamp('received_at', { withTimezone: true }).notNull().defaultNow(),
  processedAt: timestamp('processed_at', { withTimezone: true }),
  attempts: integer('attempts').notNull().default(0),
  lastError: text('last_error'),
  kind: text('kind'),
}, (t) => [
  index('telegram_update_processed_idx').on(t.processedAt, t.receivedAt),
]);

export const routeCache = pgTable('route_cache', {
  geohash7: text('geohash7').notNull(),
  placeId: uuid('place_id').notNull().references(() => place.id, { onDelete: 'cascade' }),
  roadKm: numeric('road_km', { precision: 6, scale: 1 }).notNull(),
  driveMinutes: integer('drive_minutes').notNull(),
  engine: text('engine').notNull(),
  computedAt: timestamp('computed_at', { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
}, (t) => [
  primaryKey({ columns: [t.geohash7, t.placeId] }),
  index('route_cache_expiry_idx').on(t.expiresAt),
]);

export const locationSession = pgTable('location_session', {
  id: uuid('id').primaryKey().defaultRandom(),
  deviceId: uuid('device_id').notNull().references(() => device.id, { onDelete: 'cascade' }),
  source: text('source').notNull().default('TELEGRAM_LIVE'),
  startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
  lastLocationAt: timestamp('last_location_at', { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  status: text('status').$type<'ACTIVE' | 'EXPIRED'>().notNull().default('ACTIVE'),
  /** Deliberately no latitude or longitude column. */
}, (t) => [
  index('location_session_device_idx').on(t.deviceId, t.status),
  index('location_session_expiry_idx').on(t.status, t.lastLocationAt),
  check('location_session_status_ck', sql`${t.status} IN ('ACTIVE','EXPIRED')`),
]);

export const notification = pgTable('notification', {
  id: uuid('id').primaryKey().defaultRandom(),
  deviceId: uuid('device_id').notNull().references(() => device.id, { onDelete: 'cascade' }),
  placeId: uuid('place_id').references(() => place.id, { onDelete: 'set null' }),
  kind: text('kind').notNull().default('DIGEST'),
  batchId: uuid('batch_id'),
  distanceBand: text('distance_band'),
  /** Internal explanation. Never returned by an API. */
  scoreTerms: jsonb('score_terms').$type<Record<string, number>>(),
  status: text('status').$type<'PENDING' | 'SENT' | 'FAILED' | 'SUPPRESSED'>().notNull().default('PENDING'),
  error: text('error'),
  sentAt: timestamp('sent_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index('notification_device_sent_idx').on(t.deviceId, t.sentAt),
  index('notification_batch_idx').on(t.batchId),
  index('notification_place_idx').on(t.placeId, t.sentAt),
  index('notification_status_idx').on(t.status, t.createdAt),
  check('notification_status_ck', sql`${t.status} IN ('PENDING','SENT','FAILED','SUPPRESSED')`),
]);
