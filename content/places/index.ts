import { siruvani } from './siruvani';
import { aliyar } from './aliyar';
import { masani } from './masani';
import { puthuthottam } from './puthuthottam';
import { topslip } from './topslip';
import type { PlaceSeed } from '../define';

export const places: PlaceSeed[] = [
  siruvani,
  aliyar,
  masani,
  puthuthottam,
  topslip,
];

export const placeBySlug = new Map(places.map((place) => [place.slug, place]));
