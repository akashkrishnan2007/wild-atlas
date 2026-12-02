import {
  check, index, integer, pgTable, text, timestamp, uniqueIndex, uuid,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { device } from './identity';
import { place } from './place';

export const trip = pgTable('trip', {
  id: uuid('id').primaryKey().defaultRandom(),
  deviceId: uuid('device_id').notNull().references(() => device.id, { onDelete: 'cascade' }),
  corridor: text('corridor').notNull(),
  startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
  endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
  status: text('status').$type<'PLANNED' | 'CANCELLED' | 'COMPLETED'>().notNull().default('PLANNED'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex('trip_device_corridor_planned_uq')
    .on(t.deviceId, t.corridor)
    .where(sql`${t.status} = 'PLANNED'`),
  index('trip_device_idx').on(t.deviceId, t.createdAt),
  check('trip_status_ck', sql`${t.status} IN ('PLANNED','CANCELLED','COMPLETED')`),
  check('trip_dates_ck', sql`${t.endsAt} > ${t.startsAt}`),
]);

export const tripStop = pgTable('trip_stop', {
  id: uuid('id').primaryKey().defaultRandom(),
  tripId: uuid('trip_id').notNull().references(() => trip.id, { onDelete: 'cascade' }),
  placeId: uuid('place_id').notNull().references(() => place.id, { onDelete: 'cascade' }),
  stopOrder: integer('stop_order').notNull(),
  driveMinutes: integer('drive_minutes'),
  notifiedAt: timestamp('notified_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex('trip_stop_trip_place_uq').on(t.tripId, t.placeId),
  index('trip_stop_trip_order_idx').on(t.tripId, t.stopOrder),
]);
