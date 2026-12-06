import { siruvani } from './siruvani';
import { aliyar } from './aliyar';
import { masani } from './masani';
import { puthuthottam } from './puthuthottam';
import { topslip } from './topslip';
import { valparai } from './valparai';
import { anaikatti } from './anaikatti';
import { monkeyFalls } from './monkey-falls';
import { kovaiKutralam } from './kovai-kutralam';
import { velliangiri } from './velliangiri';
import { kodiveriDam } from './kodiveri-dam';
import type { PlaceSeed } from '../define';

export const places: PlaceSeed[] = [
  siruvani,
  aliyar,
  masani,
  puthuthottam,
  topslip,
  valparai,
  anaikatti,
  monkeyFalls,
  kovaiKutralam,
  velliangiri,
  kodiveriDam,
];

export const placeBySlug = new Map(places.map((place) => [place.slug, place]));
