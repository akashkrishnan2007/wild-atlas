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
import { FACETS, FACET_META } from '@/lib/taxonomy';
import {
  useAppStore,
  type Facet,
  type LocationUpdateResponse,
  type NearbyResponse,
  type PlaceCard,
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
  } = useAppStore();

  const [places, setPlaces] = useState<PlaceCard[]>([]);
  const [towns, setTowns] = useState<TownCard[]>([]);
  const [hull, setHull] = useState<GeoJSONGeometry | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [outOfRegionMsg, setOutOfRegionMsg] = useState<string | null>(null);

  const [selectedPlace, setSelectedPlace] = useState<PlaceCard | null>(null);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);
  const [mapMode, setMapMode] = useState<'survey' | 'contour'>('survey');
  const [mapCenter, setMapCenter] = useState<[number, number]>([76.9558, 10.66]);
  const [mapZoom, setMapZoom] = useState<number>(9.5);
  const [nearbyActive, setNearbyActive] = useState(false);
  const [nearbyRadiusM, setNearbyRadiusM] = useState<NearbyRadius>(25000);
  const [userPosition, setUserPosition] = useState<{ lat: number; lon: number } | null>(null);
  const [isNearbyLoading, setIsNearbyLoading] = useState(false);
  const [liveUpdatedAt, setLiveUpdatedAt] = useState<string | null>(null);
  const [liveTelegramNote, setLiveTelegramNote] = useState<string | null>(null);

  const watchIdRef = useRef<number | null>(null);
  const sessionIdRef = useRef<string | null>(null);
  const lastSentRef = useRef<{ lat: number; lon: number; ts: number } | null>(null);
  const hiddenTimeoutRef = useRef<number | null>(null);
  const userPositionRef = useRef<{ lat: number; lon: number } | null>(null);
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
          setNearbyActive(false);
          setOutOfRegionMsg(
            language === 'ta'
              ? 'வைல்ட் அட்லஸ் கோயம்புத்தூர் மாவட்டம் மற்றும் 60 கி.மீ சுற்றளவை மட்டுமே கொண்டுள்ளது.'
              : 'Wild Atlas covers Coimbatore district and 60 km around it.',
          );
        } else {
          setOutOfRegionMsg(null);
          setPlaces(nearby.places);
          setHull(nearby.hull);
          setNearbyActive(true);
        }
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
      const existing = places.find((p) => p.slug === properties.slug);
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
    [places],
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
      userPositionRef.current = origin;
    }

    const radius = isNearbyRadius(nearby.meta.radiusM)
      ? nearby.meta.radiusM
      : nearbyRadiusRef.current;
    setNearbyRadiusM(radius);
    nearbyRadiusRef.current = radius;

    if (!nearby.inRegion) {
      setNearbyActive(false);
      setOutOfRegionMsg(
        language === 'ta'
          ? 'வைல்ட் அட்லஸ் கோயம்புத்தூர் மாவட்டம் மற்றும் 60 கி.மீ சுற்றளவை மட்டுமே கொண்டுள்ளது.'
          : 'Wild Atlas covers Coimbatore district and 60 km around it.',
      );
      if (origin) {
        setMapCenter([origin.lon, origin.lat]);
        setMapZoom(zoomForRadius(radius));
      }
      return;
    }

    setOutOfRegionMsg(null);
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
          setNearbyActive(false);
          setOutOfRegionMsg(
            language === 'ta'
              ? 'வைல்ட் அட்லஸ் கோயம்புத்தூர் மாவட்டம் மற்றும் 60 கி.மீ சுற்றளவை மட்டுமே கொண்டுள்ளது.'
              : 'Wild Atlas covers Coimbatore district and 60 km around it.',
          );
        } else {
          setOutOfRegionMsg(null);
          setPlaces(nearby.places);
          setHull(nearby.hull);
          setNearbyActive(true);
        }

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
    userPositionRef.current = null;
    setNearbyRadiusM(25000);
    nearbyRadiusRef.current = 25000;
    setNearbyActive(false);
    setMapCenter([76.9558, 10.66]);
    setMapZoom(9.5);
    void loadPlaces();
  }, [loadPlaces]);

  const applyLiveUpdateResult = useCallback(
    (res: LocationUpdateResponse, coords?: { lat: number; lon: number }) => {
      sessionIdRef.current = res.session.id;
      const nowLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setLiveUpdatedAt(nowLabel);

      if (coords) {
        setUserPosition(coords);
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
        setNearbyActive(false);
        setOutOfRegionMsg(
          language === 'ta'
            ? 'வைல்ட் அட்லஸ் கோயம்புத்தூர் மாவட்டம் மற்றும் 60 கி.மீ சுற்றளவை மட்டுமே கொண்டுள்ளது.'
            : 'Wild Atlas covers Coimbatore district and 60 km around it.',
        );
        if (coords) {
          setMapCenter([coords.lon, coords.lat]);
          setMapZoom(zoomForRadius(res.radiusM));
        }
        return;
      }

      setOutOfRegionMsg(null);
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
    [language],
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
    setLiveUpdatedAt(null);
    setLiveTelegramNote(null);
    setLiveLocationEnabled(false);
    api.stopLocation(sid).catch(() => {});
  }, [setLiveLocationEnabled]);

  const handleStartLive = useCallback(
    (initial: LocationUpdateResponse, origin?: { lat: number; lon: number }) => {
      setIsLocationModalOpen(false);
      lastSentRef.current = { lat: 0, lon: 0, ts: Date.now() };
      applyLiveUpdateResult(initial, origin);
      setLiveLocationEnabled(true);
    },
    [applyLiveUpdateResult, setLiveLocationEnabled],
  );

  useEffect(() => {
    if (!liveLocationEnabled) return;
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setLiveLocationEnabled(false);
      return;
    }

    const handleFix = async (pos: GeolocationPosition) => {
      const lat = pos.coords.latitude;
      const lon = pos.coords.longitude;
      const now = Date.now();
      const last = lastSentRef.current;

      // The marker should follow the device immediately, even while the
      // distance/interval throttle skips a network refresh.
      setUserPosition({ lat, lon });
      userPositionRef.current = { lat, lon };

      if (last) {
        const elapsed = now - last.ts;
        if (elapsed < 10_000) return;
        const movedM =
          last.lat === 0 && last.lon === 0 ? 0 : metersBetween(last.lat, last.lon, lat, lon);
        if (movedM < 250 && elapsed < 60_000) return;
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
      () => {
        stopLiveTracking();
      },
      { enableHighAccuracy: false, maximumAge: 30_000, timeout: 15_000 },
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
      <div className="atlas-container pb-6 lg:pb-8">
        {/* Recessed Editorial Control Bar */}
        <div className="bg-[#f6f3ef] border border-[#e5e2de] rounded-[4px] px-4 md:px-6 py-3 my-4 shadow-[0px_1px_1px_rgba(0,0,0,0.05)]">
          <div className="flex flex-wrap items-center gap-3">
            {/* Search Input Trigger -> S2 */}
            <button
              type="button"
              onClick={() => setIsSearchOpen(true)}
              className="flex-1 min-w-[220px] xl:max-w-[620px] bg-white border border-[#e5e2de] rounded-[8px] px-4 py-2 shadow-[0px_1px_1px_rgba(0,0,0,0.05)] flex items-center gap-3 text-left hover:border-[#003729]/40 transition-colors cursor-pointer"
            >
              <img
                src="/assets/figma/v2/s1-imgContainer.svg"
                alt=""
                width={15}
                height={15}
                className="shrink-0"
              />
              <div className="flex-1 min-w-0">
                <p className="text-[14px] text-[#1c1c1a] leading-[20px] truncate">
                  {language === 'ta'
                    ? 'இடம், நகரம், அருவி தேடுங்கள்…'
                    : 'Search a place, a town, a waterfall…'}
                </p>
                <p className="font-tamil text-[11px] text-[#5c5f5a] leading-[14px] truncate">
                  {language === 'ta'
                    ? 'தமிழ் அல்லது ஆங்கிலத்தில் தேடுங்கள்'
                    : 'இடம், நகரம், அருவி தேடுங்கள்…'}
                </p>
              </div>
              <span className="hidden sm:inline-block bg-[#f0edea] px-2 py-0.5 rounded-[2px] font-mono text-[11px] text-[#5c5f5a]">
                CMD+K
              </span>
            </button>

            {/* Controls Group */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Base Town Chip */}
              <button
                type="button"
                onClick={() => setIsFilterOpen(true)}
                className="bg-white border border-[#e5e2de] rounded-[8px] px-3.5 py-1.5 shadow-[0px_1px_1px_rgba(0,0,0,0.05)] flex items-center gap-2.5 hover:border-[#003729]/40 cursor-pointer"
              >
                <img src="/assets/figma/v2/s1-imgContainer1.svg" alt="" width={14} height={14} />
                <div className="text-left">
                  <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#1c1c1a]">
                    <span>
                      {language === 'ta' ? activeTownLabel : `Base: ${activeTownLabel}`}
                    </span>
                    <img src="/assets/figma/v2/s1-imgContainer2.svg" alt="" width={7} height={4} />
                  </div>
                  <p className="font-tamil text-[10px] text-[#5c5f5a] leading-[12px]">
                    அடித்தள நகரம்
                  </p>
                </div>
              </button>

              {/* Within Minutes Chip */}
              <button
                type="button"
                onClick={() => setIsFilterOpen(true)}
                className="bg-white border border-[#e5e2de] rounded-[8px] px-3.5 py-1.5 shadow-[0px_1px_1px_rgba(0,0,0,0.05)] flex items-center gap-2.5 hover:border-[#003729]/40 cursor-pointer"
              >
                <img src="/assets/figma/v2/s1-imgContainer3.svg" alt="" width={15} height={15} />
                <div className="text-left">
                  <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#1c1c1a]">
                    <span>
                      {language === 'ta'
                        ? `${activeWithinMinutes} நிமி`
                        : `Within ${activeWithinMinutes} min`}
                    </span>
                    <img src="/assets/figma/v2/s1-imgContainer2.svg" alt="" width={7} height={4} />
                  </div>
                  <p className="font-tamil text-[10px] text-[#5c5f5a] leading-[12px]">
                    {activeWithinMinutes} நிமிடங்களுக்குள்
                  </p>
                </div>
              </button>

              {/* Filters Button -> S4 */}
              <button
                type="button"
                onClick={() => setIsFilterOpen(true)}
                className="bg-[#003729] hover:bg-[#1e4e3f] text-[#fcf9f5] rounded-[8px] px-3.5 py-2 flex items-center gap-2 cursor-pointer transition-colors"
              >
                <img
                  src="/assets/figma/v2/s1-imgContainer4.svg"
                  alt=""
                  width={13}
                  height={13}
                  className="brightness-0 invert"
                />
                <div className="text-left">
                  <div className="flex items-center gap-1.5 text-[12px] font-semibold">
                    <span>{language === 'ta' ? 'வடிகட்டி' : 'Filters'}</span>
                    {activeFilterCount > 0 && (
                      <span className="bg-[#bbedd9] text-[#003729] rounded-full px-1.5 py-0 text-[10px] font-mono font-bold">
                        {activeFilterCount}
                      </span>
                    )}
                  </div>
                </div>
              </button>

              {/* Survey / Contour Mode Switch */}
              <div className="hidden lg:flex items-center bg-[#ebe8e4] rounded-[6px] p-0.5 border border-[#e5e2de]">
                <button
                  type="button"
                  onClick={() => setMapMode('survey')}
                  className={`px-2.5 py-1.5 rounded-[4px] font-mono text-[10px] font-bold uppercase cursor-pointer ${
                    mapMode === 'survey'
                      ? 'bg-white text-[#1c1c1a] shadow-sm'
                      : 'text-[#5c5f5a]'
                  }`}
                >
                  SURVEY
                </button>
                <button
                  type="button"
                  onClick={() => setMapMode('contour')}
                  className={`px-2.5 py-1.5 rounded-[4px] font-mono text-[10px] font-bold uppercase cursor-pointer ${
                    mapMode === 'contour'
                      ? 'bg-white text-[#1c1c1a] shadow-sm'
                      : 'text-[#5c5f5a]'
                  }`}
                >
                  CONTOUR
                </button>
              </div>

              {/* Use My Location -> S9 */}
              {liveLocationEnabled ? (
                <div className="bg-[#e4eee9] border border-[#1e4e3f] rounded-[8px] px-3 py-1.5 flex items-center gap-2 text-[11px] font-mono text-[#003729]">
                  <span className="size-[7px] rounded-full bg-[#1e7a4c] animate-pulse shrink-0" />
                  <span className="font-semibold uppercase">
                    {liveUpdatedAt ? `LIVE · ${liveUpdatedAt}` : 'LIVE ON'}
                  </span>
                  {liveTelegramNote && (
                    <span className="hidden sm:inline text-[#1e4e3f]">· {liveTelegramNote}</span>
                  )}
                  <button
                    type="button"
                    onClick={stopLiveTracking}
                    className="ml-1 px-1.5 py-0.5 rounded-[4px] bg-white border border-[#717974] text-[#1c1c1a] font-semibold uppercase hover:bg-[#f6f3ef] cursor-pointer"
                  >
                    {language === 'ta' ? 'நிறுத்து' : 'Stop'}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsLocationModalOpen(true)}
                  className="bg-white border border-[#e5e2de] hover:border-[#003729] rounded-[8px] px-3 py-2 flex items-center gap-1.5 text-[11px] font-mono font-semibold uppercase text-[#003729] cursor-pointer"
                >
                  <img src="/assets/figma/v2/s1-imgContainer13.svg" alt="" width={13} height={13} />
                  <span>{language === 'ta' ? 'என் இடம்' : 'Use my location'}</span>
                </button>
              )}
            </div>

            {/* Nearby radius control, shown once the device position is known */}
            {userPosition && (
              <div className="w-full flex flex-wrap items-center gap-x-2.5 gap-y-2 pt-2.5 mt-0.5 border-t border-[#e5e2de]">
                <span className="font-mono text-[10px] uppercase tracking-[0.6px] text-[#5c5f5a]">
                  {language === 'ta' ? 'அருகிலுள்ள சுற்றளவு' : 'Nearby radius'}
                </span>
                <div className="flex items-center bg-[#ebe8e4] rounded-[6px] p-0.5 border border-[#e5e2de]">
                  {NEARBY_RADII.map((radius) => (
                    <button
                      key={radius}
                      type="button"
                      disabled={isNearbyLoading}
                      onClick={() => handleRadiusChange(radius)}
                      aria-pressed={nearbyRadiusM === radius}
                      className={`px-2.5 py-1 rounded-[4px] font-mono text-[10px] font-bold uppercase cursor-pointer transition-colors disabled:opacity-60 ${
                        nearbyRadiusM === radius
                          ? 'bg-white text-[#003729] shadow-sm'
                          : 'text-[#5c5f5a] hover:text-[#1c1c1a]'
                      }`}
                    >
                      {radius / 1000} km
                    </button>
                  ))}
                </div>
                <span className="font-mono text-[10px] text-[#404945]">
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
                  className="ml-auto font-mono text-[10px] uppercase text-[#5c5f5a] underline underline-offset-2 hover:text-[#003729] cursor-pointer"
                >
                  {language === 'ta' ? 'அழி' : 'Clear'}
                </button>
              </div>
            )}
          </div>
        </div>

        {outOfRegionMsg && (
          <div className="mb-4 p-3 rounded-[4px] bg-[#fef3c7] border border-[#fde68a] flex items-center justify-between gap-4 text-[13px] text-[#92400e]">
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
          <aside className="lg:col-span-5 xl:col-span-4 2xl:col-span-3 flex flex-col bg-[#f6f3ef] border border-[#e5e2de] rounded-[8px] overflow-hidden min-h-0 atlas-split-panel">
            {/* Count & Perimeter Header */}
            <div className="p-4 bg-white border-b border-[#e5e2de]">
              <div className="flex items-center justify-between gap-2 mb-1">
                <div className="flex items-center gap-2">
                  <span className="size-[8px] rounded-full bg-[#003729]" />
                  <h1 className="text-[16px] font-semibold text-[#1c1c1a]">
                    {language === 'ta'
                      ? `${places.length} சரிபார்க்கப்பட்ட இடங்கள்`
                      : `${places.length} verified places`}
                  </h1>
                </div>
                <span className="font-mono text-[10px] uppercase px-2 py-0.5 bg-[#f0edea] rounded-[2px] text-[#5c5f5a]">
                  {nearbyActive
                    ? `RADIAL ${Math.round(nearbyRadiusM / 1000)}KM`
                    : 'RADIAL 60KM'}
                </span>
              </div>

              <p className="text-[12px] text-[#5c5f5a]">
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

              <div className="mt-2 flex items-center justify-between font-mono text-[11px] text-[#5c5f5a]">
                <span>
                  {language === 'ta'
                    ? `சரிபார்ப்பு ${latestVerifiedDate}`
                    : `Audited ${latestVerifiedDate}`}
                </span>
              </div>

              {/* Quick Facet Strip */}
              <div className="mt-3 flex items-center gap-1.5 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setActiveFacets([])}
                  className={`px-2.5 py-1 rounded-[4px] font-mono text-[11px] font-bold uppercase whitespace-nowrap cursor-pointer ${
                    activeFacets.length === 0
                      ? 'bg-[#003729] text-white'
                      : 'bg-[#f6f3ef] text-[#5c5f5a] hover:bg-[#ebe8e4]'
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
                      className={`px-2.5 py-1 rounded-[4px] text-[11px] font-semibold uppercase whitespace-nowrap cursor-pointer transition-colors ${
                        selected
                          ? 'bg-[#bbedd9] text-[#003729]'
                          : 'bg-[#f6f3ef] text-[#5c5f5a] hover:bg-[#ebe8e4]'
                      } ${language === 'ta' ? 'font-tamil' : ''}`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Scrollable Places List */}
            <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
              {isLoading && (
                <>
                  {[1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="bg-white rounded-[6px] p-3 border border-[#e5e2de] animate-pulse flex gap-3"
                    >
                      <div className="size-[64px] rounded-[4px] bg-[#ebe8e4] shrink-0" />
                      <div className="flex-1 space-y-2 py-1">
                        <div className="h-4 bg-[#ebe8e4] rounded w-3/4" />
                        <div className="h-3 bg-[#f0edea] rounded w-1/2" />
                        <div className="h-3 bg-[#f0edea] rounded w-2/3" />
                      </div>
                    </div>
                  ))}
                </>
              )}

              {!isLoading && errorMsg && (
                <div className="bg-white rounded-[6px] p-4 border border-[#e5e2de] text-center">
                  <p className="text-[13px] text-[#93000a] mb-2">{errorMsg}</p>
                  <button
                    type="button"
                    onClick={loadPlaces}
                    className="px-3 py-1.5 rounded-[4px] bg-[#003729] text-white font-mono text-[11px] uppercase cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              )}

              {!isLoading && !errorMsg && places.length === 0 && (
                <div className="bg-white rounded-[6px] p-5 border border-[#e5e2de] text-center space-y-2">
                  <p className="text-[14px] font-medium text-[#1c1c1a]">
                    {language === 'ta'
                      ? 'பொருந்தும் இடங்கள் இல்லை. நேரத்தை அதிகரிக்கவும்.'
                      : 'No verified places match. Try a wider reach or another base town.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => handleApplyFilters({ baseTown: null, withinMinutes: 60, facets: [] })}
                    className="px-3 py-1.5 rounded-[4px] bg-[#003729] text-white font-mono text-[11px] uppercase cursor-pointer"
                  >
                    {language === 'ta' ? 'அனைத்தையும் காட்டு' : 'Reset Filters'}
                  </button>
                </div>
              )}

              {!isLoading &&
                places.map((place, index) => {
                  const isSelected = selectedPlace?.slug === place.slug;
                  const distText =
                    place.distance?.kind === 'ROAD'
                      ? `${place.distance.roadKm} km · ${place.distance.driveMinutes} min`
                      : place.distance?.kind === 'CROW'
                        ? `${(place.distance.crowM / 1000).toFixed(1)} km (${language === 'ta' ? 'நேர் தூரம்' : 'straight-line'})`
                        : place.accessPointLabel[language] || 'COIMBATORE';

                  return (
                    <div
                      key={place.slug}
                      onClick={() => {
                        setSelectedPlace(place);
                        if (place.accessPoint.lon && place.accessPoint.lat) {
                          setMapCenter([place.accessPoint.lon, place.accessPoint.lat]);
                          setMapZoom(11.5);
                        }
                      }}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedPlace(place);
                        }
                      }}
                      className={`bg-white rounded-[6px] p-3 border transition-all cursor-pointer flex gap-3 ${
                        isSelected
                          ? 'border-[#003729] ring-1 ring-[#003729] shadow-sm'
                          : 'border-[#e5e2de] hover:border-[#c0c8c3]'
                      }`}
                    >
                      <div className="size-[68px] rounded-[4px] bg-[#ebe8e4] overflow-hidden shrink-0 flex items-center justify-center">
                        {place.thumbnailUrl ? (
                          <img
                            src={place.thumbnailUrl}
                            alt=""
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="font-mono text-[9px] text-[#5c5f5a]">ARCHIVE</span>
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h2 className="text-[14px] font-semibold text-[#1c1c1a] truncate">
                              {language === 'ta' ? place.name.ta : place.name.en}
                            </h2>
                            <p className="font-tamil text-[12px] text-[#5c5f5a] truncate">
                              {language === 'ta' ? place.name.en : place.name.ta}
                            </p>
                          </div>
                          <AccessBadge status={place.accessStatus} lang={language} size="xs" />
                        </div>

                        <div className="mt-1.5 flex items-center gap-1.5 font-mono text-[11px] text-[#404945] truncate">
                          <img
                            src="/assets/figma/v2/s1-imgContainer6.svg"
                            alt=""
                            width={9}
                            height={10}
                            className="shrink-0"
                          />
                          <span className="truncate">{distText}</span>
                        </div>

                        <div className="mt-2 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1 overflow-hidden">
                            {place.facets.slice(0, 2).map((facet) => (
                              <FacetBadge key={facet} facet={facet} lang={language} />
                            ))}
                          </div>
                          <span className="font-mono text-[10px] text-[#717974] shrink-0">
                            #{String(index + 1).padStart(2, '0')}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
            </div>

            {/* Bottom Coverage Bar */}
            <div className="px-4 py-2.5 bg-[#ebe8e4]/80 border-t border-[#e5e2de] flex items-center justify-between font-mono text-[11px]">
              <span className="text-[#5c5f5a]">VERIFIED RECORDS: {places.length}</span>
              <Link
                href="/trip-pack"
                className="text-[#003729] font-bold hover:underline no-underline"
              >
                {language === 'ta' ? 'பயணத் தொகுப்பு ↓' : 'TRIP PACK ↓'}
              </Link>
            </div>
          </aside>

          {/* Right Map Canvas (7/8/9 cols on desktop) */}
          <section className="lg:col-span-7 xl:col-span-8 2xl:col-span-9 relative h-[460px] atlas-split-panel rounded-[8px] overflow-hidden border border-[#e5e2de] bg-[#ebe8e4]">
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
            />

            {/* Cartographic Legend Overlay */}
            <div className="hidden sm:block absolute top-4 right-4 z-10 bg-white/95 backdrop-blur-sm border border-[#e5e2de] rounded-[4px] shadow-md p-3 max-w-[230px]">
              <div className="flex items-center justify-between gap-3 pb-1.5 mb-2 border-b border-[#e5e2de] font-mono text-[10px] text-[#5c5f5a]">
                <span className="font-bold">CARTOGRAPHIC LEGEND</span>
                <span>WGS84</span>
              </div>
              <div className="space-y-1.5 text-[11px] text-[#1c1c1a]">
                <div className="flex items-center gap-2">
                  <span className="size-[8px] rounded-[2px] bg-[#784b1c] shrink-0" />
                  <span>Regional Base Town</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="size-[8px] rounded-full bg-[#003729] shrink-0" />
                  <span>Audited Field Site (OPEN)</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="size-[8px] rounded-full bg-[#b45309] shrink-0" />
                  <span>Seasonal / Permit</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-3 border-t border-dashed border-[#1e4e3f] shrink-0" />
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
                        <span className="w-3 border-t-2 border-dashed border-[#1e4e3f] shrink-0" />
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
