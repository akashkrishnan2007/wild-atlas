import type { Facet } from '@/lib/taxonomy';

/**
 * A probe is deliberately *not* a dossier. It gathers corroborating evidence
 * for a point the catalogue has never published, then shows its work. Nothing
 * returned here may be presented as field-checked access advice.
 */

export type ProbeEvidenceKind =
  | 'OPENSTREETMAP'
  | 'WIKIPEDIA'
  | 'GOVERNMENT'
  | 'CATALOGUE';

export type ProbeEvidence = {
  id: string;
  kind: ProbeEvidenceKind;
  publisher: string;
  title: string;
  url: string;
  /** Short quoted/derived excerpt. Null when the source exposed only a title. */
  snippet: string | null;
  retrievedAt: string;
  license: string | null;
  official: boolean;
  /** Metres from the probed point, when the source gives a location. */
  distanceM: number | null;
  match: 'NAME' | 'NEARBY' | 'CONTEXT';
};

export type ProbeSourceStatus = {
  id: string;
  label: string;
  ok: boolean;
  ms: number;
  evidence: number;
  note?: string;
};

export type ProbeCandidate = {
  name: string;
  lat: number;
  lon: number;
  category: string | null;
  summary: string | null;
  facets: Facet[];
  confidence: 'UNVERIFIED' | 'CORROBORATED';
  /** A source-backed access clue, never a verified gate time. */
  accessHint: string | null;
  matchedDossier: {
    slug: string;
    name: string;
    distanceM: number;
  } | null;
  nearestTown: {
    slug: string;
    name: string;
    distanceKm: number;
  } | null;
};

export type ProbeRegion = {
  inRegion: boolean;
  district: string | null;
  state: string | null;
  country: string | null;
  displayName: string | null;
};

export type ProbeResponse = {
  point: { lat: number; lon: number };
  region: ProbeRegion;
  candidate: ProbeCandidate | null;
  evidence: ProbeEvidence[];
  sources: ProbeSourceStatus[];
  warnings: string[];
  generatedAt: string;
};

export type ProbeInput = {
  lat: number;
  lon: number;
  name?: string | null;
};
