import './load-env';
import { reverifyPlaces } from '../lib/verification/reverify';

(async () => {
  const result = await reverifyPlaces();
  console.log(JSON.stringify(result, null, 2));
})();