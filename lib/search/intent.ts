import type { Facet, Signal } from '@/lib/taxonomy';
import type { SearchIntent } from '@/lib/types';
import {
  containsPhrase,
  normalize,
  removePhrase,
  removeStopwords,
  SYNONYMS,
} from './synonyms';

export type SearchCatalog = {
  places: Array<{
    slug: string;
    nameEn: string;
    nameTa: string;
    variants: string[];
  }>;
  towns: Array<{
    slug: string;
    nameEn: string;
    nameTa: string;
  }>;
};

const unique = <T>(values: T[]): T[] => [...new Set(values)];

export const parseIntent = (raw: string, catalog: SearchCatalog): SearchIntent => {
  const normalized = normalize(raw);
  let working = normalized;

  const facets: Facet[] = [];
  const signals: Signal[] = [];
  let townHint: string | null = null;
  let placeHint: string | null = null;

  const placeCandidates = catalog.places
    .flatMap((place) =>
      [place.nameEn, place.nameTa, ...place.variants]
        .map((name) => ({ phrase: normalize(name), slug: place.slug }))
        .filter((candidate) => candidate.phrase.length > 0),
    )
    .sort((a, b) => b.phrase.length - a.phrase.length);

  for (const candidate of placeCandidates) {
    if (!containsPhrase(working, candidate.phrase)) continue;
    if (!placeHint) placeHint = candidate.slug;
    working = removePhrase(working, candidate.phrase);
  }

  const townCandidates = catalog.towns
    .flatMap((town) =>
      [town.nameEn, town.nameTa]
        .map((name) => ({ phrase: normalize(name), slug: town.slug }))
        .filter((candidate) => candidate.phrase.length > 0),
    )
    .sort((a, b) => b.phrase.length - a.phrase.length);

  for (const candidate of townCandidates) {
    if (!containsPhrase(working, candidate.phrase)) continue;
    if (!townHint) townHint = candidate.slug;
    working = removePhrase(working, candidate.phrase);
  }

  const synonymCandidates = SYNONYMS.flatMap((synonym) =>
    synonym.terms.map((term) => ({
      phrase: normalize(term),
      facet: synonym.facet,
      signal: synonym.signal,
    })),
  )
    .filter((candidate) => candidate.phrase.length > 0)
    .sort((a, b) => b.phrase.length - a.phrase.length);

  for (const candidate of synonymCandidates) {
    if (!containsPhrase(working, candidate.phrase)) continue;
    if (candidate.facet) facets.push(candidate.facet);
    if (candidate.signal) signals.push(candidate.signal);
    working = removePhrase(working, candidate.phrase);
  }

  const freeText = removeStopwords(normalize(working));
  const keywords = unique(
    removeStopwords(normalized)
      .split(' ')
      .filter((tok) => tok.length >= 2),
  );

  return {
    raw,
    facets: unique(facets),
    signals: unique(signals),
    townHint,
    placeHint,
    freeText,
    keywords,
  };
};
