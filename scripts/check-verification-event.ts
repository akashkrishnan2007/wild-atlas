import './load-env';
import { scriptSql } from './db';

(async () => {
  const cols = await scriptSql.unsafe('SELECT column_name FROM information_schema.columns WHERE table_name = \'verification_event\'');
  console.log(cols.map(c => c.column_name).join(', '));
  await scriptSql.end();
})();