import './load-env';
import { scriptSql } from './db';

(async () => {
  const cols = await scriptSql`SELECT column_name FROM information_schema.columns WHERE table_name = 'verification_event'`;
  console.log((cols as { column_name: string }[]).map((c) => c.column_name).join(', '));
})();