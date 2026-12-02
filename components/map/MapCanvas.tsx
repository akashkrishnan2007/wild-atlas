'use client';

import { useEffect, useRef, useState } from 'react';
import {
  AttributionControl,
  GeoJSONSource,
  Map as MapLibreMap,
  addProtocol,
  type MapLayerMouseEvent,
} from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Protocol } from 'pmtiles';
import type { GeoJSONGeometry, PlaceGeoJSONProperties } from '@/lib/types';
import type { PlaceCard } from '@/lib/store';

export interface MapCanvasProps {
  initialCenter?: [number, number];
  initialZoom?: number;
  places?: PlaceCard[];
  selectedSlug?: string | null;
  hull?: GeoJSONGeometry | null;
  variant?: 'survey' | 'contour';
  onPlaceClick?: (properties: PlaceGeoJSONProperties) => void;
  showZoomControls?: boolean;
  onUseLocationClick?: () => void;
  userLocation?: { lat: number; lon: number } | null;
  nearbyRadiusM?: number | null;
}

const DEFAULT_CENTER: [number, number] = [76.9558, 10.66];

const METERS_PER_DEGREE = 111_320;

/** Builds a smooth GeoJSON ring so the active search radius is visible on the map. */
const radiusPolygon = (
  lat: number,
  lon: number,
  radiusM: number,
  steps = 64,
): GeoJSONGeometry => {
  const latRadians = (lat * Math.PI) / 180;
  const ring: [number, number][] = [];
  for (let i = 0; i <= steps; i += 1) {
    const angle = (i / steps) * 2 * Math.PI;
    const dLat = (radiusM / METERS_PER_DEGREE) * Math.cos(angle);
    const dLon =
      (radiusM / (METERS_PER_DEGREE * Math.max(0.01, Math.cos(latRadians)))) *
      Math.sin(angle);
    ring.push([lon + dLon, lat + dLat]);
  }
  return { type: 'Polygon', coordinates: [ring] };
};

export function MapCanvas({
  initialCenter = DEFAULT_CENTER,
  initialZoom = 9.5,
  places,
  selectedSlug = null,
  hull = null,
  variant = 'survey',
  onPlaceClick,
  showZoomControls = true,
  onUseLocationClick,
  userLocation = null,
  nearbyRadiusM = null,
}: MapCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const protocolRef = useRef<Protocol | null>(null);
  const onPlaceClickRef = useRef(onPlaceClick);
  onPlaceClickRef.current = onPlaceClick;

  const [mapReady, setMapReady] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    try {
      const protocol = new Protocol();
      addProtocol('pmtiles', protocol.tile);
      protocolRef.current = protocol;

      const map = new MapLibreMap({
        container: containerRef.current,
        style: {
          version: 8,
          sources: {
            osm: {
              type: 'raster',
              tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
              tileSize: 256,
              attribution: '© OpenStreetMap contributors',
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
                  ? { 'raster-saturation': -0.85, 'raster-contrast': -0.1, 'raster-opacity': 0.55 }
                  : { 'raster-saturation': -0.35, 'raster-opacity': 0.9 },
            },
          ],
        },
        center: initialCenter,
        zoom: initialZoom,
        attributionControl: false,
      });

      map.addControl(new AttributionControl({ compact: true }), 'bottom-left');

      map.on('load', () => {
        setMapReady(true);

        // Reach hull polygon source/layer
        map.addSource('reach-hull', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: [] },
        });
        map.addLayer({
          id: 'reach-hull-fill',
          type: 'fill',
          source: 'reach-hull',
          paint: {
            'fill-color': '#1e4e3f',
            'fill-opacity': 0.08,
          },
        });
        map.addLayer({
          id: 'reach-hull-line',
          type: 'line',
          source: 'reach-hull',
          paint: {
            'line-color': '#1e4e3f',
            'line-width': 1.5,
            'line-dasharray': [4, 3],
          },
        });

        // Active nearby search radius
        map.addSource('nearby-radius', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: [] },
        });
        map.addLayer({
          id: 'nearby-radius-fill',
          type: 'fill',
          source: 'nearby-radius',
          paint: {
            'fill-color': '#1e4e3f',
            'fill-opacity': 0.06,
          },
        });
        map.addLayer({
          id: 'nearby-radius-line',
          type: 'line',
          source: 'nearby-radius',
          paint: {
            'line-color': '#1e4e3f',
            'line-width': 1.4,
            'line-dasharray': [3, 2],
          },
        });

        // Places GeoJSON source/layer
        map.addSource('places', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: [] },
        });

        map.addLayer({
          id: 'place-pins',
          type: 'circle',
          source: 'places',
          paint: {
            'circle-radius': [
              'case',
              ['==', ['get', 'slug'], ''],
              10,
              7.5,
            ],
            'circle-color': [
              'match',
              ['get', 'accessStatus'],
              'OPEN',
              '#003729',
              'SEASONAL',
              '#b45309',
              'PERMIT',
              '#c2410c',
              'RESTRICTED',
              '#ba1a1a',
              'CLOSED',
              '#5c5f5a',
              '#003729',
            ],
            'circle-stroke-width': 2.5,
            'circle-stroke-color': '#ffffff',
            'circle-opacity': 0.95,
          },
        });

        map.addLayer({
          id: 'place-labels',
          type: 'symbol',
          source: 'places',
          layout: {
            'text-field': ['get', 'nameEn'],
            'text-size': 11,
            'text-offset': [0, 1.35],
            'text-anchor': 'top',
            'text-allow-overlap': false,
          },
          paint: {
            'text-color': '#1c1c1a',
            'text-halo-color': '#fcf9f5',
            'text-halo-width': 1.5,
          },
          minzoom: 9.5,
        });

        // Blue dot marking the current device position
        map.addSource('user-location', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: [] },
        });
        map.addLayer({
          id: 'user-location-halo',
          type: 'circle',
          source: 'user-location',
          paint: {
            'circle-radius': 18,
            'circle-color': '#1d6ff2',
            'circle-opacity': 0.16,
          },
        });
        map.addLayer({
          id: 'user-location-dot',
          type: 'circle',
          source: 'user-location',
          paint: {
            'circle-radius': 6.5,
            'circle-color': '#1d6ff2',
            'circle-stroke-width': 3,
            'circle-stroke-color': '#ffffff',
          },
        });

        map.on('click', 'place-pins', (e: MapLayerMouseEvent) => {
          const feature = e.features?.[0];
          if (feature && onPlaceClickRef.current) {
            const raw = feature.properties as Record<string, unknown>;
            let parsedFacets: PlaceGeoJSONProperties['facets'] = [];
            if (Array.isArray(raw.facets)) {
              parsedFacets = raw.facets as PlaceGeoJSONProperties['facets'];
            } else if (typeof raw.facets === 'string') {
              try {
                parsedFacets = JSON.parse(raw.facets);
              } catch {
                parsedFacets = [];
              }
            }
            const geom = feature.geometry;
            const coords =
              geom.type === 'Point' ? (geom.coordinates as [number, number]) : undefined;
            onPlaceClickRef.current({
              slug: String(raw.slug ?? ''),
              nameEn: String(raw.nameEn ?? ''),
              nameTa: String(raw.nameTa ?? ''),
              facets: parsedFacets,
              accessStatus: (raw.accessStatus as PlaceGeoJSONProperties['accessStatus']) ?? 'OPEN',
              accessPoint: coords,
              lastVerifiedAt: raw.lastVerifiedAt ? String(raw.lastVerifiedAt) : undefined,
              thumbnailUrl: raw.thumbnailUrl ? String(raw.thumbnailUrl) : null,
            });
          }
        });

        map.on('mouseenter', 'place-pins', () => {
          map.getCanvas().style.cursor = 'pointer';
        });
        map.on('mouseleave', 'place-pins', () => {
          map.getCanvas().style.cursor = '';
        });

        // Fallback load from /api/places/geojson if places prop not supplied
        if (!places) {
          fetch('/api/places/geojson')
            .then((r) => (r.ok ? r.json() : null))
            .then((geojson) => {
              if (geojson && map.getSource('places')) {
                (map.getSource('places') as GeoJSONSource).setData(geojson);
              }
            })
            .catch(() => {
              // Silent fallback; list remains usable
            });
        }
      });

      map.on('error', () => {
        // Ignore transient tile errors so the UI remains usable
      });

      mapRef.current = map;
    } catch (err) {
      setWebglError(
        err instanceof Error
          ? err.message
          : 'Map unavailable on this device. The list below has everything.',
      );
    }

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      protocolRef.current = null;
      setMapReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update basemap paint when variant changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !map.getLayer('osm-basemap')) return;
    if (variant === 'contour') {
      map.setPaintProperty('osm-basemap', 'raster-saturation', -0.85);
      map.setPaintProperty('osm-basemap', 'raster-opacity', 0.55);
    } else {
      map.setPaintProperty('osm-basemap', 'raster-saturation', -0.35);
      map.setPaintProperty('osm-basemap', 'raster-opacity', 0.9);
    }
  }, [variant, mapReady]);

  // Sync places prop into GeoJSON source
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !places || !map.getSource('places')) return;

    const features = places
      .filter((p) => Number.isFinite(p.accessPoint.lon) && Number.isFinite(p.accessPoint.lat))
      .map((p) => ({
        type: 'Feature' as const,
        geometry: {
          type: 'Point' as const,
          coordinates: [p.accessPoint.lon, p.accessPoint.lat] as [number, number],
        },
        properties: {
          slug: p.slug,
          nameEn: p.name.en,
          nameTa: p.name.ta,
          facets: p.facets,
          accessStatus: p.accessStatus,
          lastVerifiedAt: p.lastVerifiedAt,
          thumbnailUrl: p.thumbnailUrl,
        },
      }));

    (map.getSource('places') as GeoJSONSource).setData({
      type: 'FeatureCollection',
      features,
    });
  }, [places, mapReady]);

  // Highlight selected pin and fly to it
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !map.getLayer('place-pins')) return;

    map.setPaintProperty('place-pins', 'circle-radius', [
      'case',
      ['==', ['get', 'slug'], selectedSlug ?? ''],
      11,
      7.5,
    ]);
    map.setPaintProperty('place-pins', 'circle-stroke-width', [
      'case',
      ['==', ['get', 'slug'], selectedSlug ?? ''],
      3.5,
      2,
    ]);

    if (selectedSlug && places) {
      const target = places.find((p) => p.slug === selectedSlug);
      if (target && target.accessPoint.lon !== 0 && target.accessPoint.lat !== 0) {
        map.flyTo({
          center: [target.accessPoint.lon, target.accessPoint.lat],
          zoom: Math.max(map.getZoom(), 11),
          duration: 500,
        });
      }
    }
  }, [selectedSlug, places, mapReady]);

  // Sync hull polygon
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !map.getSource('reach-hull')) return;

    const data = hull
      ? {
          type: 'FeatureCollection' as const,
          features: [{ type: 'Feature' as const, geometry: hull, properties: {} }],
        }
      : { type: 'FeatureCollection' as const, features: [] };

    (map.getSource('reach-hull') as GeoJSONSource).setData(data as GeoJSON.FeatureCollection);
  }, [hull, mapReady]);

  // Sync the active nearby radius ring
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !map.getSource('nearby-radius')) return;

    const data =
      userLocation && nearbyRadiusM
        ? {
            type: 'FeatureCollection' as const,
            features: [
              {
                type: 'Feature' as const,
                geometry: radiusPolygon(userLocation.lat, userLocation.lon, nearbyRadiusM),
                properties: {},
              },
            ],
          }
        : { type: 'FeatureCollection' as const, features: [] };

    (map.getSource('nearby-radius') as GeoJSONSource).setData(
      data as GeoJSON.FeatureCollection,
    );
  }, [userLocation, nearbyRadiusM, mapReady]);

  // Sync the current device position
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !map.getSource('user-location')) return;

    const data = userLocation
      ? {
          type: 'FeatureCollection' as const,
          features: [
            {
              type: 'Feature' as const,
              geometry: {
                type: 'Point' as const,
                coordinates: [userLocation.lon, userLocation.lat] as [number, number],
              },
              properties: {},
            },
          ],
        }
      : { type: 'FeatureCollection' as const, features: [] };

    (map.getSource('user-location') as GeoJSONSource).setData(
      data as GeoJSON.FeatureCollection,
    );
  }, [userLocation, mapReady]);

  // Recenter when initialCenter updates explicitly
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    map.flyTo({ center: initialCenter, zoom: initialZoom, duration: 500 });
  }, [initialCenter, initialZoom, mapReady]);

  if (webglError) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#f6f3ef] border border-[#e5e2de] rounded-[4px] p-6 text-center">
        <div className="max-w-sm">
          <p className="font-mono text-[12px] uppercase tracking-[0.6px] text-[#5c5f5a] mb-1">
            CARTOGRAPHIC CANVAS
          </p>
          <p className="text-[14px] text-[#1c1c1a] font-medium">
            Map unavailable on this device. The list below has everything.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full">
      <div ref={containerRef} className="w-full h-full" />

      {showZoomControls && (
        <div className="absolute bottom-5 right-5 z-20 flex flex-col gap-1.5">
          <div className="bg-white/95 border border-[#e5e2de] rounded-[4px] shadow-md flex flex-col overflow-hidden">
            <button
              type="button"
              onClick={() => mapRef.current?.zoomIn({ duration: 250 })}
              aria-label="Zoom in"
              className="size-[36px] flex items-center justify-center hover:bg-[#f6f3ef] border-b border-[#e5e2de] cursor-pointer"
            >
              <img src="/assets/figma/v2/s1-imgContainer11.svg" alt="" width={11} height={11} />
            </button>
            <button
              type="button"
              onClick={() => mapRef.current?.zoomOut({ duration: 250 })}
              aria-label="Zoom out"
              className="size-[36px] flex items-center justify-center hover:bg-[#f6f3ef] cursor-pointer"
            >
              <img src="/assets/figma/v2/s1-imgContainer12.svg" alt="" width={11} height={2} />
            </button>
          </div>
          {onUseLocationClick && (
            <button
              type="button"
              onClick={onUseLocationClick}
              title="Use my location"
              aria-label="Use my location"
              className="size-[36px] bg-white/95 border border-[#e5e2de] rounded-[4px] shadow-md flex items-center justify-center hover:bg-[#f6f3ef] cursor-pointer"
            >
              <img src="/assets/figma/v2/s1-imgContainer13.svg" alt="" width={14} height={14} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function MapLayerControls() {
  return null;
}
