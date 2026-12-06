import './load-env';
import { scriptSql } from './db';

(async () => {
  const viewDef = await scriptSql.unsafe(`SELECT pg_get_viewdef('publishable_place', true)`);
  console.log(viewDef[0].pg_get_viewdef);
  await scriptSql.end();
})();