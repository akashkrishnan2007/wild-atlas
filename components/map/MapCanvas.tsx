'use client';

import { useEffect, useRef, useState } from 'react';
import {
  AttributionControl,
  GeoJSONSource,
  Map as MapLibreMap,
  addProtocol,
  setWorkerUrl,
  type MapLayerMouseEvent,
} from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Protocol } from 'pmtiles';
import { createBasemapStyle } from '@/lib/map/basemap';
import { publicEnv } from '@/lib/env.public';
import type { GeoJSONGeometry, PlaceGeoJSONProperties } from '@/lib/types';
import type { PlaceCard, SocialRecommendedPlaceDto } from '@/lib/store';

export interface SocialMediaPin {
  id: string;
  type: 'youtube' | 'instagram' | 'facebook';
  title: string;
  url: string;
  thumbnailUrl?: string;
  lat: number;
  lon: number;
  locationName: string;
  channelTitle?: string;
}

export interface MapAlertPin {
  id: string;
  severity: 'RED' | 'AMBER' | 'GREEN';
  headline: string;
  lat: number;
  lon: number;
}

export interface MapCanvasProps {
  initialCenter?: [number, number];
  initialZoom?: number;
  places?: PlaceCard[];
  selectedSlug?: string | null;
  hull?: GeoJSONGeometry | null;
  variant?: 'survey' | 'contour';
  onPlaceClick?: (properties: PlaceGeoJSONProperties) => void;
  onMapClick?: (point: { lat: number; lon: number }) => void;
  probePoint?: { lat: number; lon: number } | null;
  showZoomControls?: boolean;
  onUseLocationClick?: () => void;
  userLocation?: { lat: number; lon: number } | null;
  nearbyRadiusM?: number | null;
  socialPlaces?: SocialRecommendedPlaceDto[];
  socialMediaPins?: SocialMediaPin[];
  alerts?: MapAlertPin[];
  onAlertClick?: (alert: MapAlertPin) => void;
}

const DEFAULT_CENTER: [number, number] = [76.9558, 10.66];

// MapLibre v6 loads its vector-tile worker as a standalone module. Next's
// chunked bundler does not emit that file, so serve the shipped copy.
setWorkerUrl('/vendor/maplibre-gl-worker.mjs');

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
  onMapClick,
  probePoint = null,
  showZoomControls = true,
  onUseLocationClick,
  userLocation = null,
  nearbyRadiusM = null,
  socialPlaces = [],
  socialMediaPins = [],
  alerts = [],
  onAlertClick,
}: MapCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const protocolRef = useRef<Protocol | null>(null);
  const basemapKindRef = useRef<'pmtiles' | 'osm-raster'>('osm-raster');
  const onPlaceClickRef = useRef(onPlaceClick);
  onPlaceClickRef.current = onPlaceClick;
  const onMapClickRef = useRef(onMapClick);
  onMapClickRef.current = onMapClick;
  const onAlertClickRef = useRef(onAlertClick);
  onAlertClickRef.current = onAlertClick;

  const [mapReady, setMapReady] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    try {
      const protocol = new Protocol();
      addProtocol('pmtiles', protocol.tile);
      protocolRef.current = protocol;

      const basemap = createBasemapStyle({
        pmtilesUrl: publicEnv.pmtilesUrl,
        assetsUrl: publicEnv.mapAssetsUrl,
        variant,
        origin: typeof window === 'undefined' ? undefined : window.location.origin,
      });
      basemapKindRef.current = basemap.kind;

      const map = new MapLibreMap({
        container: containerRef.current,
        style: basemap.style,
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
            'fill-color': '#153e31',
            'fill-opacity': 0.07,
          },
        });
        map.addLayer({
          id: 'reach-hull-line',
          type: 'line',
          source: 'reach-hull',
          paint: {
            'line-color': '#153e31',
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
            'fill-color': '#153e31',
            'fill-opacity': 0.06,
          },
        });
        map.addLayer({
          id: 'nearby-radius-line',
          type: 'line',
          source: 'nearby-radius',
          paint: {
            'line-color': '#153e31',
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
              10.5,
              8,
            ],
            'circle-color': [
              'case',
              // Social media pins - color by platform
              ['all', ['==', ['get', 'social'], true], ['==', ['get', 'mediaType'], 'youtube']],
              '#ff0000',
              ['all', ['==', ['get', 'social'], true], ['==', ['get', 'mediaType'], 'instagram']],
              '#e1306c',
              ['all', ['==', ['get', 'social'], true], ['==', ['get', 'mediaType'], 'facebook']],
              '#1877f2',
              // Social recommendations (existing)
              ['==', ['get', 'social'], true],
              '#b58a2b',
              // Verified places - color by access status
              [
                'match',
                ['get', 'accessStatus'],
                'OPEN',
                '#153e31',
                'SEASONAL',
                '#c98212',
                'PERMIT',
                '#2b6cb0',
                'RESTRICTED',
                '#c53924',
                'CLOSED',
                '#747872',
                '#153e31',
              ],
            ],
            'circle-stroke-width': 2.5,
            'circle-stroke-color': '#ffffff',
            'circle-opacity': 0.96,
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
            'text-color': '#181917',
            'text-halo-color': '#faf8f4',
            'text-halo-width': 1.6,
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

        // Field-probe marker: a deliberately different colour from catalogue
        // pins so a discovery lead is never mistaken for a published dossier.
        map.addSource('probe-point', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: [] },
        });
        map.addLayer({
          id: 'probe-point-halo',
          type: 'circle',
          source: 'probe-point',
          paint: {
            'circle-radius': 22,
            'circle-color': '#e87947',
            'circle-opacity': 0.18,
          },
        });
        map.addLayer({
          id: 'probe-point-dot',
          type: 'circle',
          source: 'probe-point',
          paint: {
            'circle-radius': 7,
            'circle-color': '#e87947',
            'circle-stroke-width': 2.5,
            'circle-stroke-color': '#ffffff',
          },
        });

        // Live safety alerts. Red is deliberately the loudest mark on the map,
        // but it never replaces a dossier pin; it sits above it.
        map.addSource('safety-alerts', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: [] },
        });
        map.addLayer({
          id: 'safety-alert-halo',
          type: 'circle',
          source: 'safety-alerts',
          paint: {
            'circle-radius': [
              'match',
              ['get', 'severity'],
              'RED',
              20,
              'AMBER',
              15,
              13,
            ],
            'circle-color': [
              'match',
              ['get', 'severity'],
              'RED',
              '#c53924',
              'AMBER',
              '#c98a2e',
              '#7d8179',
            ],
            'circle-opacity': 0.18,
          },
        });
        map.addLayer({
          id: 'safety-alert-dot',
          type: 'circle',
          source: 'safety-alerts',
          paint: {
            'circle-radius': 7.5,
            'circle-color': [
              'match',
              ['get', 'severity'],
              'RED',
              '#c53924',
              'AMBER',
              '#c98a2e',
              '#7d8179',
            ],
            'circle-stroke-width': 2.5,
            'circle-stroke-color': '#ffffff',
          },
        });

        map.on('click', 'safety-alert-dot', (e: MapLayerMouseEvent) => {
          const feature = e.features?.[0];
          if (!feature || !onAlertClickRef.current) return;
          const raw = feature.properties as Record<string, unknown>;
          const geom = feature.geometry;
          if (geom.type !== 'Point') return;
          const [lon, lat] = geom.coordinates as [number, number];
          const severity =
            raw.severity === 'RED' ? 'RED' : raw.severity === 'AMBER' ? 'AMBER' : 'GREEN';
          onAlertClickRef.current({
            id: String(raw.alertId ?? ''),
            severity,
            headline: String(raw.headline ?? ''),
            lat,
            lon,
          });
        });
        map.on('mouseenter', 'safety-alert-dot', () => {
          map.getCanvas().style.cursor = 'pointer';
        });
        map.on('mouseleave', 'safety-alert-dot', () => {
          map.getCanvas().style.cursor = '';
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
              mediaUrl: raw.mediaUrl ? String(raw.mediaUrl) : null,
              mediaType: raw.mediaType ? String(raw.mediaType) : null,
              locationName: raw.locationName ? String(raw.locationName) : null,
            });
          }
        });

        map.on('mouseenter', 'place-pins', () => {
          map.getCanvas().style.cursor = 'pointer';
        });
        map.on('mouseleave', 'place-pins', () => {
          map.getCanvas().style.cursor = '';
        });

        // Clicking bare map is a field probe, not a dead end. If the click
        // landed on a published pin, the layer handler above owns it.
        map.on('click', (event) => {
          if (!onMapClickRef.current) return;
          const rendered = map.queryRenderedFeatures(event.point, {
            layers: ['place-pins', 'safety-alert-dot'],
          });
          if (rendered.length > 0) return;
          onMapClickRef.current({
            lat: event.lngLat.lat,
            lon: event.lngLat.lng,
          });
        });

        // Fallback load from /api/places/geojson if places prop not supplied
        if (!places && socialPlaces.length === 0 && socialMediaPins.length === 0) {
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

  // Update basemap paint when variant changes. PMTiles is a vector style, so
  // the raster paint properties do not apply; a canvas filter gives the same
  // quieter "contour" reading without rebuilding the style and its sources.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    if (basemapKindRef.current === 'pmtiles') {
      map.getCanvas().style.filter =
        variant === 'contour' ? 'saturate(0.35) contrast(0.95)' : '';
      return;
    }

    if (!map.getLayer('osm-basemap')) return;
    if (variant === 'contour') {
      map.setPaintProperty('osm-basemap', 'raster-saturation', -0.88);
      map.setPaintProperty('osm-basemap', 'raster-brightness-min', 0.04);
      map.setPaintProperty('osm-basemap', 'raster-opacity', 0.52);
    } else {
      map.setPaintProperty('osm-basemap', 'raster-saturation', -0.55);
      map.setPaintProperty('osm-basemap', 'raster-brightness-min', 0.06);
      map.setPaintProperty('osm-basemap', 'raster-opacity', 0.88);
    }
  }, [variant, mapReady]);

  // Sync verified places, social recommendations, and social media pins into one GeoJSON source.
  // Social pins carry `social: true` and `mediaType` so the layer can style them distinctly.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !map.getSource('places')) return;
    if (!places && socialPlaces.length === 0 && socialMediaPins.length === 0) return;

    const verifiedFeatures = (places ?? [])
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
          social: false,
          mediaType: null,
        },
      }));

    const socialFeatures = socialPlaces
      .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lon))
      .map((p) => ({
        type: 'Feature' as const,
        geometry: {
          type: 'Point' as const,
          coordinates: [p.lon, p.lat] as [number, number],
        },
        properties: {
          slug: p.slug,
          nameEn: p.name,
          nameTa: p.nameTa,
          facets: [],
          accessStatus: 'OPEN',
          lastVerifiedAt: null,
          thumbnailUrl: p.photos[0] ?? p.wikipedia?.thumbnailUrl ?? null,
          social: true,
          mediaType: 'recommendation',
        },
      }));

    const mediaFeatures = socialMediaPins
      .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lon))
      .map((p) => ({
        type: 'Feature' as const,
        geometry: {
          type: 'Point' as const,
          coordinates: [p.lon, p.lat] as [number, number],
        },
        properties: {
          slug: p.id,
          nameEn: p.title,
          nameTa: p.title,
          facets: [],
          accessStatus: 'OPEN',
          lastVerifiedAt: null,
          thumbnailUrl: p.thumbnailUrl ?? null,
          social: true,
          mediaType: p.type,
          mediaUrl: p.url,
          locationName: p.locationName,
          channelTitle: p.channelTitle ?? null,
        },
      }));

    (map.getSource('places') as GeoJSONSource).setData({
      type: 'FeatureCollection',
      features: [...verifiedFeatures, ...socialFeatures, ...mediaFeatures],
    });
  }, [places, socialPlaces, socialMediaPins, mapReady]);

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

    if (selectedSlug) {
      const verifiedTarget = places?.find((p) => p.slug === selectedSlug);
      const socialTarget = verifiedTarget
        ? null
        : socialPlaces.find((p) => p.slug === selectedSlug);
      const mediaTarget = (!verifiedTarget && !socialTarget)
        ? socialMediaPins.find((p) => p.id === selectedSlug)
        : null;
      const lon = verifiedTarget?.accessPoint.lon ?? socialTarget?.lon ?? mediaTarget?.lon;
      const lat = verifiedTarget?.accessPoint.lat ?? socialTarget?.lat ?? mediaTarget?.lat;
      if (lon !== undefined && lat !== undefined && lon !== 0 && lat !== 0) {
        map.flyTo({
          center: [lon, lat],
          zoom: Math.max(map.getZoom(), 11),
          duration: 500,
        });
      }
    }
  }, [selectedSlug, places, socialPlaces, socialMediaPins, mapReady]);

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

  // Sync the field-probe marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !map.getSource('probe-point')) return;

    const data = probePoint
      ? {
          type: 'FeatureCollection' as const,
          features: [
            {
              type: 'Feature' as const,
              geometry: {
                type: 'Point' as const,
                coordinates: [probePoint.lon, probePoint.lat] as [number, number],
              },
              properties: {},
            },
          ],
        }
      : { type: 'FeatureCollection' as const, features: [] };

    (map.getSource('probe-point') as GeoJSONSource).setData(
      data as GeoJSON.FeatureCollection,
    );
  }, [probePoint, mapReady]);

  // Sync live safety alerts
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !map.getSource('safety-alerts')) return;

    const data = {
      type: 'FeatureCollection' as const,
      features: alerts
        .filter((alert) => Number.isFinite(alert.lat) && Number.isFinite(alert.lon))
        .map((alert) => ({
          type: 'Feature' as const,
          geometry: {
            type: 'Point' as const,
            coordinates: [alert.lon, alert.lat] as [number, number],
          },
          properties: {
            alertId: alert.id,
            severity: alert.severity,
            headline: alert.headline,
          },
        })),
    };

    (map.getSource('safety-alerts') as GeoJSONSource).setData(
      data as GeoJSON.FeatureCollection,
    );
  }, [alerts, mapReady]);

  // Recenter when initialCenter updates explicitly
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    map.flyTo({ center: initialCenter, zoom: initialZoom, duration: 500 });
  }, [initialCenter, initialZoom, mapReady]);

  if (webglError) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#f2efe9] border border-[#e6e1d8] rounded-[14px] p-6 text-center">
        <div className="max-w-sm">
          <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#525650] mb-1.5">
            CARTOGRAPHIC CANVAS
          </p>
          <p className="text-[14px] text-[#181917] font-medium">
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
        <div className="absolute bottom-5 right-5 z-20 flex flex-col gap-2">
          <div className="bg-white/95 backdrop-blur-md border border-[#e6e1d8] rounded-[10px] atlas-shadow-card flex flex-col overflow-hidden">
            <button
              type="button"
              onClick={() => mapRef.current?.zoomIn({ duration: 250 })}
              aria-label="Zoom in"
              className="size-[38px] flex items-center justify-center hover:bg-[#f2efe9] border-b border-[#e6e1d8] cursor-pointer transition-colors"
            >
              <img src="/assets/figma/v2/s1-imgContainer11.svg" alt="" width={11} height={11} />
            </button>
            <button
              type="button"
              onClick={() => mapRef.current?.zoomOut({ duration: 250 })}
              aria-label="Zoom out"
              className="size-[38px] flex items-center justify-center hover:bg-[#f2efe9] cursor-pointer transition-colors"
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
              className="size-[38px] bg-white/95 backdrop-blur-md border border-[#e6e1d8] rounded-[10px] atlas-shadow-card flex items-center justify-center hover:bg-[#f2efe9] cursor-pointer transition-colors"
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
