import {
  boolean, check, date, index, integer, jsonb, numeric, pgTable,
  text, time, timestamp, uuid,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import type {
  AccessStatus, Confidence, CulturalStatus, Facet, LastMileSurface, SafetyClass,
} from '@/lib/taxonomy';
import { geographyPoint, point } from './geo';

export type PlaceBody = {
  story?: string;
  documented?: string;
  lore?: string | null;
  gettingThere?: string | null;
  practical?: string | null;
};

export const place = pgTable('place', {
  id: uuid('id').primaryKey().defaultRandom(),
  slug: text('slug').notNull().unique(),
  nameEn: text('name_en').notNull(),
  nameTa: text('name_ta').notNull(),
  nameVariants: text('name_variants').array().notNull().default(sql`'{}'::text[]`),
  summaryEn: text('summary_en').notNull(),
  summaryTa: text('summary_ta').notNull(),
  bodyEn: jsonb('body_en').$type<PlaceBody>().notNull(),
  bodyTa: jsonb('body_ta').$type<PlaceBody>().notNull(),

  /** Internal only. Never selected into a public DTO. */
  location: geographyPoint('location').notNull(),

  /** Public meeting/parking point. This is the map pin. */
  accessPoint: geographyPoint('access_point').notNull(),

  accessPointLabelEn: text('access_point_label_en'),
  accessPointLabelTa: text('access_point_label_ta'),

  facets: text('facets').array().$type<Facet[]>().notNull(),
  accessStatus: text('access_status').$type<AccessStatus>().notNull(),
  seasonStartMonth: integer('season_start_month'),
  seasonEndMonth: integer('season_end_month'),
  accessOpens: time('access_opens'),
  accessCloses: time('access_closes'),
  closedDays: text('closed_days'),
  permitRequired: boolean('permit_required').notNull().default(false),
  permitNoteEn: text('permit_note_en'),
  permitNoteTa: text('permit_note_ta'),
  nightDrivingBanned: boolean('night_driving_banned').notNull().default(false),
  safetyClass: text('safety_class').$type<SafetyClass>().notNull(),
  culturalStatus: text('cultural_status').$type<CulturalStatus>().notNull().default('SECULAR'),
  carryingCapacityNoteEn: text('carrying_capacity_note_en'),
  carryingCapacityNoteTa: text('carrying_capacity_note_ta'),
  lastMileSurface: text('last_mile_surface').$type<LastMileSurface>(),
  lastMileKm: numeric('last_mile_km', { precision: 5, scale: 1 }),
  lastMileMinutes: integer('last_mile_minutes'),
  lastMileNoteEn: text('last_mile_note_en'),
  lastMileNoteTa: text('last_mile_note_ta'),
  confidence: text('confidence').$type<Confidence>().notNull().default('UNVERIFIED'),
  obscurityScore: numeric('obscurity_score', { precision: 4, scale: 3 }),
  narrativeScore: numeric('narrative_score', { precision: 4, scale: 3 }),
  risingScore: numeric('rising_score', { precision: 4, scale: 3 }),
  publishSiteCoordinates: boolean('publish_site_coordinates').notNull().default(true),
  authoredBy: text('authored_by').notNull(),
  reviewedBy: text('reviewed_by'),
  tamilReviewedBy: text('tamil_reviewed_by'),
  lastVerifiedAt: date('last_verified_at'),
  /** Internal seed/CI idempotency hash. Never selected into a public DTO. */
  contentHash: text('content_hash'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index('place_location_gix').using('gist', t.location),
  index('place_access_gix').using('gist', t.accessPoint),
  index('place_facets_idx').using('gin', t.facets),
  check('place_access_status_ck', sql`${t.accessStatus} IN ('OPEN','SEASONAL','PERMIT','RESTRICTED','CLOSED')`),
  check('place_safety_ck', sql`${t.safetyClass} IN ('LOW','MODERATE','HAZARDOUS','PROHIBITED')`),
  check('place_cultural_ck', sql`${t.culturalStatus} IN ('SECULAR','RELIGIOUS_ACTIVE','SACRED','SENSITIVE')`),
  check('place_confidence_ck', sql`${t.confidence} IN ('SOURCED','PARTIAL','UNVERIFIED')`),
  check('place_season_ck', sql`(${t.seasonStartMonth} IS NULL AND ${t.seasonEndMonth} IS NULL) OR (${t.seasonStartMonth} BETWEEN 1 AND 12 AND ${t.seasonEndMonth} BETWEEN 1 AND 12)`),
]);

export const pointOf = (lon: number, lat: number) => point(lon, lat);