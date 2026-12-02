import {
  boolean, check, date, index, integer, pgTable, text, timestamp, uniqueIndex, uuid,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import type { SourceGrade } from '@/lib/taxonomy';
import { place } from './place';

export const source = pgTable('source', {
  id: uuid('id').primaryKey().defaultRandom(),
  placeId: uuid('place_id').notNull().references(() => place.id, { onDelete: 'cascade' }),
  key: text('key'),
  grade: text('grade').$type<SourceGrade>().notNull(),
  kind: text('kind').notNull(),
  title: text('title').notNull(),
  url: text('url'),
  retrievedAt: date('retrieved_at').notNull(),
  notes: text('notes'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index('source_place_idx').on(t.placeId),
  index('source_grade_idx').on(t.placeId, t.grade),
  uniqueIndex('source_place_key_uq').on(t.placeId, t.key),
  check('source_grade_ck', sql`${t.grade} IN ('A','B','C','D')`),
]);

export const claim = pgTable('claim', {
  id: uuid('id').primaryKey().defaultRandom(),
  placeId: uuid('place_id').notNull().references(() => place.id, { onDelete: 'cascade' }),
  sourceId: uuid('source_id').references(() => source.id, { onDelete: 'set null' }),
  section: text('section').$type<'documented' | 'lore' | 'practical' | 'access'>().notNull(),
  statementEn: text('statement_en').notNull(),
  statementTa: text('statement_ta').notNull(),
  isFolklore: boolean('is_folklore').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index('claim_place_idx').on(t.placeId),
  index('claim_source_idx').on(t.sourceId),
  check('claim_section_ck', sql`${t.section} IN ('documented','lore','practical','access')`),
  check('claim_lore_source_ck', sql`NOT ${t.isFolklore} OR ${t.section} = 'lore'`),
]);

export const image = pgTable('image', {
  id: uuid('id').primaryKey().defaultRandom(),
  placeId: uuid('place_id').notNull().references(() => place.id, { onDelete: 'cascade' }),
  url: text('url').notNull(),
  width: integer('width'),
  height: integer('height'),
  license: text('license'),
  attribution: text('attribution'),
  sourceUrl: text('source_url'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index('image_place_idx').on(t.placeId),
  index('image_licensed_idx').on(t.placeId, t.license, t.attribution),
]);

export const verificationEvent = pgTable('verification_event', {
  id: uuid('id').primaryKey().defaultRandom(),
  placeId: uuid('place_id').notNull().references(() => place.id, { onDelete: 'cascade' }),
  outcome: text('outcome').$type<'CONFIRMED' | 'RETIRED' | 'FLAGGED'>().notNull(),
  verifiedAt: timestamp('verified_at', { withTimezone: true }).notNull().defaultNow(),
  verifiedBy: text('verified_by'),
  note: text('note'),
}, (t) => [
  index('verification_event_place_idx').on(t.placeId, t.verifiedAt),
  index('verification_event_outcome_idx').on(t.outcome),
  check('verification_event_outcome_ck', sql`${t.outcome} IN ('CONFIRMED','RETIRED','FLAGGED')`),
]);
