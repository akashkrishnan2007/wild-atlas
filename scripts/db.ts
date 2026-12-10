import './load-env';
import ws from 'ws';
import { neonConfig, Pool, neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import { sql } from 'drizzle-orm';
import * as schema from '../db/schema';

// Use WebSocket transport so connections go over port 443 (WSS), not TCP 5432.
// This works even when outbound TCP port 5432 is blocked by a firewall.
neonConfig.webSocketConstructor = ws;

const url = process.env.DATABASE_URL || process.env.DATABASE_URL_UNPOOLED || '';

if (!url) {
  console.error(
    'DATABASE_URL (preferred) or DATABASE_URL_UNPOOLED must be set before running this script.',
  );
  process.exit(1);
}

const pool = new Pool({ connectionString: url });
export const scriptDb = drizzle(pool, { schema });

// scriptSql is a postgres-js-compatible tagged template function backed by
// the Neon HTTP driver (port 443). Other scripts use it as: scriptSql`SELECT ...`
export const scriptSql = neon(url);

export const closeScriptDb = async (): Promise<void> => {
  await pool.end();
};

export type JobRunHandle = {
  finish: (stats: Record<string, unknown>) => Promise<void>;
  fail: (error: unknown) => Promise<void>;
};

/** Records a `job_run` row so operational batches are auditable. */
export const startJobRun = async (job: string): Promise<JobRunHandle> => {
  const startedAt = Date.now();
  const rows = await scriptDb.execute(
    sql`INSERT INTO job_run (job, status) VALUES (${job}, 'RUNNING') RETURNING id`,
  ) as unknown as Array<{ id: string }>;
  const id = rows[0]?.id;
  if (!id) throw new Error('job_run insert returned no row');

  const update = async (
    status: 'OK' | 'FAILED',
    stats: Record<string, unknown> | null,
    error: string | null,
  ): Promise<void> => {
    await scriptDb.execute(sql`
      UPDATE job_run
      SET status = ${status},
          finished_at = now(),
          duration_ms = ${Date.now() - startedAt},
          stats = ${stats === null ? null : JSON.stringify(stats)}::jsonb,
          error = ${error}
      WHERE id = ${id}
    `);
  };

  return {
    finish: (stats) => update('OK', stats, null),
    fail: async (error) => {
      const message = error instanceof Error ? error.message : String(error);
      await update('FAILED', null, message.slice(0, 2000));
    },
  };
};
