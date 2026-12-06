import './load-env';
import { scriptSql } from './db';

(async () => {
  const constraint = await scriptSql.unsafe(`
    SELECT conname, pg_get_constraintdef(oid) as definition
    FROM pg_constraint
    WHERE conrelid = 'verification_event'::regclass
  `);
  console.log(constraint);
  await scriptSql.end();
})();