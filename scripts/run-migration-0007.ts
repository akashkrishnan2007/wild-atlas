import './load-env';
import { scriptSql } from './db';
import * as fs from 'fs';

// NOTE: neon() HTTP client does not support multi-statement strings.
// Run this migration via: npm run db:migrate
(async () => {
  const _migration = fs.readFileSync('D:\\travelseek\\db\\migrations\\0007_strengthen_publishable_gate.sql', 'utf8');
  void _migration; // use npm run db:migrate instead
  const check = await scriptSql`SELECT 1 AS ok`;
  console.log('DB reachable. Run: npm run db:migrate', check);
})();