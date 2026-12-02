import { config } from 'dotenv';

/**
 * Scripts run outside Next, so they must load `.env.local` themselves.
 * Import this module before anything that reads `process.env`.
 */
config({ path: '.env.local', quiet: true });
config({ path: '.env', quiet: true });
