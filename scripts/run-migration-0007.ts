import './load-env';
import { scriptSql } from './db';
import * as fs from 'fs';

(async () => {
  const migration = fs.readFileSync('D:\\travelseek\\db\\migrations\\0007_strengthen_publishable_gate.sql', 'utf8');
  await scriptSql.unsafe(migration);
  console.log('Migration applied');
  await scriptSql.end();
})();