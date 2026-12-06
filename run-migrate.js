require('dotenv').config({ path: '.env.local' });
const { migrate } = require('drizzle-orm/postgres-js/migrator');
const { drizzle } = require('drizzle-orm/postgres-js');
const { default: postgres } = require('postgres');

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL not found');
  process.exit(1);
}

const sql = postgres(url, { max: 1 });
const db = drizzle(sql);

async function main() {
  await migrate(db, { migrationsFolder: './db/migrations' });
  await sql.end();
  console.log('Migrations applied successfully!');
}

main().catch(console.error);