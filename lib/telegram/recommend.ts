import type { Facet } from '@/lib/taxonomy';
import type { PlaceCard } from '@/lib/types';

export type RecommendationCandidate = PlaceCard & {
  id: string;
  distanceM: number;
  obscurityScore: number;
  narrativeScore: number;
  risingScore: number;
};

export type RecommendationPreferences = {
  facets: Facet[];
  radiusM: number;
};

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

export const scoreCandidate = (
  candidate: RecommendationCandidate,
  preferences: RecommendationPreferences,
): number => {
  const proximity = 1 - clamp01(candidate.distanceM / Math.max(1, preferences.radiusM));
  const preference =
    preferences.facets.length === 0
      ? 0.5
      : preferences.facets.filter((facet) => candidate.facets.includes(facet)).length /
        preferences.facets.length;

  return (
    0.3 * proximity +
    0.2 * clamp01(candidate.obscurityScore) +
    0.15 * clamp01(candidate.narrativeScore) +
    0.15 * clamp01(candidate.risingScore) +
    0.2 * clamp01(preference)
  );
};

export const selectTopCandidates = (
  candidates: RecommendationCandidate[],
  preferences: RecommendationPreferences,
  limit = 3,
): Array<RecommendationCandidate & { score: number }> =>
  candidates
    .map((candidate) => ({ ...candidate, score: scoreCandidate(candidate, preferences) }))
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (a.distanceM !== b.distanceM) return a.distanceM - b.distanceM;
      return b.lastVerifiedAt.localeCompare(a.lastVerifiedAt);
    })
    .slice(0, Math.max(1, limit));
