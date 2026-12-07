import { cached, TTL } from '@/lib/cache';
import { inRegion } from '@/lib/geo';
import type { Facet } from '@/lib/taxonomy';
import { dossierEvidence, findNearestDossier, findNearestTown } from './catalogue';
import { governmentEvidence } from './adapters/government';
import { osmEvidence, overpassNearby, reverseGeocode } from './adapters/osm';
import { nearbyWikipedia, wikipediaEvidence } from './adapters/wikipedia';
import type {
  ProbeCandidate,
  ProbeEvidence,
  ProbeInput,
  ProbeResponse,
  ProbeSourceStatus,
} from './types';

const PROBE_TTL = 6 * 60 * 60 * 1000;

const FACET_RULES: Array<{ terms: string[]; facets: Facet[] }> = [
  { terms: ['waterfall', 'falls', 'aruv', 'அருவி', 'நீர்வீழ்ச்சி'], facets: ['WATER', 'NATURE'] },
  { terms: ['dam', 'reservoir', 'lake', 'அணை', 'ஏரி'], facets: ['WATER'] },
  { terms: ['river', 'stream', 'ஆறு', 'ஓடை'], facets: ['WATER', 'NATURE'] },
  { terms: ['temple', 'kovil', 'koil', 'shrine', 'amman', 'murugan', 'கோயில்', 'கோவில்'], facets: ['SACRED'] },
  { terms: ['church', 'mosque', 'தேவாலயம்', 'மசூதி'], facets: ['SACRED'] },
  { terms: ['museum', 'fort', 'palace', 'monument', 'memorial', 'அருங்காட்சியகம்', 'கோட்டை'], facets: ['HERITAGE'] },
  { terms: ['forest', 'wildlife', 'sanctuary', 'national park', 'காடு', 'வனம்'], facets: ['NATURE'] },
  { terms: ['hill', 'peak', 'viewpoint', 'view point', 'valley', 'ghat', 'மலை'], facets: ['NATURE'] },
  { terms: ['trek', 'trail', 'hike', 'camp', 'மலையேற்றம்'], facets: ['NATURE'] },
  { terms: ['tea', 'estate', 'plantation', 'தேயிலை'], facets: ['NATURE'] },
  { terms: ['park', 'garden', 'பூங்கா'], facets: ['NATURE'] },
];

const facetsFor = (name: string, tags: Record<string, string>): Facet[] => {
  const haystack = `${name} ${Object.values(tags).join(' ')}`.toLowerCase();
  const facets = new Set<Facet>();
  for (const rule of FACET_RULES) {
    if (rule.terms.some((term) => haystack.includes(term.toLowerCase()))) {
      for (const facet of rule.facets) facets.add(facet);
    }
  }
  if (tags.tourism === 'museum') facets.add('HERITAGE');
  if (tags.amenity === 'place_of_worship') facets.add('SACRED');
  if (tags.natural || tags.leisure === 'park' || tags.tourism === 'attraction') {
    facets.add('NATURE');
  }
  return [...facets];
};

const categoryFor = (tags: Record<string, string>): string | null => {
  const raw =
    tags.tourism ??
    tags.historic ??
    tags.natural ??
    tags.waterway ??
    tags.leisure ??
    tags.amenity;
  if (!raw) return null;
  return raw.replace(/_/g, ' ');
};

const accessHintFor = (evidence: ProbeEvidence[]): string | null => {
  // An access clue must belong to *this* point. A district page for a place
  // 2 km away cannot lend its gate timings to an unnamed pin.
  const relevant = evidence.filter(
    (entry) =>
      entry.official &&
      entry.match === 'NAME' &&
      (entry.distanceM === null || entry.distanceM <= 750),
  );
  const gov = relevant.find(
    (entry) =>
      entry.snippet &&
      /\b(timing|timings|permit|gate|closed|opening|open|darshan|hour|safari|entry)\b/i.test(
        entry.snippet,
      ),
  );
  if (gov?.snippet) return `${gov.publisher}: ${gov.snippet}`;

  const osm = evidence.find(
    (entry) => entry.kind === 'OPENSTREETMAP' && /hours|access|fee/i.test(entry.snippet ?? ''),
  );
  if (osm?.snippet) return `OpenStreetMap tags: ${osm.snippet}`;
  return null;
};

const confidenceFor = (evidence: ProbeEvidence[]): ProbeCandidate['confidence'] => {
  const kinds = new Set(
    evidence
      .filter((entry) => entry.kind !== 'CATALOGUE')
      .map((entry) => entry.kind),
  );
  return kinds.size >= 2 ? 'CORROBORATED' : 'UNVERIFIED';
};

const summaryFor = (
  name: string,
  evidence: ProbeEvidence[],
): string | null => {
  const wiki = evidence.find((entry) => entry.kind === 'WIKIPEDIA' && entry.snippet);
  if (wiki?.snippet) return wiki.snippet;
  const gov = evidence.find((entry) => entry.official && entry.snippet);
  if (gov?.snippet) return gov.snippet;
  const osm = evidence.find((entry) => entry.kind === 'OPENSTREETMAP' && entry.snippet);
  if (osm?.snippet) return `${name} — ${osm.snippet}`;
  return null;
};

const dedupe = (evidence: ProbeEvidence[]): ProbeEvidence[] => {
  const seen = new Set<string>();
  return evidence.filter((entry) => {
    const key = `${entry.kind}:${entry.url.replace(/\/$/, '')}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

const toStatus = (
  id: string,
  label: string,
  started: number,
  evidence: ProbeEvidence[],
  note?: string,
): ProbeSourceStatus => ({
  id,
  label,
  ok: evidence.length > 0,
  ms: Date.now() - started,
  evidence: evidence.length,
  note,
});

export const runProbe = async (input: ProbeInput): Promise<ProbeResponse> => {
  const lat = Math.round(input.lat * 10_000) / 10_000;
  const lon = Math.round(input.lon * 10_000) / 10_000;
  const suppliedName = input.name?.trim() || null;
  const key = `probe:${lat}:${lon}:${(suppliedName ?? '').toLowerCase().slice(0, 40)}`;

  return cached(key, Math.max(TTL.dossier, PROBE_TTL), async () => {
    const warnings: string[] = [];
    const regionHit = inRegion(lat, lon);

    const osmStarted = Date.now();
    const wikiStarted = Date.now();
    const govStarted = Date.now();

    const [context, pois, wikiHits, dossier, town] = await Promise.all([
      reverseGeocode(lat, lon).catch(() => null),
      overpassNearby(lat, lon, 400).catch(() => []),
      nearbyWikipedia(lat, lon).catch(() => []),
      findNearestDossier(lat, lon, suppliedName).catch(() => null),
      findNearestTown(lat, lon).catch(() => null),
    ]);

    if (!regionHit) {
      warnings.push(
        'Outside the Coimbatore 60 km perimeter. Wild Atlas returns evidence for context, but will not publish a dossier here.',
      );
    }

    const nearestPoi = pois[0] ?? null;
    const nearestWiki = wikiHits[0] ?? null;
    const name =
      suppliedName ||
      (nearestPoi && nearestPoi.distanceM <= 250 ? nearestPoi.name : null) ||
      (nearestWiki && nearestWiki.distanceM <= 2_000 ? nearestWiki.title : null) ||
      context?.primaryName ||
      (town ? `Pinned point near ${town.name}` : 'Pinned point');

    const govStartedAfterName = Date.now();
    const government = await governmentEvidence(lat, lon, name).catch(() => ({
      evidence: [] as ProbeEvidence[],
      attempts: 0,
      failures: 1,
    }));

    const osmEvidenceList = pois
      .filter((poi) => poi.distanceM <= 500)
      .slice(0, 2)
      .map((poi) => osmEvidence(poi, suppliedName));
    const wikiEvidenceList = wikiHits
      .filter((hit) => hit.distanceM <= 12_000)
      .slice(0, 2)
      .map(wikipediaEvidence);
    const dossierEvidenceList = dossier ? [dossierEvidence(dossier)] : [];

    const evidence = dedupe([
      ...government.evidence,
      ...wikiEvidenceList,
      ...osmEvidenceList,
      ...dossierEvidenceList,
    ]);

    if (nearestPoi && nearestPoi.distanceM > 250) {
      warnings.push(
        `The nearest named OpenStreetMap feature is ${nearestPoi.name} (${nearestPoi.distanceM} m away), so the pin may sit at an access road, not the site itself.`,
      );
    }
    if (government.evidence.length === 0) {
      warnings.push('No official district, reserve or tourism-board page matched this point.');
    }
    if (!context) {
      warnings.push('Reverse geocoding was unavailable; administrative context is unknown.');
    }
    if (evidence.length === 0) {
      warnings.push('No source returned usable evidence. Treat this as an empty lead, not a place.');
    }
    warnings.push(
      'This is a discovery lead. Gate times, permits and last-mile conditions are not verified for this point.',
    );

    const candidate: ProbeCandidate = {
      name,
      lat,
      lon,
      category: nearestPoi ? categoryFor(nearestPoi.tags) : null,
      summary: summaryFor(name, evidence),
      facets: nearestPoi
        ? facetsFor(name, nearestPoi.tags)
        : facetsFor(name, {}),
      confidence: confidenceFor(evidence),
      accessHint: accessHintFor(evidence),
      matchedDossier: dossier,
      nearestTown: town,
    };

    const sources: ProbeSourceStatus[] = [
      {
        id: 'osrm-osm',
        label: 'OpenStreetMap / Nominatim',
        ok: Boolean(context) || pois.length > 0,
        ms: Date.now() - osmStarted,
        evidence: osmEvidenceList.length,
        note: context?.displayName ?? undefined,
      },
      toStatus('wikipedia', 'Wikipedia (EN + TA)', wikiStarted, wikiEvidenceList.length ? wikiEvidenceList : []),
      {
        ...toStatus('government', 'Official district / reserve pages', govStarted, government.evidence),
        ms: Date.now() - govStartedAfterName,
        note:
          government.failures > 0
            ? `${government.failures} official request(s) failed or timed out`
            : undefined,
      },
      {
        id: 'catalogue',
        label: 'Wild Atlas catalogue',
        ok: Boolean(dossier),
        ms: 0,
        evidence: dossierEvidenceList.length,
        note: dossier ? `${dossier.name} (${dossier.distanceM} m)` : 'No published dossier within 2.5 km',
      },
    ];

    return {
      point: { lat, lon },
      region: {
        inRegion: regionHit,
        district: context?.district ?? null,
        state: context?.state ?? null,
        country: context?.country ?? null,
        displayName: context?.displayName ?? null,
      },
      candidate: evidence.length > 0 || regionHit ? candidate : null,
      evidence,
      sources,
      warnings,
      generatedAt: new Date().toISOString(),
    };
  });
};
