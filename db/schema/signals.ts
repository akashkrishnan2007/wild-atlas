import {
  boolean, check, date, index, integer, jsonb, numeric, pgTable,
  text, timestamp, uniqueIndex, uuid, varchar,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { geographyPoint } from './geo';
import { place } from './place';

export const signalSource = [
  'YOUTUBE', 'REDDIT', 'NEWS_RSS', 'TAMIL_BLOG', 'OSM_NOTES',
  'WIKIMEDIA', 'INSTAGRAM_HASHTAG', 'FACEBOOK_GROUP', 'TIKTOK', 'USER_SUBMISSION',
  // General open-web discovery through Firecrawl search. Stored as its own
  // source so Scout triage can tell it apart from publisher RSS feeds.
  'WEB_SEARCH',
] as const;

export type SignalSource = (typeof signalSource)[number];

// Alias for backward compatibility with pre-existing scout code
export const candidateSource = signalSource;
export type CandidateSource = SignalSource;

export const signal = pgTable('signal', {
  id: uuid('id').primaryKey().defaultRandom(),
  source: varchar('source', { length: 32 }).$type<SignalSource>().notNull(),
  sourceId: varchar('source_id', { length: 256 }).notNull(), // YouTube video ID, Reddit post ID, etc.
  url: text('url').notNull(),
  title: text('title'),
  rawText: text('raw_text').notNull(),
  language: varchar('language', { length: 8 }).notNull().default('en'), // en, ta, etc.
  capturedAt: timestamp('captured_at', { withTimezone: true }).notNull().defaultNow(),
  publishedAt: timestamp('published_at', { withTimezone: true }), // original publish date
  
  // Geo hints from text
  geoHint: jsonb('geo_hint').$type<{
    lat?: number;
    lon?: number;
    precision?: 'EXACT' | 'APPROX' | 'UNKNOWN';
    nameVariants?: string[];
    nearestSettlement?: string;
    district?: string;
  }>().default({}),
  
  // Engagement metrics
  engagement: jsonb('engagement').$type<{
    views?: number;
    likes?: number;
    comments?: number;
    shares?: number;
    subscribers?: number;
  }>().default({}),
  
  // Processing status
  status: varchar('status', { length: 16 }).$type<
    'RAW' | 'EXTRACTED' | 'CLUSTERED' | 'SCORED' | 'TRIAGED' | 'QUARANTINED' | 'REJECTED'
  >().notNull().default('RAW'),
  
  // Entity linking
  candidateId: uuid('candidate_id'),
  placeId: uuid('place_id'),
  
  // Quality flags
  isDuplicate: boolean('is_duplicate').notNull().default(false),
  duplicateOf: uuid('duplicate_of'),
  qualityFlags: text('quality_flags').array().default(sql`'{}'::text[]`),
}, (t) => [
  index('signal_source_idx').on(t.source),
  index('signal_captured_idx').on(t.capturedAt),
  index('signal_candidate_idx').on(t.candidateId),
  index('signal_place_idx').on(t.placeId),
  index('signal_status_idx').on(t.status),
  index('signal_source_id_idx').on(t.source, t.sourceId),
]);

export const candidate = pgTable('candidate', {
  id: uuid('id').primaryKey().defaultRandom(),
  
  // Name variants from different sources
  nameVariants: jsonb('name_variants').$type<Array<{
    text: string;
    script: 'tamil' | 'latin' | 'other';
    source: string;
    confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  }>>().notNull().default(sql`'[]'::jsonb`),
  
  // Centroid location
  centroid: geographyPoint('centroid'),
  centroidPrecision: varchar('centroid_precision', { length: 16 }).$type<
    'EXACT' | 'APPROX' | 'UNKNOWN'
  >().notNull().default('UNKNOWN'),
  centroidSource: text('centroid_source'),
  
  // Location context
  nearestSettlement: text('nearest_settlement'),
  district: text('district'),
  
  // Emergence scoring
  emergenceScore: numeric('emergence_score', { precision: 6, scale: 3 }),
  velocity: numeric('velocity', { precision: 6, scale: 3 }),
  documentation: numeric('documentation', { precision: 6, scale: 3 }),
  
  // Signal aggregation
  signalCount: integer('signal_count').notNull().default(0),
  distinctSources: integer('distinct_sources').notNull().default(0),
  signalDateRange: jsonb('signal_date_range').$type<{
    earliest: string;
    latest: string;
  }>(),
  sampleUrls: text('sample_urls').array().default(sql`'{}'::text[]`),
  
  // Novelty classification
  novelty: varchar('novelty', { length: 32 }).$type<
    'NEW_TO_CORPUS' | 'KNOWN_LOW_DOC' | 'KNOWN'
  >().notNull().default('KNOWN'),
  
  // Documentation check
  documentationCheck: jsonb('documentation_check').$type<{
    googlePresent: boolean;
    reviews: number;
    photos: number;
    osmPresent: boolean;
    wikidata: boolean;
    wikipedia: boolean;
  }>(),
  
  // Proposed facets
  proposedFacets: text('proposed_facets').array().default(sql`'{}'::text[]`),
  
  // Nearest base town
  nearestBaseTown: jsonb('nearest_base_town').$type<{
    name?: string;
    slug?: string;
    source: string;
  } | null>().default(null),
  
  // Access & safety (UNKNOWN until verified)
  accessStatus: jsonb('access_status').$type<{
    value: 'UNKNOWN' | 'OPEN' | 'SEASONAL' | 'PERMIT' | 'RESTRICTED' | 'CLOSED';
    source: string;
  } | null>().default(null),
  
  safetyFlags: text('safety_flags').array().default(sql`'{}'::text[]`),
  culturalFlags: text('cultural_flags').array().default(sql`'{}'::text[]`),
  
  // Human triage
  openQuestions: text('open_questions').array().default(sql`'{}'::text[]`),
  whySurfaced: text('why_surfaced'),
  recommendedAction: varchar('recommended_action', { length: 16 }).$type<
    'VERIFY' | 'QUARANTINE' | 'REJECT' | 'PENDING'
  >().notNull().default('PENDING'),
  rejectionReason: varchar('rejection_reason', { length: 32 }).$type<
    'NOT_A_PLACE' | 'ALREADY_DOCUMENTED' | 'PRIVATE_LAND' | 'RESTRICTED_AREA' |
    'CULTURALLY_SENSITIVE' | 'UNSAFE' | 'INSUFFICIENT_EVIDENCE' | 'DUPLICATE'
  >(),
  
  // Status lifecycle
  status: varchar('status', { length: 16 }).$type<
    'NEW' | 'TRIAGED' | 'VERIFYING' | 'VERIFIED' | 'PUBLISHED' |
    'QUARANTINED' | 'REJECTED'
  >().notNull().default('NEW'),
  
  // Timestamps
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  triagedAt: timestamp('triaged_at', { withTimezone: true }),
  triagedBy: text('triaged_by'),
  verifiedAt: timestamp('verified_at', { withTimezone: true }),
  verifiedBy: text('verified_by'),
  publishedAt: timestamp('published_at', { withTimezone: true }),
}, (t) => [
  index('candidate_status_idx').on(t.status),
  index('candidate_emergence_idx').on(t.emergenceScore),
  index('candidate_centroid_gix').using('gist', t.centroid),
  index('candidate_novelty_idx').on(t.novelty),
]);

export const candidateSignal = pgTable('candidate_signal', {
  id: uuid('id').primaryKey().defaultRandom(),
  candidateId: uuid('candidate_id').notNull().references(() => candidate.id, { onDelete: 'cascade' }),
  signalId: uuid('signal_id').notNull().references(() => signal.id, { onDelete: 'cascade' }),
  weight: numeric('weight', { precision: 3, scale: 2 }).notNull().default('1.00'),
  linkedAt: timestamp('linked_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index('candidate_signal_candidate_idx').on(t.candidateId),
  index('candidate_signal_signal_idx').on(t.signalId),
]);

export const entityLink = pgTable('entity_link', {
  id: uuid('id').primaryKey().defaultRandom(),
  candidateId: uuid('candidate_id').notNull().references(() => candidate.id, { onDelete: 'cascade' }),
  placeId: uuid('place_id').notNull(), // references place table
  linkType: varchar('link_type', { length: 16 }).$type<
    'EXACT_MATCH' | 'POSSIBLE_DUPLICATE' | 'NEARBY' | 'SAME_NAME'
  >().notNull(),
  evidence: jsonb('evidence').$type<{
    nameMatchScore: number;
    distanceKm?: number;
    sharedSignals?: number;
  }>(),
  status: varchar('status', { length: 16 }).$type<
    'PENDING' | 'CONFIRMED' | 'REJECTED'
  >().notNull().default('PENDING'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index('entity_link_candidate_idx').on(t.candidateId),
  index('entity_link_place_idx').on(t.placeId),
]);

export const verificationTask = pgTable('verification_task', {
  id: uuid('id').primaryKey().defaultRandom(),
  candidateId: uuid('candidate_id').notNull().unique().references(() => candidate.id, { onDelete: 'cascade' }),
  assignee: text('assignee'),
  checklist: jsonb('checklist').$type<Array<{
    id: string;
    question: string;
    answer?: 'YES' | 'NO' | 'UNKNOWN';
    evidenceUrls?: string[];
    notes?: string;
  }>>().notNull().default(sql`'[]'::jsonb`),
  evidenceUrls: text('evidence_urls').array().default(sql`'{}'::text[]`),
  outcome: varchar('outcome', { length: 16 }).$type<
    'VERIFIED' | 'QUARANTINED' | 'REJECTED'
  >(),
  completedAt: timestamp('completed_at', { withTimezone: true }),
}, (t) => [
  index('verification_task_assignee_idx').on(t.assignee),
  index('verification_task_outcome_idx').on(t.outcome),
]);

export const signalDaily = pgTable('signal_daily', {
  id: uuid('id').primaryKey().defaultRandom(),
  placeId: uuid('place_id').references(() => place.id, { onDelete: 'cascade' }),
  day: date('day').notNull(),
  source: varchar('source', { length: 32 }).notNull(),
  value: numeric('value', { precision: 8, scale: 3 }).notNull(),
  meta: jsonb('meta').$type<Record<string, unknown>>(),
}, (t) => [
  uniqueIndex('signal_daily_place_day_source_uq').on(t.placeId, t.day, t.source),
  index('signal_daily_day_idx').on(t.day),
]);

export const discoveryEvent = pgTable('discovery_event', {
  id: uuid('id').primaryKey().defaultRandom(),
  placeId: uuid('place_id'), // null for candidates not yet published
  candidateId: uuid('candidate_id').references(() => candidate.id, { onDelete: 'set null' }),
  eventType: varchar('event_type', { length: 32 }).$type<
    'ENTERED_AWARENESS' | 'TRIAGED' | 'VERIFIED' | 'PUBLISHED' | 'QUARANTINED' | 'REJECTED'
  >().notNull(),
  evidence: jsonb('evidence').$type<{
    signalIds?: string[];
    verificationNotes?: string;
    triageReason?: string;
  }>(),
  occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index('discovery_event_place_idx').on(t.placeId),
  index('discovery_event_candidate_idx').on(t.candidateId),
  index('discovery_event_type_idx').on(t.eventType),
  index('discovery_event_occurred_idx').on(t.occurredAt),
]);