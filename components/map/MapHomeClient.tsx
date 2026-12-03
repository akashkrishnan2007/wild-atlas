'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AppShell } from '@/components/layout/AppShell';
import { MapCanvas } from '@/components/map/MapCanvas';
import { SearchOverlay } from '@/components/search/SearchOverlay';
import { FilterModal } from '@/components/filters/FilterModal';
import { PreviewCard } from '@/components/place/PreviewCard';
import { LocationExplainer } from '@/components/location/LocationExplainerModal';
import { AccessBadge, FacetBadge } from '@/components/ui/Badges';
import { api, ApiError } from '@/lib/api-client';
import { PhotoGallery } from '@/components/place/PhotoGallery';
import { FACETS, FACET_META } from '@/lib/taxonomy';
import {
  useAppStore,
  type Facet,
  type LocationUpdateResponse,
  type NearbyResponse,
  type PlaceCard,
  type SocialRecommendedPlaceDto,
  type SocialRecommendResponse,
  type TownCard,
} from '@/lib/store';
import type { GeoJSONGeometry, PlaceGeoJSONProperties } from '@/lib/types';

const metersBetween = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const sinLat = Math.sin(dLat / 2);
  const sinLon = Math.sin(dLon / 2);
  const h = sinLat * sinLat + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * sinLon * sinLon;
  return 2 * 6_371_008.8 * Math.asin(Math.min(1, Math.sqrt(h)));
};

const NEARBY_RADII = [5000, 10000, 15000, 25000] as const;
type NearbyRadius = (typeof NEARBY_RADII)[number];

const isNearbyRadius = (value: number): value is NearbyRadius =>
  (NEARBY_RADII as readonly number[]).includes(value);

/** Keeps the selected radius comfortably inside the viewport. */
const zoomForRadius = (radiusM: number): number => {
  if (radiusM <= 5000) return 12.4;
  if (radiusM <= 10000) return 11.7;
  if (radiusM <= 15000) return 11.2;
  return 10.7;
};

export function MapHomeClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    language,
    activeBaseTown,
    setActiveBaseTown,
    activeWithinMinutes,
    setActiveWithinMinutes,
    activeFacets,
    setActiveFacets,
    liveLocationEnabled,
    setLiveLocationEnabled,
    liveUserLocation,
    setLiveUserLocation,
  } = useAppStore();

  const [places, setPlaces] = useState<PlaceCard[]>([]);
  const [socialPlaces, setSocialPlaces] = useState<SocialRecommendedPlaceDto[]>([]);
  const [socialMediaResponse, setSocialMediaResponse] = useState<SocialRecommendResponse | null>(null);
  const [socialMediaPins, setSocialMediaPins] = useState<Array<{
    id: string;
    type: 'youtube' | 'instagram' | 'facebook';
    title: string;
    url: string;
    thumbnailUrl?: string;
    lat: number;
    lon: number;
    locationName: string;
    channelTitle?: string;
  }>>([]);
  const [towns, setTowns] = useState<TownCard[]>([]);
  const [hull, setHull] = useState<GeoJSONGeometry | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [outOfRegionMsg, setOutOfRegionMsg] = useState<string | null>(null);

  const [selectedPlace, setSelectedPlace] = useState<PlaceCard | null>(null);
  const [showPhotoGallery, setShowPhotoGallery] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);
  const [mapMode, setMapMode] = useState<'survey' | 'contour'>('survey');
  const [mapCenter, setMapCenter] = useState<[number, number]>(() =>
    liveUserLocation ? [liveUserLocation.lon, liveUserLocation.lat] : [76.9558, 10.66],
  );
  const [mapZoom, setMapZoom] = useState<number>(() => (liveUserLocation ? 11.2 : 9.5));
  const [nearbyActive, setNearbyActive] = useState(Boolean(liveUserLocation));
  const [nearbyRadiusM, setNearbyRadiusM] = useState<NearbyRadius>(25000);
  const [userPosition, setUserPosition] = useState<{ lat: number; lon: number } | null>(
    liveUserLocation ? { lat: liveUserLocation.lat, lon: liveUserLocation.lon } : null,
  );
  const [isNearbyLoading, setIsNearbyLoading] = useState(false);
  const [liveUpdatedAt, setLiveUpdatedAt] = useState<string | null>(null);
  const [liveTelegramNote, setLiveTelegramNote] = useState<string | null>(null);

  const watchIdRef = useRef<number | null>(null);
  const sessionIdRef = useRef<string | null>(null);
  const lastSentRef = useRef<{ lat: number; lon: number; ts: number } | null>(null);
  const emaPosRef = useRef<{ lat: number; lon: number } | null>(
    liveUserLocation ? { lat: liveUserLocation.lat, lon: liveUserLocation.lon } : null,
  );
  const hiddenTimeoutRef = useRef<number | null>(null);
  const userPositionRef = useRef<{ lat: number; lon: number } | null>(
    liveUserLocation ? { lat: liveUserLocation.lat, lon: liveUserLocation.lon } : null,
  );
  const nearbyRadiusRef = useRef<NearbyRadius>(25000);

  // Handle Meta / Instagram OAuth redirect on deployed root URL (https://urimaiguide-ten.vercel.app/)
  useEffect(() => {
    const code = searchParams.get('code');
    const state = searchParams.get('state');
    if (!code) return;

    api
      .exchangeInstagramOAuthCode(code, state ?? undefined)
      .then((res) => {
        setLiveTelegramNote(
          res.ok
            ? `Instagram Graph API connected${res.instagramUsername ? ` (@${res.instagramUsername})` : ''}.`
            : res.message ?? 'Meta OAuth code received.',
        );
      })
      .catch(() => {})
      .finally(() => {
        router.replace('/', { scroll: false });
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Hydrate URL query parameters once on mount
  useEffect(() => {
    const urlTown = searchParams.get('town');
    const urlWithin = searchParams.get('within');
    const urlFacets = searchParams.get('facets');
    if (urlTown !== null) setActiveBaseTown(urlTown || null);
    if (urlWithin) {
      const parsed = Number(urlWithin);
      if ([30, 60, 90, 120].includes(parsed)) setActiveWithinMinutes(parsed);
    }
    if (urlFacets) {
      const valid = urlFacets
        .split(',')
        .filter((f): f is Facet => (FACETS as readonly string[]).includes(f));
      setActiveFacets(valid);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // CMD+K / Ctrl+K opens S2 Search Overlay
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Load eligible base towns
  useEffect(() => {
    api
      .towns(true)
      .then((res) => setTowns(res.towns))
      .catch(() => {
        // Keep empty list silently if offline
      });
  }, []);

  // Load places / reach whenever filters change. Once a position is known the
  // list stays in nearby mode so facet changes re-scan the active radius.
  const loadPlaces = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    setOutOfRegionMsg(null);

    const origin = userPositionRef.current;
    if (origin) {
      try {
        const nearby = await api.nearby({
          lat: origin.lat,
          lon: origin.lon,
          radiusM: nearbyRadiusRef.current,
          facets: activeFacets.length > 0 ? activeFacets : undefined,
          lang: language,
        });
        if (!nearby.inRegion) {
          setOutOfRegionMsg(
            language === 'ta'
              ? 'கோயம்புத்தூர் 60 கி.மீ எல்லைக்கு வெளியே — உங்கள் அருகிலுள்ள இடங்கள் காட்டப்படுகின்றன.'
              : 'Outside Coimbatore 60 km survey area — showing your live position & nearest landmarks.',
          );
        } else {
          setOutOfRegionMsg(null);
        }
        setPlaces(nearby.places);
        setHull(nearby.hull);
        setNearbyActive(true);
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : 'Unable to scan the nearby radius right now.',
        );
      } finally {
        setIsLoading(false);
      }
      return;
    }

    setNearbyActive(false);

    try {
      if (activeBaseTown) {
        try {
          const reachRes = await api.reach(
            activeBaseTown,
            activeWithinMinutes,
            activeFacets.length > 0 ? activeFacets : undefined,
          );
          setPlaces(reachRes.places);
          setHull(reachRes.hull);
        } catch (err) {
          if (err instanceof ApiError && err.message === 'MATRIX_UNAVAILABLE') {
            const fallback = await api.places({
              facets: activeFacets.length > 0 ? activeFacets : undefined,
              limit: 200,
            });
            setPlaces(fallback.places);
            setHull(null);
          } else {
            throw err;
          }
        }
      } else {
        const res = await api.places({
          facets: activeFacets.length > 0 ? activeFacets : undefined,
          limit: 200,
        });
        setPlaces(res.places);
        setHull(null);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to load verified places right now.',
      );
    } finally {
      setIsLoading(false);
    }
  }, [activeBaseTown, activeWithinMinutes, activeFacets, language]);

  useEffect(() => {
    loadPlaces();
  }, [loadPlaces]);

  // Fetch social media recommendations for the current map view
  useEffect(() => {
    let cancelled = false;

    const fetchSocialPlaces = async () => {
      try {
        const params: {
          query?: string;
          lat?: number;
          lon?: number;
          radiusM?: NearbyRadius;
          facets?: Facet[];
        } = {};

        // Use user location if available, otherwise use map center
        if (liveUserLocation) {
          params.lat = liveUserLocation.lat;
          params.lon = liveUserLocation.lon;
          params.radiusM = nearbyRadiusM || 25000;
        } else if (mapCenter) {
          params.lat = mapCenter[1];
          params.lon = mapCenter[0];
          params.radiusM = 25000;
        }

        // Include active facets if any
        if (activeFacets.length > 0) {
          params.facets = activeFacets;
        }

        const response = await api.socialRecommend(params);
        if (!cancelled) {
          setSocialPlaces(response.places || []);
          setSocialMediaResponse(response);
        }
      } catch (err) {
        // Silent fail - social places are optional
        if (!cancelled) {
          setSocialPlaces([]);
        }
      }
    };

    fetchSocialPlaces();

    return () => {
      cancelled = true;
    };
  }, [liveUserLocation, mapCenter, nearbyRadiusM, activeFacets]);

  // Convert social media items (YouTube, Instagram, Facebook) into map pins
  // by geocoding their mentioned locations
  useEffect(() => {
    if (!socialMediaResponse) {
      setSocialMediaPins([]);
      return;
    }

    let cancelled = false;
    const centerLat = liveUserLocation?.lat ?? mapCenter?.[1] ?? 11.0168;
    const centerLon = liveUserLocation?.lon ?? mapCenter?.[0] ?? 76.9558;
    const radius = nearbyRadiusM ?? 25000;

    const geocodeLocation = async (label: string): Promise<{ lat: number; lon: number } | null> => {
      try {
        // Use our catalog-first geocoding via the search API with a location query
        // For now, call Nominatim directly with viewbox bias
        const params = new URLSearchParams({
          q: `${label}, Coimbatore, Tamil Nadu, India`,
          format: 'jsonv2',
          limit: '3',
          addressdetails: '1',
          countrycodes: 'in',
          viewbox: `${centerLon - 0.5},${centerLat + 0.5},${centerLon + 0.5},${centerLat - 0.5}`,
          bounded: '1',
        });
        const res = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
          headers: { 'User-Agent': 'WildAtlas/1.0' },
          signal: AbortSignal.timeout(10_000),
        });
        if (!res.ok) return null;
        const entries = await res.json();
        if (!entries.length) return null;
        const best = entries[0];
        return { lat: Number(best.lat), lon: Number(best.lon) };
      } catch {
        return null;
      }
    };

    const processItems = async () => {
      const pins: typeof socialMediaPins = [];

      // Process YouTube items
      for (const yt of socialMediaResponse.youtube.slice(0, 8)) {
        for (const loc of yt.mentionedLocations.slice(0, 2)) {
          const coords = await geocodeLocation(loc);
          if (coords && !cancelled) {
            pins.push({
              id: `yt-${yt.videoId}-${loc}`,
              type: 'youtube',
              title: yt.title,
              url: yt.url,
              thumbnailUrl: yt.thumbnailUrl,
              lat: coords.lat,
              lon: coords.lon,
              locationName: loc,
              channelTitle: yt.channelTitle,
            });
            break; // One pin per video
          }
        }
      }

      // Process Instagram items
      for (const ig of socialMediaResponse.instagram.slice(0, 8)) {
        for (const loc of ig.mentionedLocations.slice(0, 2)) {
          const coords = await geocodeLocation(loc);
          if (coords && !cancelled) {
            pins.push({
              id: `ig-${ig.shortcode}-${loc}`,
              type: 'instagram',
              title: ig.title,
              url: ig.url,
              thumbnailUrl: ig.thumbnailUrl,
              lat: coords.lat,
              lon: coords.lon,
              locationName: loc,
            });
            break;
          }
        }
      }

      // Process Facebook items
      for (const fb of socialMediaResponse.facebook.slice(0, 8)) {
        for (const loc of fb.mentionedLocations.slice(0, 2)) {
          const coords = await geocodeLocation(loc);
          if (coords && !cancelled) {
            pins.push({
              id: `fb-${fb.id}-${loc}`,
              type: 'facebook',
              title: fb.title,
              url: fb.url,
              thumbnailUrl: undefined,
              lat: coords.lat,
              lon: coords.lon,
              locationName: loc,
              channelTitle: fb.authorHandle ?? undefined,
            });
            break;
          }
        }
      }

      if (!cancelled) {
        setSocialMediaPins(pins);
      }
    };

    processItems();

    return () => {
      cancelled = true;
    };
  }, [socialMediaResponse, liveUserLocation, mapCenter, nearbyRadiusM]);

  // Normalize social recommendations into the same card shape as verified
  // places so the list, map pin selection and keyboard handlers stay uniform.
  const visibleSocialPlaces = useMemo(() => {
    const verified = new Set(places.map((place) => place.slug));
    return socialPlaces.filter((place) => !verified.has(place.slug));
  }, [places, socialPlaces]);

  const socialCards = useMemo<PlaceCard[]>(
    () =>
      visibleSocialPlaces.map((place) => ({
        slug: place.slug,
        name: { en: place.name, ta: place.nameTa },
        summary: { en: place.summary, ta: place.summary },
        facets: [],
        // Social recommendations are not access-audited. The list renders a
        // SOCIAL chip instead of an access badge for these cards.
        accessStatus: 'OPEN',
        accessPoint: { lon: place.lon, lat: place.lat },
        accessPointLabel: { en: '', ta: '' },
        lastVerifiedAt: '',
        thumbnailUrl: place.photos[0] ?? place.wikipedia?.thumbnailUrl ?? null,
        photos: place.photos.length > 0 ? place.photos : (place.wikipedia?.thumbnailUrl ? [place.wikipedia.thumbnailUrl] : []),
        distance:
          place.distanceM !== null
            ? { kind: 'CROW' as const, crowM: Math.max(0, Math.round(place.distanceM)) }
            : null,
      })),
    [visibleSocialPlaces],
  );

  const socialSlugs = useMemo(
    () => new Set(visibleSocialPlaces.map((place) => place.slug)),
    [visibleSocialPlaces],
  );

  const listPlaces = useMemo(() => [...places, ...socialCards], [places, socialCards]);

  // Handle ?place=slug deep link
  useEffect(() => {
    const placeSlug = searchParams.get('place');
    if (!placeSlug || places.length === 0) return;
    const match = places.find((p) => p.slug === placeSlug);
    if (match) {
      setSelectedPlace(match);
      setMapCenter([match.accessPoint.lon, match.accessPoint.lat]);
      setMapZoom(11.5);
    }
  }, [searchParams, places]);

  const handlePinClick = useCallback(
    (properties: PlaceGeoJSONProperties) => {
      const existing =
        places.find((p) => p.slug === properties.slug) ??
        socialCards.find((p) => p.slug === properties.slug);
      if (existing) {
        setSelectedPlace(existing);
        return;
      }
      const coords = properties.accessPoint ?? [76.9558, 10.66];
      setSelectedPlace({
        slug: properties.slug,
        name: { en: properties.nameEn, ta: properties.nameTa },
        summary: { en: '', ta: '' },
        facets: properties.facets ?? [],
        accessStatus: properties.accessStatus,
        accessPoint: { lon: coords[0], lat: coords[1] },
        accessPointLabel: { en: '', ta: '' },
        lastVerifiedAt: properties.lastVerifiedAt ?? '',
        thumbnailUrl: properties.thumbnailUrl ?? null,
        distance: null,
      });
    },
    [places, socialCards],
  );

  const handleApplyFilters = (next: {
    baseTown: string | null;
    withinMinutes: number;
    facets: Facet[];
  }) => {
    setActiveBaseTown(next.baseTown);
    setActiveWithinMinutes(next.withinMinutes);
    setActiveFacets(next.facets);

    const params = new URLSearchParams();
    if (next.baseTown) params.set('town', next.baseTown);
    if (next.withinMinutes !== 60) params.set('within', String(next.withinMinutes));
    if (next.facets.length) params.set('facets', next.facets.join(','));
    const qs = params.toString();
    router.replace(qs ? `/map?${qs}` : '/map', { scroll: false });
  };

  const handleLocationSuccess = (
    nearby: NearbyResponse,
    origin?: { lat: number; lon: number },
  ) => {
    setIsLocationModalOpen(false);

    if (origin) {
      setUserPosition(origin);
      setLiveUserLocation(origin);
      userPositionRef.current = origin;
    }

    const radius = isNearbyRadius(nearby.meta.radiusM)
      ? nearby.meta.radiusM
      : nearbyRadiusRef.current;
    setNearbyRadiusM(radius);
    nearbyRadiusRef.current = radius;

    if (!nearby.inRegion) {
      setOutOfRegionMsg(
        language === 'ta'
          ? 'கோயம்புத்தூர் 60 கி.மீ எல்லைக்கு வெளியே — உங்கள் அருகிலுள்ள இடங்கள் காட்டப்படுகின்றன.'
          : 'Outside Coimbatore 60 km survey area — showing your live position & nearest landmarks.',
      );
    } else {
      setOutOfRegionMsg(null);
    }

    setPlaces(nearby.places);
    setHull(nearby.hull);
    setNearbyActive(true);

    if (origin) {
      setMapCenter([origin.lon, origin.lat]);
      setMapZoom(zoomForRadius(radius));
    } else if (nearby.places.length > 0) {
      setMapCenter([nearby.places[0].accessPoint.lon, nearby.places[0].accessPoint.lat]);
      setMapZoom(zoomForRadius(radius));
    }
  };

  const handleRadiusChange = useCallback(
    async (radius: NearbyRadius) => {
      setNearbyRadiusM(radius);
      nearbyRadiusRef.current = radius;

      const origin = userPositionRef.current;
      if (!origin) return;

      setIsNearbyLoading(true);
      setErrorMsg(null);
      try {
        const nearby = await api.nearby({
          lat: origin.lat,
          lon: origin.lon,
          radiusM: radius,
          facets: activeFacets.length > 0 ? activeFacets : undefined,
          lang: language,
        });

        if (!nearby.inRegion) {
          setOutOfRegionMsg(
            language === 'ta'
              ? 'கோயம்புத்தூர் 60 கி.மீ எல்லைக்கு வெளியே — உங்கள் அருகிலுள்ள இடங்கள் காட்டப்படுகின்றன.'
              : 'Outside Coimbatore 60 km survey area — showing your live position & nearest landmarks.',
          );
        } else {
          setOutOfRegionMsg(null);
        }
        setPlaces(nearby.places);
        setHull(nearby.hull);
        setNearbyActive(true);

        setMapCenter([origin.lon, origin.lat]);
        setMapZoom(zoomForRadius(radius));
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : 'Unable to scan the nearby radius right now.',
        );
      } finally {
        setIsNearbyLoading(false);
      }
    },
    [activeFacets, language],
  );

  const clearNearby = useCallback(() => {
    setUserPosition(null);
    setLiveUserLocation(null);
    userPositionRef.current = null;
    emaPosRef.current = null;
    setNearbyRadiusM(25000);
    nearbyRadiusRef.current = 25000;
    setNearbyActive(false);
    setMapCenter([76.9558, 10.66]);
    setMapZoom(9.5);
    void loadPlaces();
  }, [loadPlaces, setLiveUserLocation]);

  const applyLiveUpdateResult = useCallback(
    (res: LocationUpdateResponse, coords?: { lat: number; lon: number }) => {
      sessionIdRef.current = res.session.id;
      const nowLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setLiveUpdatedAt(nowLabel);

      if (coords) {
        setUserPosition(coords);
        setLiveUserLocation(coords);
        userPositionRef.current = coords;
      }

      if (isNearbyRadius(res.radiusM)) {
        setNearbyRadiusM(res.radiusM);
        nearbyRadiusRef.current = res.radiusM;
      }

      if (res.telegram.sent) {
        setLiveTelegramNote(
          language === 'ta'
            ? '@travelseekbot வழியாக அருகிலுள்ள இட அறிவிப்பு அனுப்பப்பட்டது'
            : 'Arrival digest sent to @travelseekbot',
        );
      } else if (res.telegramLinked) {
        setLiveTelegramNote(
          language === 'ta'
            ? '@travelseekbot நேரலை இணைக்கப்பட்டுள்ளது'
            : '@travelseekbot live alerts connected',
        );
      } else {
        setLiveTelegramNote(null);
      }

      if (!res.inRegion) {
        setOutOfRegionMsg(
          language === 'ta'
            ? 'கோயம்புத்தூர் 60 கி.மீ எல்லைக்கு வெளியே — உங்கள் அருகிலுள்ள இடங்கள் காட்டப்படுகின்றன.'
            : 'Outside Coimbatore 60 km survey area — showing your live position & nearest landmarks.',
        );
      } else {
        setOutOfRegionMsg(null);
      }

      setPlaces(res.places);
      setHull(res.hull);
      setNearbyActive(true);
      if (coords) {
        setMapCenter([coords.lon, coords.lat]);
        setMapZoom(zoomForRadius(res.radiusM));
      } else if (res.places.length > 0) {
        setMapCenter([res.places[0].accessPoint.lon, res.places[0].accessPoint.lat]);
        setMapZoom(zoomForRadius(res.radiusM));
      }
    },
    [language, setLiveUserLocation],
  );

  const stopLiveTracking = useCallback(() => {
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (hiddenTimeoutRef.current !== null) {
      window.clearTimeout(hiddenTimeoutRef.current);
      hiddenTimeoutRef.current = null;
    }
    const sid = sessionIdRef.current ?? undefined;
    sessionIdRef.current = null;
    lastSentRef.current = null;
    emaPosRef.current = null;
    setLiveUpdatedAt(null);
    setLiveTelegramNote(null);
    setLiveLocationEnabled(false);
    setLiveUserLocation(null);
    api.stopLocation(sid).catch(() => {});
  }, [setLiveLocationEnabled, setLiveUserLocation]);

  const handleStartLive = useCallback(
    (initial: LocationUpdateResponse, origin?: { lat: number; lon: number }) => {
      setIsLocationModalOpen(false);
      lastSentRef.current = origin ? { lat: origin.lat, lon: origin.lon, ts: Date.now() } : null;
      emaPosRef.current = origin ? { lat: origin.lat, lon: origin.lon } : null;
      applyLiveUpdateResult(initial, origin);
      setLiveLocationEnabled(true);
    },
    [applyLiveUpdateResult, setLiveLocationEnabled],
  );

  // If device/browser location permission is already granted, sync live position automatically
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator) || !('permissions' in navigator)) {
      return;
    }
    let cancelled = false;
    let permStatus: PermissionStatus | null = null;

    const activateGrantedLocation = () => {
      if (cancelled || userPositionRef.current) return;
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          if (cancelled) return;
          const coords = { lat: pos.coords.latitude, lon: pos.coords.longitude };
          setUserPosition(coords);
          setLiveUserLocation({ ...coords, accuracy: pos.coords.accuracy });
          userPositionRef.current = coords;
          setMapCenter([coords.lon, coords.lat]);
          setMapZoom(zoomForRadius(nearbyRadiusRef.current));
          setLiveLocationEnabled(true);
          try {
            const started = await api.startLocation({ source: 'PWA' });
            const res = await api.updateLocation({
              lat: coords.lat,
              lon: coords.lon,
              accuracy: pos.coords.accuracy,
              sessionId: started.session.id,
              radiusM: nearbyRadiusRef.current,
              facets: activeFacets.length > 0 ? activeFacets : undefined,
            });
            if (!cancelled) {
              lastSentRef.current = { lat: coords.lat, lon: coords.lon, ts: Date.now() };
              applyLiveUpdateResult(res, coords);
            }
          } catch {
            // Keep marker visible even if network call fails
          }
        },
        () => {},
        { enableHighAccuracy: true, timeout: 15_000, maximumAge: 5_000 },
      );
    };

    navigator.permissions
      .query({ name: 'geolocation' })
      .then((status) => {
        if (cancelled) return;
        permStatus = status;
        if (status.state === 'granted') {
          activateGrantedLocation();
        }
        status.onchange = () => {
          if (status.state === 'granted') {
            activateGrantedLocation();
          }
        };
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      if (permStatus) permStatus.onchange = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!liveLocationEnabled) return;
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setLiveLocationEnabled(false);
      return;
    }

    const handleFix = async (pos: GeolocationPosition) => {
      if (
        typeof pos.coords.accuracy === 'number' &&
        Number.isFinite(pos.coords.accuracy) &&
        pos.coords.accuracy > 50
      ) {
        return;
      }

      const alpha = 0.35;
      const prevEma = emaPosRef.current;
      const lat = prevEma
        ? alpha * pos.coords.latitude + (1 - alpha) * prevEma.lat
        : pos.coords.latitude;
      const lon = prevEma
        ? alpha * pos.coords.longitude + (1 - alpha) * prevEma.lon
        : pos.coords.longitude;
      emaPosRef.current = { lat, lon };

      const now = Date.now();
      const last = lastSentRef.current;

      setUserPosition({ lat, lon });
      setLiveUserLocation({ lat, lon, accuracy: pos.coords.accuracy });
      userPositionRef.current = { lat, lon };
      if (!last || metersBetween(last.lat, last.lon, lat, lon) >= 50) {
        setMapCenter([lon, lat]);
        setMapZoom(zoomForRadius(nearbyRadiusRef.current));
      }

      if (last) {
        const elapsed = now - last.ts;
        if (elapsed < 10_000) return;
        const movedM = metersBetween(last.lat, last.lon, lat, lon);
        if (movedM < 100 && elapsed < 60_000) return;
      }

      lastSentRef.current = { lat, lon, ts: now };
      try {
        const res = await api.updateLocation({
          lat,
          lon,
          accuracy: pos.coords.accuracy,
          sessionId: sessionIdRef.current ?? undefined,
          radiusM: nearbyRadiusRef.current,
          facets: activeFacets.length > 0 ? activeFacets : undefined,
        });
        applyLiveUpdateResult(res, { lat, lon });
      } catch {
        // Keep watch active through transient network hiccups
      }
    };

    watchIdRef.current = navigator.geolocation.watchPosition(
      handleFix,
      (err) => {
        if (err.code === 1) {
          setErrorMsg('Browser location permission denied. Allow location in site settings.');
          stopLiveTracking();
        }
      },
      { enableHighAccuracy: true, maximumAge: 5_000, timeout: 20_000 },
    );

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        if (hiddenTimeoutRef.current === null) {
          hiddenTimeoutRef.current = window.setTimeout(() => {
            stopLiveTracking();
          }, 5 * 60_000);
        }
      } else if (hiddenTimeoutRef.current !== null) {
        window.clearTimeout(hiddenTimeoutRef.current);
        hiddenTimeoutRef.current = null;
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      if (hiddenTimeoutRef.current !== null) {
        window.clearTimeout(hiddenTimeoutRef.current);
        hiddenTimeoutRef.current = null;
      }
    };
  }, [liveLocationEnabled, activeFacets, applyLiveUpdateResult, stopLiveTracking, setLiveLocationEnabled]);

  const activeTownObj = useMemo(
    () => towns.find((t) => t.slug === activeBaseTown) ?? null,
    [towns, activeBaseTown],
  );

  const activeTownLabel = activeTownObj
    ? language === 'ta'
      ? activeTownObj.name.ta
      : activeTownObj.name.en
    : language === 'ta'
      ? 'அனைத்து நகரங்கள்'
      : 'All Towns';

  const latestVerifiedDate = useMemo(() => {
    const dates = places
      .map((p) => p.lastVerifiedAt)
      .filter(Boolean)
      .sort()
      .reverse();
    if (!dates[0]) return '12 Oct 2026';
    return new Date(dates[0]).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }, [places]);

  const activeFilterCount =
    (activeBaseTown ? 1 : 0) + (activeBaseTown ? 1 : 0) + activeFacets.length;

  return (
    <AppShell activeNav="map">
      <div className="atlas-container pb-8 lg:pb-10">
        {/* Recessed Editorial Control Bar */}
        <div className="bg-[#f2efe9]/90 border border-[#e6e1d8] rounded-[14px] px-3.5 md:px-5 py-3 my-4 atlas-shadow-sm">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Search Input Trigger -> S2 */}
            <button
              type="button"
              onClick={() => setIsSearchOpen(true)}
              className="flex-1 min-w-[220px] xl:max-w-[620px] min-h-[46px] bg-white border border-[#e6e1d8] hover:border-[#153e31]/40 rounded-[10px] px-4 py-2 atlas-shadow-sm flex items-center gap-3 text-left transition-all duration-200 atlas-ease cursor-pointer group"
            >
              <img
                src="/assets/figma/v2/s1-imgContainer.svg"
                alt=""
                width={15}
                height={15}
                className="shrink-0 opacity-75 group-hover:opacity-100 transition-opacity"
              />
              <div className="flex-1 min-w-0">
                <p className="text-[14px] text-[#181917] leading-[18px] truncate">
                  {language === 'ta'
                    ? 'இடம், நகரம், அருவி தேடுங்கள்…'
                    : 'Search a place, a town, a waterfall…'}
                </p>
                <p className="font-tamil text-[11px] text-[#525650] leading-[15px] truncate mt-0.5">
                  {language === 'ta'
                    ? 'தமிழ் அல்லது ஆங்கிலத்தில் தேடுங்கள்'
                    : 'இடம், நகரம், அருவி தேடுங்கள்…'}
                </p>
              </div>
              <span className="hidden sm:inline-block bg-[#f2efe9] border border-[#e6e1d8] px-2 py-0.5 rounded-[6px] font-mono text-[10px] text-[#525650]">
                CMD+K
              </span>
            </button>

            {/* Controls Group */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Base Town Chip */}
              <button
                type="button"
                onClick={() => setIsFilterOpen(true)}
                className="min-h-[46px] bg-white border border-[#e6e1d8] hover:border-[#153e31]/40 rounded-[10px] px-3.5 py-1.5 atlas-shadow-sm flex items-center gap-2.5 transition-all duration-200 atlas-ease cursor-pointer"
              >
                <img src="/assets/figma/v2/s1-imgContainer1.svg" alt="" width={14} height={14} />
                <div className="text-left">
                  <div className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[#181917] leading-[16px]">
                    <span>
                      {language === 'ta' ? activeTownLabel : `Base: ${activeTownLabel}`}
                    </span>
                    <img src="/assets/figma/v2/s1-imgContainer2.svg" alt="" width={7} height={4} />
                  </div>
                  <p className="font-tamil text-[10px] text-[#525650] leading-[13px] mt-0.5">
                    அடித்தள நகரம்
                  </p>
                </div>
              </button>

              {/* Within Minutes Chip */}
              <button
                type="button"
                onClick={() => setIsFilterOpen(true)}
                className="min-h-[46px] bg-white border border-[#e6e1d8] hover:border-[#153e31]/40 rounded-[10px] px-3.5 py-1.5 atlas-shadow-sm flex items-center gap-2.5 transition-all duration-200 atlas-ease cursor-pointer"
              >
                <img src="/assets/figma/v2/s1-imgContainer3.svg" alt="" width={15} height={15} />
                <div className="text-left">
                  <div className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[#181917] leading-[16px] tabular-nums">
                    <span>
                      {language === 'ta'
                        ? `${activeWithinMinutes} நிமி`
                        : `Within ${activeWithinMinutes} min`}
                    </span>
                    <img src="/assets/figma/v2/s1-imgContainer2.svg" alt="" width={7} height={4} />
                  </div>
                  <p className="font-tamil text-[10px] text-[#525650] leading-[13px] mt-0.5">
                    {activeWithinMinutes} நிமிடங்களுக்குள்
                  </p>
                </div>
              </button>

              {/* Filters Button -> S4 */}
              <button
                type="button"
                onClick={() => setIsFilterOpen(true)}
                className="min-h-[46px] bg-[#153e31] hover:bg-[#0e2c22] text-[#faf8f4] rounded-[10px] px-4 py-2 flex items-center gap-2 cursor-pointer transition-all duration-200 atlas-ease atlas-shadow-sm"
              >
                <img
                  src="/assets/figma/v2/s1-imgContainer4.svg"
                  alt=""
                  width={13}
                  height={13}
                  className="brightness-0 invert"
                />
                <div className="text-left">
                  <div className="flex items-center gap-1.5 text-[12.5px] font-semibold">
                    <span>{language === 'ta' ? 'வடிகட்டி' : 'Filters'}</span>
                    {activeFilterCount > 0 && (
                      <span className="bg-[#e1ede7] text-[#153e31] rounded-full px-1.5 py-0 text-[10px] font-mono font-bold">
                        {activeFilterCount}
                      </span>
                    )}
                  </div>
                </div>
              </button>

              {/* Survey / Contour Mode Switch */}
              <div className="hidden lg:flex items-center h-[46px] bg-[#eae6de] rounded-[10px] p-1 border border-[#e6e1d8]">
                <button
                  type="button"
                  onClick={() => setMapMode('survey')}
                  className={`h-full px-3 rounded-[7px] font-mono text-[10.5px] font-semibold uppercase tracking-[0.04em] cursor-pointer transition-all duration-200 atlas-ease ${
                    mapMode === 'survey'
                      ? 'bg-white text-[#181917] atlas-shadow-sm'
                      : 'text-[#525650] hover:text-[#181917]'
                  }`}
                >
                  SURVEY
                </button>
                <button
                  type="button"
                  onClick={() => setMapMode('contour')}
                  className={`h-full px-3 rounded-[7px] font-mono text-[10.5px] font-semibold uppercase tracking-[0.04em] cursor-pointer transition-all duration-200 atlas-ease ${
                    mapMode === 'contour'
                      ? 'bg-white text-[#181917] atlas-shadow-sm'
                      : 'text-[#525650] hover:text-[#181917]'
                  }`}
                >
                  CONTOUR
                </button>
              </div>

              {/* Use My Location -> S9 */}
              {liveLocationEnabled ? (
                <div className="min-h-[46px] bg-[#e1ede7] border border-[#b9d6c8] rounded-[10px] px-3.5 py-1.5 flex items-center gap-2 text-[11px] font-mono text-[#153e31]">
                  <span className="size-[7px] rounded-full bg-[#1d7a4c] animate-pulse shrink-0" />
                  <span className="font-semibold uppercase tabular-nums">
                    {userPosition
                      ? `LIVE · ${userPosition.lat.toFixed(4)}°, ${userPosition.lon.toFixed(4)}°`
                      : liveUpdatedAt
                        ? `LIVE · ${liveUpdatedAt}`
                        : 'LIVE ON'}
                  </span>
                  {liveTelegramNote && (
                    <span className="hidden xl:inline text-[#1e4e3f]">· {liveTelegramNote}</span>
                  )}
                  {userPosition && (
                    <button
                      type="button"
                      onClick={() => {
                        setMapCenter([userPosition.lon, userPosition.lat]);
                        setMapZoom(zoomForRadius(nearbyRadiusRef.current));
                      }}
                      className="px-2 py-1 rounded-[6px] bg-white border border-[#b9d6c8] text-[#153e31] font-semibold uppercase hover:bg-[#faf8f4] cursor-pointer transition-colors"
                    >
                      {language === 'ta' ? 'மையம்' : 'Center'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={stopLiveTracking}
                    className="px-2 py-1 rounded-[6px] bg-white border border-[#cfc9bd] text-[#181917] font-semibold uppercase hover:bg-[#f2efe9] cursor-pointer transition-colors"
                  >
                    {language === 'ta' ? 'நிறுத்து' : 'Stop'}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsLocationModalOpen(true)}
                  className="min-h-[46px] bg-white border border-[#e6e1d8] hover:border-[#153e31]/40 rounded-[10px] px-3.5 py-2 atlas-shadow-sm flex items-center gap-2 text-[12px] font-semibold text-[#153e31] cursor-pointer transition-all duration-200 atlas-ease"
                >
                  <img src="/assets/figma/v2/s1-imgContainer13.svg" alt="" width={13} height={13} />
                  <span>{language === 'ta' ? 'என் இடம்' : 'Use my location'}</span>
                </button>
              )}
            </div>

            {/* Nearby radius control, shown once the device position is known */}
            {userPosition && (
              <div className="w-full flex flex-wrap items-center gap-x-3 gap-y-2 pt-3 mt-1 border-t border-[#e6e1d8]">
                <span className="font-mono text-[10.5px] uppercase tracking-[0.04em] text-[#525650]">
                  {language === 'ta' ? 'அருகிலுள்ள சுற்றளவு' : 'Nearby radius'}
                </span>
                <div className="flex items-center bg-[#eae6de] rounded-[8px] p-0.5 border border-[#e6e1d8]">
                  {NEARBY_RADII.map((radius) => (
                    <button
                      key={radius}
                      type="button"
                      disabled={isNearbyLoading}
                      onClick={() => handleRadiusChange(radius)}
                      aria-pressed={nearbyRadiusM === radius}
                      className={`px-2.5 py-1 rounded-[6px] font-mono text-[10.5px] font-semibold uppercase cursor-pointer transition-all duration-200 disabled:opacity-60 ${
                        nearbyRadiusM === radius
                          ? 'bg-white text-[#153e31] atlas-shadow-sm'
                          : 'text-[#525650] hover:text-[#181917]'
                      }`}
                    >
                      {radius / 1000} km
                    </button>
                  ))}
                </div>
                <span className="font-mono text-[11px] text-[#41453f] tabular-nums">
                  {isNearbyLoading
                    ? language === 'ta'
                      ? 'தேடுகிறது…'
                      : 'SCANNING…'
                    : language === 'ta'
                      ? `${places.length} சுற்றுலா இடங்கள்`
                      : `${places.length} tourist spots`}
                </span>
                <button
                  type="button"
                  onClick={clearNearby}
                  className="ml-auto font-mono text-[11px] uppercase text-[#525650] underline underline-offset-2 hover:text-[#153e31] cursor-pointer"
                >
                  {language === 'ta' ? 'அழி' : 'Clear'}
                </button>
              </div>
            )}
          </div>
        </div>

        {outOfRegionMsg && (
          <div className="mb-4 px-4 py-3 rounded-[10px] bg-[#fbf1dc] border border-[#f0dba8] flex items-center justify-between gap-4 text-[13px] text-[#855108]">
            <span>{outOfRegionMsg}</span>
            <button
              type="button"
              onClick={() => {
                setOutOfRegionMsg(null);
                setIsFilterOpen(true);
              }}
              className="font-mono text-[11px] font-bold uppercase underline cursor-pointer shrink-0"
            >
              {language === 'ta' ? 'நகரத்தைத் தேர்ந்தெடு' : 'Choose Base Town'}
            </button>
          </div>
        )}

        {/* Main Split Grid: Left Verified Places List + Right Map Canvas */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Left Panel (4 cols on desktop) */}
          <aside className="lg:col-span-5 xl:col-span-4 2xl:col-span-3 flex flex-col bg-[#f2efe9]/75 border border-[#e6e1d8] rounded-[14px] overflow-hidden min-h-0 atlas-split-panel atlas-shadow-sm">
            {/* Count & Perimeter Header */}
            <div className="px-5 pt-5 pb-4 bg-white border-b border-[#e6e1d8]">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-2">
                  <span className="size-[8px] rounded-full bg-[#153e31]" />
                  <h1 className="font-display text-[19px] font-semibold tracking-[-0.015em] text-[#181917] tabular-nums">
                    {language === 'ta'
                      ? `${places.length} சரிபார்க்கப்பட்ட இடங்கள்`
                      : `${places.length} verified places`}
                  </h1>
                </div>
                <span className="font-mono text-[10px] font-medium uppercase px-2.5 py-1 bg-[#f2efe9] border border-[#e6e1d8] rounded-full text-[#525650]">
                  {nearbyActive
                    ? `RADIAL ${Math.round(nearbyRadiusM / 1000)}KM`
                    : 'RADIAL 60KM'}
                </span>
              </div>

              <p className="text-[12.5px] leading-[1.45] text-[#525650]">
                {nearbyActive
                  ? language === 'ta'
                    ? 'உங்கள் தற்போதைய இருப்பிடத்திலிருந்து நேர் தூரப்படி'
                    : 'Sorted by straight-line distance from your position'
                  : activeTownObj
                    ? language === 'ta'
                      ? `${activeTownObj.name.ta} இலிருந்து ${activeWithinMinutes} நிமிடங்களில்`
                      : `Within ${activeWithinMinutes} min drive perimeter of ${activeTownObj.name.en}`
                    : language === 'ta'
                      ? 'கோயம்புத்தூர் மாவட்டம் மற்றும் 60 கி.மீ சுற்றளவு'
                      : 'Coimbatore District & 60 km verified perimeter'}
              </p>

              <div className="mt-2 flex items-center justify-between text-[11px] text-[#7d8179]">
                <span className="tabular-nums">
                  {language === 'ta'
                    ? `சரிபார்ப்பு ${latestVerifiedDate}`
                    : `Audited ${latestVerifiedDate}`}
                </span>
              </div>

              {/* Quick Facet Strip */}
              <div className="mt-3.5 flex items-center gap-1.5 overflow-x-auto pb-1 atlas-scroll">
                <button
                  type="button"
                  onClick={() => setActiveFacets([])}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-semibold uppercase tracking-[0.03em] whitespace-nowrap cursor-pointer transition-all duration-200 atlas-ease ${
                    activeFacets.length === 0
                      ? 'bg-[#153e31] text-[#faf8f4] atlas-shadow-sm'
                      : 'bg-[#f2efe9] text-[#525650] hover:bg-[#eae6de]'
                  }`}
                >
                  {language === 'ta' ? `அனைத்து (${places.length})` : `ALL (${places.length})`}
                </button>
                {FACETS.map((facet) => {
                  const selected = activeFacets.includes(facet);
                  const label = language === 'ta' ? FACET_META[facet].ta : FACET_META[facet].en;
                  return (
                    <button
                      key={facet}
                      type="button"
                      onClick={() =>
                        setActiveFacets(
                          selected
                            ? activeFacets.filter((f) => f !== facet)
                            : [...activeFacets, facet],
                        )
                      }
                      className={`px-3 py-1.5 rounded-full text-[11px] font-semibold uppercase tracking-[0.03em] whitespace-nowrap cursor-pointer transition-all duration-200 atlas-ease ${
                        selected
                          ? 'bg-[#e1ede7] text-[#153e31] border border-[#b9d6c8]'
                          : 'bg-[#f2efe9] text-[#525650] border border-transparent hover:bg-[#eae6de]'
                      } ${language === 'ta' ? 'font-tamil' : ''}`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Scrollable Places List */}
            <div className="flex-1 overflow-y-auto p-3.5 space-y-3 atlas-scroll">
              {isLoading && (
                <>
                  {[1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="bg-white rounded-[12px] p-3.5 border border-[#e6e1d8] animate-pulse flex gap-3.5"
                    >
                      <div className="size-[76px] rounded-[10px] bg-[#eae6de] shrink-0" />
                      <div className="flex-1 space-y-2 py-1">
                        <div className="h-4 bg-[#eae6de] rounded w-3/4" />
                        <div className="h-3 bg-[#f2efe9] rounded w-1/2" />
                        <div className="h-3 bg-[#f2efe9] rounded w-2/3" />
                      </div>
                    </div>
                  ))}
                </>
              )}

              {!isLoading && errorMsg && (
                <div className="bg-white rounded-[12px] p-5 border border-[#e6e1d8] text-center atlas-shadow-sm">
                  <p className="text-[13px] text-[#8e2c1b] mb-3">{errorMsg}</p>
                  <button
                    type="button"
                    onClick={loadPlaces}
                    className="px-4 py-2 rounded-[10px] bg-[#153e31] hover:bg-[#0e2c22] text-[#faf8f4] text-[12px] font-semibold cursor-pointer transition-colors"
                  >
                    Retry
                  </button>
                </div>
              )}

              {!isLoading && !errorMsg && places.length === 0 && (
                <div className="bg-white rounded-[12px] p-6 border border-[#e6e1d8] text-center space-y-3 atlas-shadow-sm">
                  <p className="text-[14px] font-medium text-[#181917]">
                    {language === 'ta'
                      ? 'பொருந்தும் இடங்கள் இல்லை. நேரத்தை அதிகரிக்கவும்.'
                      : 'No verified places match. Try a wider reach or another base town.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => handleApplyFilters({ baseTown: null, withinMinutes: 60, facets: [] })}
                    className="px-4 py-2 rounded-[10px] bg-[#153e31] hover:bg-[#0e2c22] text-[#faf8f4] text-[12px] font-semibold cursor-pointer transition-colors"
                  >
                    {language === 'ta' ? 'அனைத்தையும் காட்டு' : 'Reset Filters'}
                  </button>
                </div>
              )}

              {!isLoading &&
                // Combine verified places and social places for display
                listPlaces.map((item, index) => {
                  // Determine if this is a social place or verified place
                  const isSocial = socialSlugs.has(item.slug);
                  const isSelected = selectedPlace?.slug === item.slug;

                  let distText: string;
                  if (item.distance?.kind === 'ROAD') {
                    distText = `${item.distance.roadKm} km · ${item.distance.driveMinutes} min`;
                  } else if (item.distance?.kind === 'CROW') {
                    distText = `${(item.distance.crowM / 1000).toFixed(1)} km (${language === 'ta' ? 'நேர் தூரம்' : 'straight-line'})`;
                  } else if (userPosition) {
                    const toRad = (deg: number) => (deg * Math.PI) / 180;
                    const dLat = toRad(item.accessPoint.lat - userPosition.lat);
                    const dLon = toRad(item.accessPoint.lon - userPosition.lon);
                    const sinLat = Math.sin(dLat / 2);
                    const sinLon = Math.sin(dLon / 2);
                    const h =
                      sinLat * sinLat +
                      Math.cos(toRad(userPosition.lat)) *
                        Math.cos(toRad(item.accessPoint.lat)) *
                        sinLon *
                        sinLon;
                    const crowdM = 2 * 6_371_008.8 * Math.asin(Math.min(1, Math.sqrt(h)));
                    distText = `${(crowdM / 1000).toFixed(1)} km (${language === 'ta' ? 'நேர் தூரம்' : 'straight-line'})`;
                  } else {
                    distText = 'COIMBATORE';
                  }

                  const handleClick = () => {
                    setSelectedPlace(isSelected ? null : item);
                    if (item.accessPoint.lon && item.accessPoint.lat) {
                      setMapCenter([item.accessPoint.lon, item.accessPoint.lat]);
                      setMapZoom(11.5);
                    }
                    // Show photo gallery with the place's photos
                    setShowPhotoGallery(true);
                  };

                  return (
                    <div
                      key={item.slug}
                      onClick={handleClick}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleClick();
                        }
                      }}
                      className={`group bg-white rounded-[12px] p-3.5 border transition-all duration-200 atlas-ease cursor-pointer flex gap-3.5 ${
                        isSelected
                          ? 'border-[#153e31] ring-1 ring-[#153e31]/30 atlas-shadow-card'
                          : 'border-[#e6e1d8] hover:border-[#cfc9bd] hover:-translate-y-[1px] hover:shadow-[0_6px_18px_-6px_rgba(21,62,49,0.12)] atlas-shadow-sm'
                      }`}
                    >
                      <div className="size-[76px] rounded-[10px] bg-[#eae6de] border border-[#e6e1d8] overflow-hidden shrink-0 flex items-center justify-center">
                        {item.thumbnailUrl ? (
                          <img
                            src={item.thumbnailUrl}
                            alt=""
                            className="w-full h-full object-cover transition-transform duration-300 atlas-ease group-hover:scale-[1.05]"
                          />
                        ) : (
                          <span className="font-mono text-[9px] text-[#7d8179]">ARCHIVE</span>
                        )}
                      </div>

                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h2 className="font-display text-[15.5px] leading-[1.25] font-semibold tracking-[-0.01em] text-[#181917] truncate">
                              {item.name[language]}
                            </h2>
                            <p className="font-tamil text-[12px] leading-[1.45] text-[#525650] truncate mt-0.5">
                              {item.name[language === 'ta' ? 'en' : 'ta']}
                            </p>
                          </div>
                          {isSocial ? (
                            <span className="inline-flex shrink-0 items-center rounded-full border border-[#e4cbb8] bg-[#f4e8df] px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.04em] text-[#7b3f2a]">
                              SOCIAL
                            </span>
                          ) : (
                            <AccessBadge status={item.accessStatus} lang={language} size="xs" />
                          )}
                        </div>

                        <div className="mt-1.5 flex items-center gap-1.5 text-[12px] font-medium text-[#41453f] truncate tabular-nums">
                          <img
                            src="/assets/figma/v2/s1-imgContainer6.svg"
                            alt=""
                            width={9}
                            height={10}
                            className="shrink-0 opacity-75"
                          />
                          <span className="truncate">{distText}</span>
                        </div>

                        <div className="mt-2 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 overflow-hidden">
                            {/* Show facet badges only for verified places; social places have empty facets */}
                            {!isSocial && item.facets?.length > 0 && item.facets.slice(0, 2).map((facet) => (
                              <FacetBadge key={facet} facet={facet} lang={language} />
                            ))}
                            {isSocial && (
                              <span className="text-[10px] text-[#7d8179]">
                                <span className="opacity-50">social</span>
                              </span>
                            )}
                          </div>
                          <span className="font-mono text-[10px] text-[#7d8179] shrink-0">
                            #{String(index + 1).padStart(2, '0')}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
            </div>

            {/* Bottom Coverage Bar */}
            <div className="px-5 py-3 bg-[#eae6de]/75 border-t border-[#e6e1d8] flex items-center justify-between font-mono text-[11px]">
              <span className="text-[#525650] tabular-nums">
                VERIFIED RECORDS: {places.length}
                {socialCards.length > 0 ? ` · SOCIAL: ${socialCards.length}` : ''}
              </span>
              <Link
                href="/trip-pack"
                className="text-[#153e31] font-semibold hover:underline no-underline"
              >
                {language === 'ta' ? 'பயணத் தொகுப்பு ↓' : 'TRIP PACK ↓'}
              </Link>
            </div>
          </aside>

          {/* Right Map Canvas (7/8/9 cols on desktop) */}
          <section className="lg:col-span-7 xl:col-span-8 2xl:col-span-9 relative h-[460px] atlas-split-panel rounded-[14px] overflow-hidden border border-[#e6e1d8] bg-[#eae6de] atlas-shadow-sm">
            <MapCanvas
              initialCenter={mapCenter}
              initialZoom={mapZoom}
              places={places}
              selectedSlug={selectedPlace?.slug ?? null}
              hull={hull}
              variant={mapMode}
              onPlaceClick={handlePinClick}
              onUseLocationClick={() => setIsLocationModalOpen(true)}
              userLocation={userPosition}
              nearbyRadiusM={nearbyActive ? nearbyRadiusM : null}
              socialPlaces={visibleSocialPlaces}
              socialMediaPins={socialMediaPins}
            />

            {/* Cartographic Legend Overlay */}
            <div className="hidden sm:block absolute top-4 right-4 z-10 bg-white/95 backdrop-blur-md border border-[#e6e1d8] rounded-[12px] atlas-shadow-card p-3.5 max-w-[235px]">
              <div className="flex items-center justify-between gap-3 pb-2 mb-2 border-b border-[#e6e1d8] font-mono text-[10px] text-[#525650]">
                <span className="font-semibold tracking-[0.04em]">CARTOGRAPHIC LEGEND</span>
                <span>WGS84</span>
              </div>
              <div className="space-y-1.5 text-[11.5px] text-[#181917]">
                <div className="flex items-center gap-2">
                  <span className="size-[8px] rounded-[2px] bg-[#784b1c] shrink-0" />
                  <span>Regional Base Town</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="size-[8px] rounded-full bg-[#153e31] shrink-0" />
                  <span>Audited Field Site (OPEN)</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="size-[8px] rounded-full bg-[#c98212] shrink-0" />
                  <span>Seasonal / Permit</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-3 border-t border-dashed border-[#153e31] shrink-0" />
                  <span>Transit Isocline ({activeWithinMinutes}m)</span>
                </div>
                {userPosition && (
                  <>
                    <div className="flex items-center gap-2">
                      <span className="size-[8px] rounded-full bg-[#1d6ff2] ring-2 ring-white shrink-0" />
                      <span>Your location</span>
                    </div>
                    {nearbyActive && (
                      <div className="flex items-center gap-2">
                        <span className="w-3 border-t-2 border-dashed border-[#153e31] shrink-0" />
                        <span>Nearby radius ({Math.round(nearbyRadiusM / 1000)} km)</span>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* S5 Floating Preview Card */}
            {selectedPlace && (
              <div className="absolute bottom-4 left-4 right-4 sm:right-auto z-20">
                <PreviewCard
                  place={selectedPlace}
                  language={language}
                  onDismiss={() => setSelectedPlace(null)}
                />
              </div>
            )}

            {/* Photo Gallery - shows when place has photos */}
            {showPhotoGallery && selectedPlace && (selectedPlace.photos?.length ?? 0) > 0 && (
              <PhotoGallery
                photos={selectedPlace.photos ?? []}
                language={language}
                onClose={() => setShowPhotoGallery(false)}
              />
            )}
          </section>
        </div>
      </div>

      {/* S2 Search Entry Overlay */}
      <SearchOverlay isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />

      {/* S4 Filter Sheet Modal */}
      <FilterModal
        isOpen={isFilterOpen}
        onClose={() => setIsFilterOpen(false)}
        onApply={handleApplyFilters}
        baseTowns={towns}
        activeBaseTown={activeBaseTown}
        activeWithinMinutes={activeWithinMinutes}
        activeFacets={activeFacets}
        language={language}
        initialCount={places.length}
      />

      {/* S9 Location Explainer Modal */}
      {isLocationModalOpen && (
        <LocationExplainer
          asModal
          language={language}
          onSuccess={handleLocationSuccess}
          onStartLive={handleStartLive}
          onChooseBaseTown={() => {
            setIsLocationModalOpen(false);
            setIsFilterOpen(true);
          }}
          onClose={() => setIsLocationModalOpen(false)}
        />
      )}
    </AppShell>
  );
}
