import { layers, namedFlavor } from '@protomaps/basemaps';
import type { StyleSpecification } from 'maplibre-gl';

export type MapVariant = 'survey' | 'contour';

export type BasemapConfig = {
  /** R2/HTTP URL for a PMTiles extract. Empty means the raster fallback. */
  pmtilesUrl?: string | null;
  /** Protomaps font and sprite bundle. */
  assetsUrl?: string | null;
  variant?: MapVariant;
  /** Used to turn a relative PMTiles path into an absolute one in the browser. */
  origin?: string;
};

export type BasemapResult = {
  kind: 'pmtiles' | 'osm-raster';
  style: StyleSpecification;
};

const DEFAULT_MAP_ASSETS = 'https://protomaps.github.io/basemaps-assets';
const OSM_ATTRIBUTION =
  '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const PROTOMAPS_ATTRIBUTION =
  '© <a href="https://protomaps.com">Protomaps</a> · ' + OSM_ATTRIBUTION;

export const mapAssetsBase = (value?: string | null): string =>
  (value?.trim() || DEFAULT_MAP_ASSETS).replace(/\/$/, '');

/**
 * PMTiles needs a protocol-qualified URL (`pmtiles://https://…`). Accept the
 * common forms so an environment value can be copied from R2 unchanged.
 */
export const toPmtilesProtocolUrl = (value: string, origin?: string): string => {
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('pmtiles://')) return trimmed;
  if (/^https?:\/\//i.test(trimmed)) return `pmtiles://${trimmed}`;
  if (trimmed.startsWith('//')) return `pmtiles://https:${trimmed}`;

  const base = origin?.replace(/\/$/, '');
  if (trimmed.startsWith('/') && base) return `pmtiles://${base}${trimmed}`;
  return `pmtiles://${trimmed.replace(/^\.\//, '')}`;
};

const rasterStyle = (variant: MapVariant): StyleSpecification => ({
  version: 8,
  name: 'Wild Atlas · OSM raster fallback',
  sources: {
    osm: {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      attribution: OSM_ATTRIBUTION,
      maxzoom: 19,
    },
  },
  layers: [
    {
      id: 'osm-basemap',
      type: 'raster',
      source: 'osm',
      minzoom: 0,
      maxzoom: 19,
      paint:
        variant === 'contour'
          ? {
              'raster-saturation': -0.88,
              'raster-contrast': -0.1,
              'raster-opacity': 0.52,
            }
          : {
              'raster-saturation': -0.55,
              'raster-contrast': -0.06,
              'raster-brightness-min': 0.06,
              'raster-opacity': 0.88,
            },
    },
  ],
});

const vectorStyle = (
  pmtilesUrl: string,
  assetsUrl: string,
  variant: MapVariant,
): StyleSpecification => {
  const flavorName = variant === 'contour' ? 'grayscale' : 'light';
  const flavor = namedFlavor(flavorName);
  return {
    version: 8,
    name: `Wild Atlas · PMTiles ${flavorName}`,
    glyphs: `${assetsUrl}/fonts/{fontstack}/{range}.pbf`,
    sprite: `${assetsUrl}/sprites/v4/light`,
    sources: {
      protomaps: {
        type: 'vector',
        url: pmtilesUrl,
        attribution: PROTOMAPS_ATTRIBUTION,
      },
    },
    layers: layers('protomaps', flavor, { lang: 'en' }),
  } as StyleSpecification;
};

/**
 * Builds the map style once. If a PMTiles URL is configured the map reads the
 * self-hosted vector extract; otherwise it falls back to the OSM raster layer
 * so local development and a fresh clone still show a usable atlas.
 */
export const createBasemapStyle = (config: BasemapConfig = {}): BasemapResult => {
  const variant = config.variant ?? 'survey';
  const pmtiles = config.pmtilesUrl?.trim();
  if (!pmtiles) {
    return { kind: 'osm-raster', style: rasterStyle(variant) };
  }

  return {
    kind: 'pmtiles',
    style: vectorStyle(
      toPmtilesProtocolUrl(pmtiles, config.origin),
      mapAssetsBase(config.assetsUrl),
      variant,
    ),
  };
};
