import './load-env';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import net from 'node:net';
import { lookup } from 'node:dns/promises';
import * as schema from '../db/schema';

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL || '';

if (!url) {
  console.error(
    'DATABASE_URL_UNPOOLED (preferred) or DATABASE_URL must be set before running this script.',
  );
  process.exit(1);
}

const isLocalUrl = (url: string): boolean =>
  url.includes('localhost') || url.includes('127.0.0.1');

const fallbackAddresses = new Map<string, { address: string; expiresAt: number }>();
const warnedHosts = new Set<string>();

const resolveViaDoh = async (host: string): Promise<string> => {
  const response = await fetch(
    `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(host)}&type=A`,
    {
      headers: { accept: 'application/dns-json' },
      signal: AbortSignal.timeout(5_000),
    },
  );
  if (!response.ok) {
    throw new Error(`DNS-over-HTTPS lookup failed with ${response.status}`);
  }
  const body = (await response.json()) as {
    Answer?: Array<{ type: number; data: string }>;
  };
  const record = body.Answer?.find((entry) => entry.type === 1 && net.isIP(entry.data) === 4);
  if (!record) throw new Error(`DNS-over-HTTPS lookup returned no A record for ${host}`);
  return record.data;
};

const resolveDatabaseHost = async (host: string): Promise<string> => {
  if (net.isIP(host)) return host;

  try {
    return (await lookup(host, { family: 4 })).address;
  } catch (lookupError) {
    const cached = fallbackAddresses.get(host);
    if (cached && cached.expiresAt > Date.now()) return cached.address;

    const address = await resolveViaDoh(host).catch(() => null);
    if (!address) throw lookupError;

    fallbackAddresses.set(host, { address, expiresAt: Date.now() + 5 * 60_000 });
    if (!warnedHosts.has(host)) {
      warnedHosts.add(host);
      console.warn(`[db] System DNS could not resolve ${host}; using ${address} via DoH.`);
    }
    return address;
  }
};

const databaseSocket = async (
  _options: unknown,
  host: string,
  port: number,
): Promise<postgres.SocketLike> => {
  const address = await resolveDatabaseHost(host);
  return await new Promise<postgres.SocketLike>((resolve, reject) => {
    const connection = net.connect({ host: address, port });
    connection.once('connect', () => {
      connection.off('error', reject);
      connection.setNoDelay(true);
      resolve(connection as unknown as postgres.SocketLike);
    });
    connection.once('error', (error) => {
      fallbackAddresses.delete(host);
      reject(error);
    });
  });
};

/**
 * Batch jobs use the direct (unpooled) connection. Never run a long
 * transaction through the pooled runtime connection.
 */
let connectionString = url;

// Add Neon endpoint parameter for SNI support when using custom socket
if (!isLocalUrl(connectionString)) {
  try {
    const urlObj = new URL(connectionString);
    const endpointId = urlObj.hostname.split('.')[0];
    urlObj.searchParams.set('options', `endpoint=${endpointId}`);
    connectionString = urlObj.toString();
  } catch {
    // Ignore URL parsing errors
  }
}

export const scriptSql = postgres(connectionString, {
  prepare: false,
  max: 2,
  idle_timeout: 15,
  connect_timeout: 15,
  ssl: isLocalUrl(connectionString) ? false : 'require',
  socket: databaseSocket,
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
