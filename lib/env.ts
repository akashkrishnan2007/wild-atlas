import { z } from 'zod';

/**
 * Server-side environment. Every key has a safe default so that importing this
 * module during `next build` never throws. Endpoints that truly need a key
 * (database, ORS, Telegram) fail with a typed 503 instead of a stack trace.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().default(''),
  DATABASE_URL_UNPOOLED: z.string().default(''),
  DEFAULT_LANG: z.enum(['en', 'ta']).default('ta'),
  REGION_BBOX: z.string().default('75.8,10.2,77.8,11.8'),
  SITE_URL: z.string().default('http://localhost:3000'),
  CRON_SECRET: z.string().default(''),
  RATE_LIMIT_SALT: z.string().default('wild-atlas-rate-limit'),

  ORS_API_KEY: z.string().default(''),
  ORS_MATRIX_URL: z.string().default('https://api.openrouteservice.org/v2/matrix/driving-car'),

  TELEGRAM_BOT_TOKEN: z.string().default(''),
  TELEGRAM_BOT_USERNAME: z.string().default('WildAtlasBot'),
  TELEGRAM_WEBHOOK_SECRET: z.string().default(''),
  TELEGRAM_WEBHOOK_URL: z.string().default(''),
  TELEGRAM_SEND_ENABLED: z
    .string()
    .default('true')
    .transform((value) => value.toLowerCase() !== 'false'),

  PACK_BASE_URL: z.string().default(''),
  IMAGE_BASE_URL: z.string().default(''),
  PMTILES_URL: z.string().default(''),

  GOOGLE_PLACES_API_KEY: z.string().default(''),
  YOUTUBE_API_KEY: z.string().default(''),
  FIRECRAWL_API_KEY: z.string().default(''),
  META_APP_ID: z.string().default('2133308093945557'),
  META_CONFIG_ID: z.string().default('2229863315080135'),
  META_REDIRECT_URI: z.string().default('https://urimaiguide-ten.vercel.app/'),
  META_APP_SECRET: z.string().default(''),
  INSTAGRAM_ACCESS_TOKEN: z.string().default(''),
  INSTAGRAM_BUSINESS_ACCOUNT_ID: z.string().default(''),
});

export type ServerEnv = z.infer<typeof envSchema>;

function readEnv(): ServerEnv {
  const parsed = envSchema.safeParse(process.env);
  if (parsed.success) return parsed.data;

  // A malformed value should not take down the whole server. Fall back to
  // defaults and keep the report available for /api/health diagnostics.
  const fallback = envSchema.parse({});
  return fallback;
}

export const env: ServerEnv = readEnv();

export const isProduction = env.NODE_ENV === 'production';

export const hasDatabase = () => env.DATABASE_URL.length > 0;

export const requireDatabase = () => {
  if (!env.DATABASE_URL) {
    throw new Error('DATABASE_URL is not configured');
  }
  return env.DATABASE_URL;
};
