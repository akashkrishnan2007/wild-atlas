import './load-env';
import { scriptSql } from './db';

(async () => {
  const pub = await scriptSql`SELECT count(*)::int as n FROM publishable_place`;
  console.log('publishable_place', pub[0].n);
  const pp = await scriptSql`SELECT count(*)::int as n FROM public_place`;
  console.log('public_place', pp[0].n);
  await scriptSql.end();
})();