import './load-env';
import { scriptSql } from './db';
import { reverifyPlaces } from '../lib/verification/reverify';

(async () => {
  const result = await reverifyPlaces();
  console.log(JSON.stringify(result, null, 2));
  await scriptSql.end();
})();