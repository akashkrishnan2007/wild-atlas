import { env } from '@/lib/env';
import { haversineMeters } from '@/lib/geo';
import { probeFetch, readJson } from '../http';
import type { ProbeEvidence } from '../types';

type NominatimResponse = {
  display_name?: string;
  name?: string;
  address?: Record<string, string>;
};

export type OsmContext = {
  displayName: string | null;
  district: string | null;
  state: string | null;
  country: string | null;
  primaryName: string | null;
};

export type OsmPoi = {
  id: string;
  name: string;
  lat: number;
  lon: number;
  category: string | null;
  tags: Record<string, string>;
  distanceM: number;
};

type OverpassElement = {
  id: number;
  type: 'node' | 'way' | 'relation';
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

type OverpassResponse = { elements?: OverpassElement[] };

export const reverseGeocode = async (lat: number, lon: number): Promise<OsmContext> => {
  const url = `${env.NOMINATIM_URL}/reverse?format=jsonv2&lat=${lat}&lon=${lon}&zoom=16&addressdetails=1`;
  try {
    const data = await readJson<NominatimResponse>(url);
    const address = data.address ?? {};
    return {
      displayName: data.display_name ?? null,
      district: address.state_district ?? address.county ?? address.city_district ?? null,
      state: address.state ?? null,
      country: address.country ?? null,
      primaryName:
        address.tourism ??
        address.natural ??
        address.leisure ??
        address.amenity ??
        address.historic ??
        null,
    };
  } catch {
    return { displayName: null, district: null, state: null, country: null, primaryName: null };
  }
};

const OVERPASS_ENDPOINTS = ['https://overpass-api.de/api/interpreter'] as const;

const overpassQuery = (lat: number, lon: number, radiusM: number): string => `
[out:json][timeout:12];
(
  nwr(around:${radiusM},${lat},${lon})["name"]["tourism"];
  nwr(around:${radiusM},${lat},${lon})["name"]["historic"];
  nwr(around:${radiusM},${lat},${lon})["name"]["natural"];
  nwr(around:${radiusM},${lat},${lon})["name"]["waterway"];
  nwr(around:${radiusM},${lat},${lon})["name"]["leisure"="park"];
  nwr(around:${radiusM},${lat},${lon})["name"]["amenity"="place_of_worship"];
);
out center 40;
`.trim();

const categoryOf = (tags: Record<string, string>): string | null =>
  tags.tourism ??
  tags.historic ??
  tags.natural ??
  tags.waterway ??
  tags.leisure ??
  tags.amenity ??
  null;

const isInteresting = (tags: Record<string, string>): boolean =>
  Boolean(
    tags.tourism ||
      tags.historic ||
      tags.natural ||
      tags.waterway === 'waterfall' ||
      tags.leisure === 'park' ||
      tags.amenity === 'place_of_worship',
  );

const toPoi = (
  lat: number,
  lon: number,
  id: string,
  name: string,
  point: { lat: number; lon: number },
  tags: Record<string, string>,
): OsmPoi => ({
  id,
  name,
  lat: point.lat,
  lon: point.lon,
  category: categoryOf(tags),
  tags,
  distanceM: Math.round(haversineMeters({ lat, lon }, point)),
});

const fromOverpass = (json: OverpassResponse, lat: number, lon: number): OsmPoi[] =>
  (json.elements ?? []).flatMap((element): OsmPoi[] => {
    const tags = element.tags ?? {};
    const name = tags.name?.trim();
    const centre = element.center ?? { lat: element.lat, lon: element.lon };
    if (!name || typeof centre.lat !== 'number' || typeof centre.lon !== 'number') return [];
    if (!isInteresting(tags)) return [];
    return [toPoi(lat, lon, `${element.type}/${element.id}`, name, centre as { lat: number; lon: number }, tags)];
  });

/** Reads the small subset of OSM XML the map endpoint returns. */
export const parseOsmXml = (xml: string, lat: number, lon: number): OsmPoi[] => {
  const nodePoints = new Map<string, { lat: number; lon: number }>();
  const pois: OsmPoi[] = [];

  const tagsFrom = (block: string): Record<string, string> => {
    const tags: Record<string, string> = {};
    for (const match of block.matchAll(/<tag\s+k="([^"]+)"\s+v="([^"]*)"\s*\/>/g)) {
      tags[match[1]] = match[2];
    }
    return tags;
  };

  // First pass: every node coordinate, including the untagged self-closing
  // nodes that ways reference for geometry.
  for (const match of xml.matchAll(/<node\b([^>]*?)\/?>/g)) {
    const attrs = match[1];
    const id = attrs.match(/\bid="([^"]+)"/)?.[1];
    const nodeLat = Number(attrs.match(/\blat="([^"]+)"/)?.[1]);
    const nodeLon = Number(attrs.match(/\blon="([^"]+)"/)?.[1]);
    if (!id || !Number.isFinite(nodeLat) || !Number.isFinite(nodeLon)) continue;
    nodePoints.set(id, { lat: nodeLat, lon: nodeLon });
  }

  // Second pass: only nodes with children can carry tags.
  for (const match of xml.matchAll(/<node\b([^>]*?)(?<!\/)>([\s\S]*?)<\/node>/g)) {
    const attrs = match[1];
    const id = attrs.match(/\bid="([^"]+)"/)?.[1];
    const point = id ? nodePoints.get(id) : undefined;
    if (!id || !point) continue;

    const tags = tagsFrom(match[2]);
    const name = tags.name?.trim();
    if (!name || !isInteresting(tags)) continue;
    pois.push(toPoi(lat, lon, `node/${id}`, name, point, tags));
  }

  for (const match of xml.matchAll(/<way\b([^>]*?)(?<!\/)>([\s\S]*?)<\/way>/g)) {
    const attrs = match[1];
    const block = match[2];
    const id = attrs.match(/\bid="([^"]+)"/)?.[1];
    if (!id) continue;

    const tags = tagsFrom(block);
    const name = tags.name?.trim();
    if (!name || !isInteresting(tags)) continue;

    const refs = [...block.matchAll(/<nd\s+ref="([^"]+)"\s*\/>/g)].flatMap((ref) => {
      const point = nodePoints.get(ref[1]);
      return point ? [point] : [];
    });
    if (refs.length === 0) continue;

    const centre = {
      lat: refs.reduce((sum, point) => sum + point.lat, 0) / refs.length,
      lon: refs.reduce((sum, point) => sum + point.lon, 0) / refs.length,
    };
    pois.push(toPoi(lat, lon, `way/${id}`, name, centre, tags));
  }

  return pois;
};

/**
 * The public OSM map endpoint is a slower, smaller-radius fallback used when
 * Overpass is overloaded. It is bounded to a 2 km box so we never make the API
 * render half a district for a single pin.
 */
const osmMapNearby = async (lat: number, lon: number, radiusM: number): Promise<OsmPoi[]> => {
  const bounded = Math.min(radiusM, 2_000);
  const dLat = bounded / 111_320;
  const dLon = bounded / (111_320 * Math.cos((lat * Math.PI) / 180));
  const bbox = [lon - dLon, lat - dLat, lon + dLon, lat + dLat]
    .map((value) => value.toFixed(6))
    .join(',');
  const url = `https://api.openstreetmap.org/api/0.6/map?bbox=${bbox}`;
  const response = await probeFetch(
    url,
    { headers: { accept: 'application/xml,text/xml;q=0.9,*/*;q=0.8' } },
    12_000,
  );
  if (!response.ok) throw new Error(`OSM map API HTTP ${response.status}`);
  return parseOsmXml(await response.text(), lat, lon);
};

export const overpassNearby = async (
  lat: number,
  lon: number,
  radiusM = 400,
): Promise<OsmPoi[]> => {
  const body = new URLSearchParams({ data: overpassQuery(lat, lon, radiusM) }).toString();

  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const response = await probeFetch(
        endpoint,
        {
          method: 'POST',
          headers: { 'content-type': 'application/x-www-form-urlencoded' },
          body,
        },
        6_000,
      );
      if (!response.ok) continue;
      const json = (await response.json()) as OverpassResponse;
      const pois = fromOverpass(json, lat, lon)
        .filter((poi) => poi.distanceM <= radiusM + 50)
        .sort((a, b) => a.distanceM - b.distanceM)
        .slice(0, 12);
      if (pois.length > 0) return pois;
    } catch {
      // Fall through to the next strategy; an overloaded Overpass is common.
    }
  }

  try {
    return (await osmMapNearby(lat, lon, radiusM))
      .filter((poi) => poi.distanceM <= radiusM + 50)
      .sort((a, b) => a.distanceM - b.distanceM)
      .slice(0, 12);
  } catch {
    return [];
  }
};

export const osmEvidence = (poi: OsmPoi, candidateName?: string | null): ProbeEvidence => {
  const tags = poi.tags;
  const normalize = (value: string): string =>
    value.toLowerCase().replace(/[^a-z0-9\u0b80-\u0bff]+/g, ' ').trim();
  const nameMatch =
    Boolean(candidateName) &&
    (normalize(poi.name).includes(normalize(candidateName ?? '')) ||
      normalize(candidateName ?? '').includes(normalize(poi.name)));
  const details = [
    poi.category,
    tags.height ? `${tags.height} m` : null,
    tags.opening_hours ? `hours ${tags.opening_hours}` : null,
    tags.access ? `access ${tags.access}` : null,
    tags.fee ? `fee ${tags.fee}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return {
    id: `osm-${poi.id}`,
    kind: 'OPENSTREETMAP',
    publisher: 'OpenStreetMap contributors',
    title: poi.name,
    url: `https://www.openstreetmap.org/${poi.id}`,
    snippet: details || null,
    retrievedAt: new Date().toISOString().slice(0, 10),
    license: 'ODbL 1.0',
    official: false,
    distanceM: poi.distanceM,
    match: poi.distanceM <= 150 || nameMatch ? 'NAME' : 'NEARBY',
  };
};
