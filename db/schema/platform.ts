import {
  check, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uuid,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const rateLimit = pgTable('rate_limit', {
  key: text('key').notNull(),
  windowStart: timestamp('window_start', { withTimezone: true }).notNull(),
  count: integer('count').notNull().default(0),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
}, (t) => [
  primaryKey({ columns: [t.key, t.windowStart] }),
  index('rate_limit_expiry_idx').on(t.expiresAt),
]);

export const jobRun = pgTable('job_run', {
  id: uuid('id').primaryKey().defaultRandom(),
  job: text('job').notNull(),
  status: text('status').$type<'RUNNING' | 'OK' | 'FAILED'>().notNull().default('RUNNING'),
  startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
  finishedAt: timestamp('finished_at', { withTimezone: true }),
  durationMs: integer('duration_ms'),
  stats: jsonb('stats').$type<Record<string, unknown>>(),
  error: text('error'),
}, (t) => [
  index('job_run_job_idx').on(t.job, t.startedAt),
  check('job_run_status_ck', sql`${t.status} IN ('RUNNING','OK','FAILED')`),
]);
