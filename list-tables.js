require('dotenv').config({ path: '.env.local' });
const { default: postgres } = require('postgres');

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
const sql = postgres(url, { max: 1 });

sql`SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'`.then(r => {
  console.log('Tables:', r.map(x => x.table_name));
  sql.end();
}).catch(e => {
  console.error('Error:', e.message);
  sql.end();
});