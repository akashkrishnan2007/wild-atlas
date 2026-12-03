import { lookup } from 'node:dns/promises';
import net from 'node:net';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { env } from '@/lib/env';
import * as schema from './schema';

const globalForDb = globalThis as unknown as {
  conn: postgres.Sql | undefined;
};

/**
 * A placeholder URL keeps `next build` importable when DATABASE_URL is absent.
 * No connection is opened until the first query, which then fails as a typed
 * 503 from the API layer.
 */
const connectionString =
  env.DATABASE_URL || 'postgres://postgres:postgres@127.0.0.1:5432/wild_atlas';

const isLocalConnection =
  connectionString.includes('localhost') || connectionString.includes('127.0.0.1');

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

/**
 * Some local DNS filters reject the randomized Neon endpoint hostname even
 * though the database is reachable. Fall back to DNS-over-HTTPS so development
 * keeps working without changing system DNS settings.
 */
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
      // A DoH answer can be stale or intercepted. Drop it on a failed connect
      // so the next attempt re-resolves instead of reusing a dead address for
      // the full cache window.
      fallbackAddresses.delete(host);
      reject(error);
    });
  });
};

const conn =
  globalForDb.conn ??
  postgres(connectionString, {
    prepare: false,
    max: 5,
    idle_timeout: 20,
    connect_timeout: 10,
    ssl: isLocalConnection ? false : 'require',
    socket: databaseSocket,
  });

if (process.env.NODE_ENV !== 'production') globalForDb.conn = conn;

export const db = drizzle(conn, { schema });
export const sqlClient = conn;
export type Db = typeof db;
