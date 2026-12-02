import {
  boolean, date, integer, jsonb, numeric, pgView, text, time, timestamp, uuid,
} from 'drizzle-orm/pg-core';
import type { PlaceBody } from './place';
import { geographyPoint } from './geo';

export const publishablePlace = pgView('publishable_place', {
  id: uuid('id').notNull(),
}).existing();

/**
 * The only relation public queries may read. It has no `location` and no
 * `publish_site_coordinates` column by construction.
 */
export const publicPlace = pgView('public_place', {
  id: uuid('id').notNull(),
  slug: text('slug').notNull(),
  nameEn: text('name_en').notNull(),
  nameTa: text('name_ta').notNull(),
  nameVariants: text('name_variants').array().notNull(),
  summaryEn: text('summary_en').notNull(),
  summaryTa: text('summary_ta').notNull(),
  bodyEn: jsonb('body_en').$type<PlaceBody>().notNull(),
  bodyTa: jsonb('body_ta').$type<PlaceBody>().notNull(),
  accessPoint: geographyPoint('access_point').notNull(),
  accessPointLabelEn: text('access_point_label_en'),
  accessPointLabelTa: text('access_point_label_ta'),
  facets: text('facets').array().notNull(),
  accessStatus: text('access_status').notNull(),
  seasonStartMonth: integer('season_start_month'),
  seasonEndMonth: integer('season_end_month'),
  accessOpens: time('access_opens'),
  accessCloses: time('access_closes'),
  closedDays: text('closed_days'),
  permitRequired: boolean('permit_required').notNull(),
  permitNoteEn: text('permit_note_en'),
  permitNoteTa: text('permit_note_ta'),
  nightDrivingBanned: boolean('night_driving_banned').notNull(),
  safetyClass: text('safety_class').notNull(),
  culturalStatus: text('cultural_status').notNull(),
  carryingCapacityNoteEn: text('carrying_capacity_note_en'),
  carryingCapacityNoteTa: text('carrying_capacity_note_ta'),
  lastMileSurface: text('last_mile_surface'),
  lastMileKm: numeric('last_mile_km', { precision: 5, scale: 1 }),
  lastMileMinutes: integer('last_mile_minutes'),
  lastMileNoteEn: text('last_mile_note_en'),
  lastMileNoteTa: text('last_mile_note_ta'),
  confidence: text('confidence').notNull(),
  obscurityScore: numeric('obscurity_score', { precision: 4, scale: 3 }),
  narrativeScore: numeric('narrative_score', { precision: 4, scale: 3 }),
  risingScore: numeric('rising_score', { precision: 4, scale: 3 }),
  authoredBy: text('authored_by').notNull(),
  reviewedBy: text('reviewed_by'),
  tamilReviewedBy: text('tamil_reviewed_by'),
  lastVerifiedAt: date('last_verified_at'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
}).existing();
