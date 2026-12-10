import { lookup } from 'node:dns/promises';
import net from 'node:net';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { env } from '@/lib/env';
import * as schema from './schema';

const PLACEHOLDER_CONNECTION_STRING = 'postgres://postgres:postgres@127.0.0.1:5432/wild_atlas';
const CLOUDFLARE_CONTEXT_SYMBOL = Symbol.for('__cloudflare-context__');

type DrizzleDb = ReturnType<typeof drizzle<typeof schema>>;

type DbPair = {
  db: DrizzleDb;
  sql: postgres.Sql;
};

const globalForDb = globalThis as unknown as {
  conn: postgres.Sql | undefined;
  drizzleDb: DrizzleDb | undefined;
};

const requestClients = new WeakMap<object, DbPair>();

const isCloudflareWorkers = (): boolean =>
  typeof navigator !== 'undefined' && navigator.userAgent === 'Cloudflare-Workers';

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

const getWorkerDbPair = (): DbPair => {
  const cfCtx = (
    globalThis as Record<
      symbol,
      { env?: Record<string, unknown>; ctx?: object } | undefined
    >
  )[CLOUDFLARE_CONTEXT_SYMBOL];

  const reqCtx = cfCtx?.ctx;
  if (reqCtx) {
    const cached = requestClients.get(reqCtx);
    if (cached) return cached;
  }

  const hyperdrive = cfCtx?.env?.HYPERDRIVE as { connectionString?: string } | undefined;
  const hyperdriveUrl =
    typeof hyperdrive?.connectionString === 'string' ? hyperdrive.connectionString : '';
  const cfDatabaseUrl =
    typeof cfCtx?.env?.DATABASE_URL === 'string' ? cfCtx.env.DATABASE_URL : '';

  const connectionString =
    hyperdriveUrl || cfDatabaseUrl || env.DATABASE_URL || PLACEHOLDER_CONNECTION_STRING;
  const isHyperdrive = Boolean(hyperdriveUrl);

  // Workers isolates cannot share TCP sockets across requests. Use a
  // request-scoped single-connection client keyed by the request ExecutionContext.
  const sql = postgres(connectionString, {
    prepare: isHyperdrive,
    max: 1,
    idle_timeout: 1,
    connect_timeout: 10,
    ssl: isHyperdrive || isLocalUrl(connectionString) ? false : 'require',
  });
  const pair: DbPair = { db: drizzle(sql, { schema }), sql };
  if (reqCtx) {
    requestClients.set(reqCtx, pair);
  }
  return pair;
};

const getNodeDbPair = (): DbPair => {
  if (!globalForDb.conn || !globalForDb.drizzleDb) {
    let connectionString = env.DATABASE_URL || PLACEHOLDER_CONNECTION_STRING;
    
    // Add Neon endpoint parameter for SNI support when using custom socket
    if (!isLocalUrl(connectionString)) {
      try {
        const url = new URL(connectionString);
        const endpointId = url.hostname.split('.')[0];
        url.searchParams.set('options', `endpoint=${endpointId}`);
        connectionString = url.toString();
      } catch {
        // Ignore URL parsing errors
      }
    }
    
    const effectiveSsl = isLocalUrl(connectionString) ? false : 'require';
    
    const conn = postgres(connectionString, {
      prepare: false,
      max: 5,
      idle_timeout: 20,
      connect_timeout: 10,
      ssl: effectiveSsl,
      // For local connections, use direct socket instead of the custom databaseSocket
      // which can fail with DNS resolution issues on localhost
      ...(isLocalUrl(connectionString) ? { socket: undefined } : { socket: databaseSocket }),
    });
    globalForDb.conn = conn;
    globalForDb.drizzleDb = drizzle(conn, { schema });
  }
  return { db: globalForDb.drizzleDb, sql: globalForDb.conn };
};

const getDbPair = (): DbPair =>
  isCloudflareWorkers() ? getWorkerDbPair() : getNodeDbPair();

export const db: DrizzleDb = new Proxy({} as DrizzleDb, {
  get(_target, prop) {
    const target = getDbPair().db;
    const value = Reflect.get(target, prop, target);
    return typeof value === 'function' ? value.bind(target) : value;
  },
  has(_target, prop) {
    return prop in getDbPair().db;
  },
  ownKeys() {
    return Reflect.ownKeys(getDbPair().db);
  },
  getOwnPropertyDescriptor(_target, prop) {
    return Reflect.getOwnPropertyDescriptor(getDbPair().db, prop);
  },
});

export const sqlClient: postgres.Sql = new Proxy((() => {}) as unknown as postgres.Sql, {
  apply(_target, thisArg, argArray) {
    const target = getDbPair().sql;
    return Reflect.apply(target as unknown as (...args: unknown[]) => unknown, thisArg, argArray);
  },
  get(_target, prop) {
    const target = getDbPair().sql;
    const value = Reflect.get(target, prop, target);
    return typeof value === 'function' ? value.bind(target) : value;
  },
});

export const closeDb = async (): Promise<void> => {
  if (globalForDb.conn) {
    await globalForDb.conn.end({ timeout: 5 });
    globalForDb.conn = undefined;
    globalForDb.drizzleDb = undefined;
  }
};

export type Db = DrizzleDb;
