import './load-env';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from '../db/schema';

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL || '';

if (!url) {
  console.error(
    'DATABASE_URL_UNPOOLED (preferred) or DATABASE_URL must be set before running this script.',
  );
  process.exit(1);
}

/**
 * Batch jobs use the direct (unpooled) connection. Never run a long
 * transaction through the pooled runtime connection.
 */
export const scriptSql = postgres(url, {
  prepare: false,
  max: 2,
  idle_timeout: 15,
  connect_timeout: 15,
  ssl: url.includes('localhost') || url.includes('127.0.0.1') ? false : 'require',
});

export const scriptDb = drizzle(scriptSql, { schema });

export const closeScriptDb = async (): Promise<void> => {
  await scriptSql.end({ timeout: 5 });
};

export type JobRunHandle = {
  finish: (stats: Record<string, unknown>) => Promise<void>;
  fail: (error: unknown) => Promise<void>;
};

/** Records a `job_run` row so operational batches are auditable. */
export const startJobRun = async (job: string): Promise<JobRunHandle> => {
  const startedAt = Date.now();
  const rows = await scriptSql<{ id: string }[]>`
    INSERT INTO job_run (job, status)
    VALUES (${job}, 'RUNNING')
    RETURNING id
  `;
  const id = rows[0]?.id;
  if (!id) throw new Error('job_run insert returned no row');

  const update = async (
    status: 'OK' | 'FAILED',
    stats: Record<string, unknown> | null,
    error: string | null,
  ): Promise<void> => {
    await scriptSql`
      UPDATE job_run
      SET status = ${status},
          finished_at = now(),
          duration_ms = ${Date.now() - startedAt},
          stats = ${stats === null ? null : JSON.stringify(stats)}::jsonb,
          error = ${error}
      WHERE id = ${id}
    `;
  };

  return {
    finish: (stats) => update('OK', stats, null),
    fail: async (error) => {
      const message = error instanceof Error ? error.message : String(error);
      await update('FAILED', null, message.slice(0, 2000));
    },
  };
};
