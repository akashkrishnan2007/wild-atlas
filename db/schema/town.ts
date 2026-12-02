import {
  boolean, date, index, integer, numeric, pgTable, primaryKey, text, timestamp, uuid,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import type { RoadIn, SeasonalRisk, TownService } from '@/lib/taxonomy';
import { geographyPoint } from './geo';
import { place } from './place';

export const town = pgTable('town', {
  id: uuid('id').primaryKey().defaultRandom(),
  slug: text('slug').notNull().unique(),
  nameEn: text('name_en').notNull(),
  nameTa: text('name_ta').notNull(),
  /** Internal only. Never selected into a public DTO. */
  location: geographyPoint('location').notNull(),
  population: integer('population'),
  elevationM: integer('elevation_m'),
  stayCount: integer('stay_count').notNull().default(0),
  characterEn: text('character_en'),
  characterTa: text('character_ta'),
  services: text('services').array().$type<TownService[]>().notNull().default(sql`'{}'::text[]`),
  roadIn: text('road_in').$type<RoadIn>(),
  seasonalRisk: text('seasonal_risk').$type<SeasonalRisk>(),
  isGateway: boolean('is_gateway').notNull().default(false),
  state: text('state').notNull().default('TN'),
  carryingCapacityNoteEn: text('carrying_capacity_note_en'),
  carryingCapacityNoteTa: text('carrying_capacity_note_ta'),
  lastVerifiedAt: date('last_verified_at'),
}, (t) => [
  index('town_location_gix').using('gist', t.location),
  index('town_name_trgm_idx').using('gin', sql`${t.nameEn} gin_trgm_ops`),
]);

export const placeTown = pgTable('place_town', {
  placeId: uuid('place_id').notNull().references(() => place.id, { onDelete: 'cascade' }),
  townId: uuid('town_id').notNull().references(() => town.id, { onDelete: 'cascade' }),
  roadKm: numeric('road_km', { precision: 6, scale: 1 }).notNull(),
  driveMinutes: integer('drive_minutes').notNull(),
  routeNoteEn: text('route_note_en'),
  routeNoteTa: text('route_note_ta'),
  engine: text('engine').notNull(),
  computedAt: timestamp('computed_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  primaryKey({ columns: [t.placeId, t.townId] }),
  index('place_town_reach_idx').on(t.townId, t.driveMinutes),
  index('place_town_place_idx').on(t.placeId),
]);
