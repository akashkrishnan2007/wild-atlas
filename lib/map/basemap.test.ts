import { validateStyleMin } from '@maplibre/maplibre-gl-style-spec';
import { describe, expect, it } from 'vitest';
import {
  createBasemapStyle,
  mapAssetsBase,
  toPmtilesProtocolUrl,
} from './basemap';

describe('PMTiles basemap', () => {
  it('falls back to the OSM raster layer when no PMTiles URL is set', () => {
    const { kind, style } = createBasemapStyle({ pmtilesUrl: '' });
    expect(kind).toBe('osm-raster');
    expect(style.sources).toHaveProperty('osm');
    expect(style.layers[0]?.id).toBe('osm-basemap');
  });

  it('builds a vector style from a PMTiles URL', () => {
    const { kind, style } = createBasemapStyle({
      pmtilesUrl: 'https://tiles.example.com/coimbatore.pmtiles',
      assetsUrl: 'https://protomaps.github.io/basemaps-assets/',
    });

    expect(kind).toBe('pmtiles');
    expect(style.sources).toHaveProperty('protomaps');
    expect(style.glyphs).toBe(
      'https://protomaps.github.io/basemaps-assets/fonts/{fontstack}/{range}.pbf',
    );
    expect(style.sprite).toBe('https://protomaps.github.io/basemaps-assets/sprites/v4/light');
    expect(style.layers.length).toBeGreaterThan(10);
    expect(validateStyleMin(style)).toEqual([]);
  });

  it('normalizes PMTiles URL forms without double-prefixing', () => {
    expect(toPmtilesProtocolUrl('https://r2.example.com/a.pmtiles')).toBe(
      'pmtiles://https://r2.example.com/a.pmtiles',
    );
    expect(toPmtilesProtocolUrl('pmtiles://https://r2.example.com/a.pmtiles')).toBe(
      'pmtiles://https://r2.example.com/a.pmtiles',
    );
    expect(toPmtilesProtocolUrl('/tiles/coimbatore.pmtiles', 'https://wildatlas.app')).toBe(
      'pmtiles://https://wildatlas.app/tiles/coimbatore.pmtiles',
    );
  });

  it('uses a safe default assets base', () => {
    expect(mapAssetsBase('')).toBe('https://protomaps.github.io/basemaps-assets');
    expect(mapAssetsBase('https://cdn.example.com/assets/')).toBe(
      'https://cdn.example.com/assets',
    );
  });
});
