import { neonConfig, Pool } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import { env } from '@/lib/env';
import * as schema from './schema';

// In Node.js (Next.js dev/prod on Vercel) we must supply a WebSocket
// constructor so @neondatabase/serverless can open WSS connections on
// port 443 instead of raw TCP on port 5432.
// In the Edge runtime the global WebSocket is already available.
if (typeof WebSocket === 'undefined') {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  neonConfig.webSocketConstructor = require('ws') as typeof WebSocket;
}

type DrizzleDb = ReturnType<typeof drizzle<typeof schema>>;

const globalForDb = globalThis as unknown as {
  neonPool: Pool | undefined;
  drizzleDb: DrizzleDb | undefined;
};

const getDb = (): DrizzleDb => {
  if (!globalForDb.neonPool || !globalForDb.drizzleDb) {
    globalForDb.neonPool = new Pool({ connectionString: env.DATABASE_URL });
    globalForDb.drizzleDb = drizzle(globalForDb.neonPool, { schema });
  }
  return globalForDb.drizzleDb;
};

export const db: DrizzleDb = new Proxy({} as DrizzleDb, {
  get(_target, prop) {
    const target = getDb();
    const value = Reflect.get(target, prop, target);
    return typeof value === 'function' ? value.bind(target) : value;
  },
  has(_target, prop) {
    return prop in getDb();
  },
  ownKeys() {
    return Reflect.ownKeys(getDb());
  },
  getOwnPropertyDescriptor(_target, prop) {
    return Reflect.getOwnPropertyDescriptor(getDb(), prop);
  },
});

// sqlClient is kept for any code that imports it; it is a no-op stub
// because the Neon serverless driver does not expose a raw SQL client
// with the postgres-js tagged-template API at runtime.
// All runtime queries must go through `db` (Drizzle).
export const sqlClient = db;

export const closeDb = async (): Promise<void> => {
  if (globalForDb.neonPool) {
    await globalForDb.neonPool.end();
    globalForDb.neonPool = undefined;
    globalForDb.drizzleDb = undefined;
  }
};

export type Db = DrizzleDb;
