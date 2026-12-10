import './load-env';
import { scriptSql } from './db';

(async () => {
  const viewDef = await scriptSql`SELECT pg_get_viewdef('publishable_place', true)`;
  console.log((viewDef[0] as { pg_get_viewdef: string }).pg_get_viewdef);
})();