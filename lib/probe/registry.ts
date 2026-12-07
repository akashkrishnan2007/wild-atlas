import type { Facet } from '@/lib/taxonomy';

/**
 * Curated provenance registry.
 *
 * These are pages we have actually fetched and read. A registry entry is not a
 * claim that the page is complete; it is a stable, citeable source with a
 * retrieval date. Rows with coordinates let the probe match a pin to an
 * official page without searching the open web at request time.
 */
export type OfficialSource = {
  id: string;
  title: string;
  url: string;
  publisher: string;
  /** `government` is a state/district/reserve authority; `tourism-board` is a DMO. */
  authority: 'government' | 'tourism-board';
  retrievedAt: string;
  /** Match tokens, lower-cased. */
  matchNames: string[];
  /** Approximate access-point coordinates, when the page describes a place. */
  point: { lat: number; lon: number } | null;
  /** 0–1 confidence that the point is a usable access proxy, not a site centre. */
  pointConfidence: number;
  facets: Facet[];
  notes: string;
  /**
   * Case-insensitive phrases that must survive HTML extraction for a live
   * check to pass. These are deliberately broad page-identity markers, not
   * claims that every sentence is current.
   */
  expectedMarkers: string[];
};

export const OFFICIAL_SOURCES: readonly OfficialSource[] = [
  {
    id: 'cbe-places-of-interest',
    title: 'Coimbatore District — Places of Interest',
    url: 'https://coimbatore.nic.in/places-of-interest/',
    publisher: 'Coimbatore District Administration',
    authority: 'government',
    retrievedAt: '2026-12-06',
    matchNames: ['coimbatore', 'siruvani', 'kovai kutralam', 'valparai', 'aliyar', 'monkey falls', 'topslip'],
    point: null,
    pointConfidence: 0,
    facets: ['NATURE', 'WATER', 'SACRED', 'HERITAGE'],
    notes: 'Official district list of tourist places. Useful as a discovery list, not for gate timings.',
    expectedMarkers: ['Places of Interest', 'Siruvani'],
  },
  {
    id: 'cbe-aliyar-dam',
    title: 'Aliyar Dam — Coimbatore District',
    url: 'https://coimbatore.nic.in/tourist-place/aliyar-dam/',
    publisher: 'Coimbatore District Administration',
    authority: 'government',
    retrievedAt: '2026-12-06',
    matchNames: ['aliyar dam', 'aliyar'],
    point: { lat: 10.4778, lon: 76.9602 },
    pointConfidence: 0.55,
    facets: ['WATER', 'NATURE'],
    notes: 'District page describes the dam, park and boating; distances are road distances from Coimbatore.',
    expectedMarkers: ['Aliyar Dam', 'Pollachi'],
  },
  {
    id: 'cbe-monkey-falls',
    title: 'Kaviyaruvi (Monkey Falls) — Coimbatore District',
    url: 'https://coimbatore.nic.in/tourist-place/kavi-aruvi-monkey-falls/',
    publisher: 'Coimbatore District Administration',
    authority: 'government',
    retrievedAt: '2026-12-06',
    matchNames: ['monkey falls', 'kaviyaruvi', 'kavi aruvi'],
    point: { lat: 10.5479, lon: 76.9712 },
    pointConfidence: 0.55,
    facets: ['WATER', 'NATURE'],
    notes: 'District page for the falls on the Aliyar–Valparai road.',
    expectedMarkers: ['Kavi Aruvi', 'Monkey Falls'],
  },
  {
    id: 'cbe-kovai-kutralam',
    title: 'Kovai Kutralam — Coimbatore District',
    url: 'https://coimbatore.nic.in/tourist-place/kovai-coutralam/',
    publisher: 'Coimbatore District Administration',
    authority: 'government',
    retrievedAt: '2026-12-06',
    matchNames: ['kovai kutralam', 'kovai kutralum', 'siruvani hills'],
    point: { lat: 10.9481, lon: 76.7012 },
    pointConfidence: 0.4,
    facets: ['WATER', 'NATURE'],
    notes: 'District page places the falls in the Siruvani hill ranges.',
    expectedMarkers: ['Kovai Kutralam', 'Siruvani'],
  },
  {
    id: 'cbe-valparai',
    title: 'Valparai Hill Station — Coimbatore District',
    url: 'https://coimbatore.nic.in/tourist-place/valparai-hill-station/',
    publisher: 'Coimbatore District Administration',
    authority: 'government',
    retrievedAt: '2026-12-06',
    matchNames: ['valparai'],
    point: { lat: 10.3269, lon: 76.9608 },
    pointConfidence: 0.5,
    facets: ['NATURE'],
    notes: 'District page lists bus access and road distances from Coimbatore, Pollachi and Palani.',
    expectedMarkers: ['Valparai', 'Coimbatore'],
  },
  {
    id: 'cbe-maruthamalai',
    title: 'Arulmigu Subramaniaswamy Temple, Maruthamalai',
    url: 'https://coimbatore.nic.in/tourist-place/arulmigu-subramaniaswamy-temple-maruthamalai/',
    publisher: 'Coimbatore District Administration',
    authority: 'government',
    retrievedAt: '2026-12-06',
    matchNames: ['maruthamalai', 'marudhamalai', 'subramaniaswamy'],
    point: { lat: 11.045, lon: 76.855 },
    pointConfidence: 0.35,
    facets: ['SACRED', 'NATURE'],
    notes: 'District page publishes darshan timings, phone number and road distances. Temple coordinates are approximate.',
    expectedMarkers: ['Maruthamalai', 'Subramaniaswamy'],
  },
  {
    id: 'atr-places-to-visit',
    title: 'Anamalai Tiger Reserve — Places to Visit',
    url: 'https://atrpollachi.org/places-to-visit/',
    publisher: 'Anamalai Tiger Reserve',
    authority: 'government',
    retrievedAt: '2026-12-06',
    matchNames: ['monkey falls', 'aliyar', 'valparai', 'topslip', 'anamalai'],
    point: null,
    pointConfidence: 0,
    facets: ['NATURE', 'WATER'],
    notes: 'Official reserve page for Monkey Falls, Aliyar, Valparai and Topslip. Check the reserve for current safari rules.',
    expectedMarkers: ['Places to Visit', 'Topslip'],
  },
  {
    id: 'atr-topslip',
    title: 'Topslip — Anamalai Tiger Reserve',
    url: 'https://atrpollachi.org/topslip/',
    publisher: 'Anamalai Tiger Reserve',
    authority: 'government',
    retrievedAt: '2026-12-06',
    matchNames: ['topslip', 'anamalai', 'pollachi'],
    point: { lat: 10.4281, lon: 76.8588 },
    pointConfidence: 0.5,
    facets: ['NATURE'],
    notes: 'Reserve page for the Topslip tourism zone and accommodation.',
    expectedMarkers: ['Topslip', 'Anamalai'],
  },
  {
    id: 'tn-tourism-valparai',
    title: 'Valparai Hill Station — Tamil Nadu Tourism',
    url: 'https://www.tamilnadutourism.tn.gov.in/destinations/valparai-hill-station',
    publisher: 'Tamil Nadu Tourism Department',
    authority: 'tourism-board',
    retrievedAt: '2026-12-06',
    matchNames: ['valparai'],
    point: { lat: 10.3269, lon: 76.9608 },
    pointConfidence: 0.5,
    facets: ['NATURE'],
    notes: 'State tourism board destination page; scenic overview rather than access rules.',
    expectedMarkers: ['Valparai', 'Coimbatore'],
  },
  {
    id: 'tn-forest-tiger-reserves',
    title: 'Tiger Reserves — Tamil Nadu Forest Department',
    url: 'https://www.forests.tn.gov.in/pages/view/TigerReserve',
    publisher: 'Tamil Nadu Forest Department',
    authority: 'government',
    retrievedAt: '2026-12-06',
    matchNames: ['anamalai', 'topslip', 'tiger reserve'],
    point: null,
    pointConfidence: 0,
    facets: ['NATURE'],
    notes: 'Department overview of Tamil Nadu tiger reserves, including Anamalai.',
    expectedMarkers: ['Tiger Reserve', 'Anamalai'],
  },
];

export const sourcesNear = (
  lat: number,
  lon: number,
  radiusKm: number,
): Array<OfficialSource & { distanceKm: number }> =>
  OFFICIAL_SOURCES.flatMap((source) => {
    if (!source.point) return [];
    const dLat = (source.point.lat - lat) * 111.32;
    const dLon = (source.point.lon - lon) * 111.32 * Math.cos((lat * Math.PI) / 180);
    const distanceKm = Math.sqrt(dLat * dLat + dLon * dLon);
    return distanceKm <= radiusKm ? [{ ...source, distanceKm }] : [];
  }).sort((a, b) => a.distanceKm - b.distanceKm);

export const sourcesMatchingName = (name: string): OfficialSource[] => {
  const haystack = ` ${name.toLowerCase().replace(/[^a-z0-9\u0b80-\u0bff ]+/g, ' ').replace(/\s+/g, ' ')} `;
  return OFFICIAL_SOURCES.filter((source) =>
    source.matchNames.some((token) => token.length >= 4 && haystack.includes(token)),
  );
};
