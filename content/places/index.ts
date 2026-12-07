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
import { vaidehiFalls } from './vaidehi-falls';
import { cholayarDam } from './cholayar-dam';
import { parambikulamDam } from './parambikulam-dam';
import { pilloorDam } from './pilloor-dam';
import { siruvaniDam } from './siruvani-dam';
import { indiraGandhiSanctuary } from './indira-gandhi-sanctuary';
import { salimAliCentre } from './salim-ali-centre';
import { maruthamalaiTemple } from './maruthamalai-temple';
import { eachanariTemple } from './eachanari-vinayagar-temple';
import { perurTemple } from './perur-patteswarar-temple';
import { baralikkadu } from './baralikkadu-eco-tourism';
import { chinnakallarFalls } from './chinnakallar-falls';
import { nallamudiViewpoint } from './nallamudi-viewpoint';
import { amaravathiReservoir } from './amaravathi-reservoir';
import { anamalai } from './anamalai';
import { vellingiri } from './vellingiri-andavar-temple';
import { kadamparaiPowerHouse } from './kadamparai-power-house';
import { nilgiriBiospherePark } from './nilgiri-biosphere-nature-park';
import { ishayogaCentre } from './ishayoga-centre-adhiyogi';
import { semmozhiPoonga } from './semmozhi-poonga';
import { botanicalGardenTNAU } from './botanical-garden-tnau';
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
  vaidehiFalls,
  cholayarDam,
  parambikulamDam,
  pilloorDam,
  siruvaniDam,
  indiraGandhiSanctuary,
  salimAliCentre,
  maruthamalaiTemple,
  eachanariTemple,
  perurTemple,
  baralikkadu,
  chinnakallarFalls,
  nallamudiViewpoint,
  amaravathiReservoir,
  anamalai,
  vellingiri,
  kadamparaiPowerHouse,
  nilgiriBiospherePark,
  ishayogaCentre,
  semmozhiPoonga,
  botanicalGardenTNAU,
];

export const placeBySlug = new Map(places.map((place) => [place.slug, place]));