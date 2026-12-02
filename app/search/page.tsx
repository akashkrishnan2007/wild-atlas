'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AppShell } from '@/components/layout/AppShell';
import { MapCanvas } from '@/components/map/MapCanvas';
import { FilterModal } from '@/components/filters/FilterModal';
import { AccessBadge, FacetBadge } from '@/components/ui/Badges';
import { api } from '@/lib/api-client';
import { FACETS, FACET_META } from '@/lib/taxonomy';
import { getRecentSearches, pushRecentSearch } from '@/lib/recent-searches';
import {
  useAppStore,
  type Facet,
  type PlaceCard,
  type SearchResponse,
  type SocialRecommendResponse,
  type Suggestion,
  type TownCard,
} from '@/lib/store';
import type { PlaceGeoJSONProperties } from '@/lib/types';

export const dynamic = 'force-dynamic';

function formatDriveDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h} h ${m} m` : `${m} min`;
}

function SearchPageContent() {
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
  } = useAppStore();

  const urlQuery = searchParams.get('q') ?? '';
  const urlTown = searchParams.get('town');
  const urlWithin = searchParams.get('within');
  const urlFacets = searchParams.get('facets');

  const [inputQuery, setInputQuery] = useState(urlQuery);
  const [results, setResults] = useState<SearchResponse | null>(null);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [towns, setTowns] = useState<TownCard[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<'drive' | 'verified'>('drive');
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [socialData, setSocialData] = useState<SocialRecommendResponse | null>(null);
  const [socialLoading, setSocialLoading] = useState(false);
  const [instagramUrlInput, setInstagramUrlInput] = useState('');

  const loadSocialRecommendations = useCallback(
    async (opts?: { query?: string; instagramUrl?: string; lat?: number; lon?: number }) => {
      setSocialLoading(true);
      try {
        const res = await api.socialRecommend({
          query: opts?.query?.trim() || undefined,
          instagramUrl: opts?.instagramUrl?.trim() || undefined,
          lat: opts?.lat,
          lon: opts?.lon,
          radiusM: opts?.lat !== undefined ? 25000 : undefined,
          facets: activeFacets.length > 0 ? activeFacets : undefined,
        });
        setSocialData(res);
      } catch {
        // Keep catalog search resilient if external social APIs time out
      } finally {
        setSocialLoading(false);
      }
    },
    [activeFacets],
  );

  const handleUseNearestSocial = () => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) return;
    setSocialLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        void loadSocialRecommendations({
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          query: inputQuery || undefined,
        });
      },
      () => {
        setSocialLoading(false);
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 30000 },
    );
  };

  useEffect(() => {
    void loadSocialRecommendations({ query: urlQuery || undefined });
  }, [urlQuery, loadSocialRecommendations]);

  // Sync URL params into local/store state on change
  useEffect(() => {
    setInputQuery(urlQuery);
    if (urlTown !== null) setActiveBaseTown(urlTown || null);
    if (urlWithin) {
      const parsed = Number(urlWithin);
      if ([30, 60, 90, 120].includes(parsed)) setActiveWithinMinutes(parsed);
    }
    if (urlFacets !== null) {
      const parsedFacets = urlFacets
        .split(',')
        .filter((f): f is Facet => (FACETS as readonly string[]).includes(f));
      setActiveFacets(parsedFacets);
    }
  }, [urlQuery, urlTown, urlWithin, urlFacets, setActiveBaseTown, setActiveWithinMinutes, setActiveFacets]);

  useEffect(() => {
    setRecentSearches(getRecentSearches());
    api
      .towns(true)
      .then((res) => setTowns(res.towns))
      .catch(() => {});
  }, []);

  const executeSearch = useCallback(async () => {
    const q = urlQuery.trim();
    if (!q) {
      setResults(null);
      setApiError(null);
      return;
    }

    setIsLoading(true);
    setApiError(null);
    try {
      const res = await api.search({
        q,
        town: activeBaseTown || undefined,
        withinMinutes: activeWithinMinutes,
        facets: activeFacets.length > 0 ? activeFacets : undefined,
        lang: language,
      });
      setResults(res);
      pushRecentSearch(q);
      setRecentSearches(getRecentSearches());
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setIsLoading(false);
    }
  }, [urlQuery, activeBaseTown, activeWithinMinutes, activeFacets, language]);

  useEffect(() => {
    executeSearch();
  }, [executeSearch]);

  // Suggestions while typing on empty/entry state
  useEffect(() => {
    if (urlQuery.trim()) return;
    const trimmed = inputQuery.trim();
    if (!trimmed) {
      setSuggestions([]);
      return;
    }
    const t = setTimeout(async () => {
      try {
        const res = await api.suggest(trimmed, language);
        setSuggestions(res.suggestions);
      } catch {
        setSuggestions([]);
      }
    }, 200);
    return () => clearTimeout(t);
  }, [inputQuery, urlQuery, language]);

  const navigateWithParams = (next: {
    q?: string;
    town?: string | null;
    within?: number;
    facets?: Facet[];
  }) => {
    const params = new URLSearchParams();
    const qVal = next.q !== undefined ? next.q : urlQuery;
    const tVal = next.town !== undefined ? next.town : activeBaseTown;
    const wVal = next.within !== undefined ? next.within : activeWithinMinutes;
    const fVal = next.facets !== undefined ? next.facets : activeFacets;

    if (qVal.trim()) params.set('q', qVal.trim());
    if (tVal) params.set('town', tVal);
    if (wVal && wVal !== 60) params.set('within', String(wVal));
    if (fVal.length > 0) params.set('facets', fVal.join(','));
    const qs = params.toString();
    router.push(qs ? `/search?${qs}` : '/search');
  };

  const sortedPlaces = useMemo(() => {
    if (!results) return [];
    const list = [...results.places];
    if (sortBy === 'verified') {
      return list.sort((a, b) => (b.lastVerifiedAt || '').localeCompare(a.lastVerifiedAt || ''));
    }
    return list.sort((a, b) => {
      const da =
        a.distance?.kind === 'ROAD'
          ? a.distance.driveMinutes
          : a.distance?.kind === 'CROW'
            ? a.distance.crowM / 100
            : Number.MAX_SAFE_INTEGER;
      const db =
        b.distance?.kind === 'ROAD'
          ? b.distance.driveMinutes
          : b.distance?.kind === 'CROW'
            ? b.distance.crowM / 100
            : Number.MAX_SAFE_INTEGER;
      return da - db;
    });
  }, [results, sortBy]);

  const effectiveFacets = useMemo(() => {
    if (activeFacets.length > 0) return activeFacets;
    return results?.intent.facets ?? [];
  }, [activeFacets, results]);

  const effectiveTownSlug = activeBaseTown || results?.intent.townHint || null;

  const mapCenter = useMemo<[number, number]>(() => {
    const first = sortedPlaces[0];
    if (first && first.accessPoint.lon && first.accessPoint.lat) {
      return [first.accessPoint.lon, first.accessPoint.lat];
    }
    return [76.9558, 10.66];
  }, [sortedPlaces]);

  const handlePinClick = (props: PlaceGeoJSONProperties) => {
    setSelectedSlug(props.slug);
    router.push(`/place/${props.slug}`);
  };

  const hasCautionPlaces = sortedPlaces.some((p) => p.accessStatus !== 'OPEN');

  // Empty ?q= -> S2 inline search entry surface
  if (!urlQuery.trim()) {
    const placeSuggestions = suggestions.filter((s) => s.type === 'place');
    const townSuggestions = suggestions.filter((s) => s.type === 'town');
    const facetSuggestions = suggestions.filter((s) => s.type === 'facet');

    return (
      <AppShell activeNav="search">
        <div className="max-w-[896px] mx-auto px-4 md:px-6 py-8">
          <div className="bg-white rounded-[8px] border border-[#e5e2de] shadow-sm p-6 md:p-10 min-h-[540px] flex flex-col justify-between">
            <div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (inputQuery.trim()) navigateWithParams({ q: inputQuery });
                }}
                className="flex items-start gap-4 pb-6 border-b border-[#e5e2de]"
              >
                <Link
                  href="/map"
                  aria-label="Back to map"
                  className="size-[40px] rounded-[2px] flex items-center justify-center hover:bg-[#f6f3ef] shrink-0"
                >
                  <img src="/assets/figma/v2/s2-imgContainer.svg" alt="" width={16} height={16} />
                </Link>
                <div className="flex-1 min-w-0">
                  <input
                    type="text"
                    autoFocus
                    enterKeyHint="search"
                    value={inputQuery}
                    onChange={(e) => setInputQuery(e.target.value)}
                    placeholder='Try "waterfall near Valparai"'
                    className="w-full bg-transparent border-none outline-none font-semibold text-[20px] tracking-[-0.4px] text-[#1c1c1a] placeholder:text-[#5c5f5a]"
                  />
                  <p className="font-tamil text-[15px] text-[#5c5f5a] mt-0.5">
                    &ldquo;வால்பாறை அருகில் அருவி&rdquo; என்று முயற்சிக்கவும்
                  </p>
                </div>
                {inputQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setInputQuery('');
                      setSuggestions([]);
                    }}
                    aria-label="Clear search"
                    className="size-[40px] rounded-[2px] flex items-center justify-center hover:bg-[#f6f3ef] cursor-pointer"
                  >
                    <img src="/assets/figma/v2/s2-imgContainer1.svg" alt="" width={13} height={13} />
                  </button>
                )}
              </form>

              {!inputQuery.trim() ? (
                <div className="divide-y divide-[#e5e2de]">
                  {recentSearches.length > 0 && (
                    <section className="py-6">
                      <div className="flex items-center justify-between mb-3 font-mono text-[12px] text-[#5c5f5a]">
                        <span>RECENT SEARCHES / சமீபத்திய தேடல்கள்</span>
                        <span>SEC.00</span>
                      </div>
                      {recentSearches.map((item) => (
                        <button
                          key={item}
                          type="button"
                          onClick={() => navigateWithParams({ q: item })}
                          className="w-full min-h-[44px] px-2 py-2 flex items-center justify-between hover:bg-[#f6f3ef] rounded-[2px] cursor-pointer text-left"
                        >
                          <span className="text-[15px] font-medium text-[#1c1c1a]">{item}</span>
                          <img src="/assets/figma/v2/s2-imgContainer2.svg" alt="" width={11} height={11} />
                        </button>
                      ))}
                    </section>
                  )}
                  <section className="py-6">
                    <div className="flex items-center justify-between mb-3 font-mono text-[12px] text-[#5c5f5a]">
                      <span>SUGGESTED QUERIES / தலைப்புகள்</span>
                      <span>SEC.01</span>
                    </div>
                    {[
                      { label: 'waterfalls near Valparai', sub: 'வால்பாறை அருகில் அருவி' },
                      { label: 'Siruvani', sub: 'சிறுவாணி அருவி' },
                      { label: 'sacred sites', sub: 'தெய்வீக இடங்கள்' },
                    ].map((ex) => (
                      <button
                        key={ex.label}
                        type="button"
                        onClick={() => navigateWithParams({ q: ex.label })}
                        className="w-full min-h-[44px] px-2 py-2 flex items-center justify-between hover:bg-[#f6f3ef] rounded-[2px] cursor-pointer text-left"
                      >
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[16px] font-semibold text-[#1c1c1a]">
                            {ex.label}
                          </span>
                          <span className="font-mono text-[#c0c8c3]">/</span>
                          <span className="font-tamil text-[14px] text-[#5c5f5a]">{ex.sub}</span>
                        </div>
                        <img src="/assets/figma/v2/s2-imgContainer2.svg" alt="" width={11} height={11} />
                      </button>
                    ))}
                  </section>
                </div>
              ) : (
                <div className="divide-y divide-[#e5e2de]">
                  {placeSuggestions.length > 0 && (
                    <section className="py-5">
                      <div className="flex items-center justify-between mb-2 font-mono text-[12px] text-[#5c5f5a]">
                        <span>PLACES / இடங்கள்</span>
                        <span>SEC.01</span>
                      </div>
                      {placeSuggestions.map((s, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => s.slug && router.push(`/place/${s.slug}`)}
                          className="w-full min-h-[44px] px-2 py-2 flex items-center justify-between hover:bg-[#f6f3ef] rounded-[2px] cursor-pointer text-left"
                        >
                          <span className="text-[16px] font-semibold text-[#1c1c1a]">
                            {s.label} <span className="text-[#5c5f5a] font-normal">/ {s.subLabel}</span>
                          </span>
                          <img src="/assets/figma/v2/s2-imgContainer2.svg" alt="" width={11} height={11} />
                        </button>
                      ))}
                    </section>
                  )}
                  {townSuggestions.length > 0 && (
                    <section className="py-5">
                      <div className="flex items-center justify-between mb-2 font-mono text-[12px] text-[#5c5f5a]">
                        <span>TOWNS / நகரங்கள்</span>
                        <span>SEC.02</span>
                      </div>
                      {townSuggestions.map((s, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => navigateWithParams({ q: s.label, town: s.slug })}
                          className="w-full min-h-[44px] px-2 py-2 flex items-center justify-between hover:bg-[#f6f3ef] rounded-[2px] cursor-pointer text-left"
                        >
                          <span className="text-[16px] font-semibold text-[#1c1c1a]">{s.label}</span>
                          <img src="/assets/figma/v2/s2-imgContainer2.svg" alt="" width={11} height={11} />
                        </button>
                      ))}
                    </section>
                  )}
                  {facetSuggestions.length > 0 && (
                    <section className="py-5">
                      <div className="flex items-center justify-between mb-2 font-mono text-[12px] text-[#5c5f5a]">
                        <span>TOPICS / தலைப்புகள்</span>
                        <span>SEC.03</span>
                      </div>
                      {facetSuggestions.map((s, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => navigateWithParams({ q: s.label })}
                          className="w-full min-h-[44px] px-2 py-2 flex items-center justify-between hover:bg-[#f6f3ef] rounded-[2px] cursor-pointer text-left"
                        >
                          <span className="text-[16px] font-semibold text-[#1c1c1a]">{s.label}</span>
                          <span className="font-mono text-[12px] text-[#5c5f5a]">{s.subLabel}</span>
                        </button>
                      ))}
                    </section>
                  )}
                  <div className="py-4">
                    <button
                      type="button"
                      onClick={() => navigateWithParams({ q: inputQuery })}
                      className="w-full min-h-[44px] px-4 py-2 bg-[#f6f3ef] hover:bg-[#ebe8e4] rounded-[4px] flex items-center justify-between cursor-pointer"
                    >
                      <span className="text-[14px] font-medium">
                        {language === 'ta' ? `"${inputQuery}" தேடு` : `Search for "${inputQuery}"`}
                      </span>
                      <img src="/assets/figma/v2/s2-imgContainer2.svg" alt="" width={11} height={11} />
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="pt-6 border-t border-[#e5e2de] flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#5c5f5a]">
              <div className="flex items-center gap-2">
                <img src="/assets/figma/v2/s2-imgContainer3.svg" alt="" width={15} height={13} />
                <span>Tamil or English. Both work. · தமிழ் அல்லது ஆங்கிலம். இரண்டும் வேலை செய்யும்.</span>
              </div>
              <span className="font-mono text-[11px]">QUERY PARSER ACTIVE</span>
            </div>
          </div>
        </div>
      </AppShell>
    );
  }

  // S7 Zero Results / Out of Region View
  if (!isLoading && results && results.count === 0 && results.zeroResult) {
    const zr = results.zeroResult;
    return (
      <AppShell activeNav="search">
        {/* Recessed Utility Search Strip */}
        <div className="bg-[#f6f3ef] border-b border-[#e5e2de] py-4">
          <div className="atlas-container flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <span className="size-[8px] rounded-full bg-[#1e4e3f]" />
              <span className="font-mono text-[12px] tracking-[1px] uppercase text-[#5c5f5a]">
                QUERY DISPATCH: 11.0168° N, 76.9558° E
              </span>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (inputQuery.trim()) navigateWithParams({ q: inputQuery });
              }}
              className="flex-1 max-w-[448px] bg-white border border-[#c0c8c3]/60 rounded-[2px] px-3 py-2 flex items-center justify-between gap-2 shadow-sm"
            >
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <img src="/assets/figma/v2/s7-imgContainer.svg" alt="" width={14} height={14} />
                <input
                  type="text"
                  value={inputQuery}
                  onChange={(e) => setInputQuery(e.target.value)}
                  className="w-full bg-transparent border-none outline-none font-mono text-[14px] text-[#1c1c1a]"
                />
              </div>
              <button
                type="button"
                onClick={() => navigateWithParams({ q: '' })}
                aria-label="Clear search"
                className="size-[20px] rounded-full bg-[#f0edea] flex items-center justify-center cursor-pointer"
              >
                <img src="/assets/figma/v2/s7-imgContainer1.svg" alt="" width={8} height={8} />
              </button>
            </form>

            <span className="font-mono text-[12px] text-[#5c5f5a]">
              STATUS: {zr.reason === 'OUT_OF_REGION' ? 'OUT_OF_REGION' : 'RESOLVED_NEAREST'}
            </span>
          </div>
        </div>

        {/* Diagnostic Canvas */}
        <div className="max-w-[768px] mx-auto px-4 md:px-6 py-12 space-y-8">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="bg-[#ebe8e4] px-1.5 py-0.5 rounded-[2px] font-mono text-[11px] uppercase tracking-[0.6px] text-[#5c5f5a]">
                DIAGNOSTIC ENTRY
              </span>
              <span className="font-mono text-[12px] text-[#5c5f5a]">REF // INDX-ERR-00</span>
            </div>
            <h1 className="text-[28px] md:text-[32px] font-semibold tracking-[-0.6px] text-[#1c1c1a]">
              {zr.message.en}
            </h1>
            <p className="font-tamil text-[16px] text-[#5c5f5a] leading-[28px]">
              {zr.message.ta}
            </p>
            <p className="text-[14px] text-[#404945] pt-1">
              Wild Atlas records remain limited to Coimbatore district and its verified 60 km perimeter.
              {zr.nearest.length > 0 && ' Nearest geographically audited sites:'}
            </p>
          </div>

          {/* 3 Nearest Cards */}
          {zr.nearest.length > 0 && (
            <div className="space-y-4">
              {zr.nearest.slice(0, 3).map((place) => {
                const distLabel =
                  place.distance?.kind === 'ROAD'
                    ? `${place.distance.fromTown} · ${place.distance.roadKm} km · ${formatDriveDuration(place.distance.driveMinutes)}`
                    : place.distance?.kind === 'CROW'
                      ? `${(place.distance.crowM / 1000).toFixed(1)} km (${language === 'ta' ? 'நேர் தூரம்' : 'straight-line'})`
                      : language === 'ta'
                        ? 'பயண நேரம் சரிபார்க்கப்படவில்லை'
                        : 'Drive time not verified';
                return (
                  <Link
                    key={place.slug}
                    href={`/place/${place.slug}`}
                    className="block bg-white rounded-[8px] border border-[#e5e2de] p-5 hover:border-[#003729] transition-colors no-underline shadow-sm"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="space-y-2">
                        <h2 className="text-[18px] font-semibold text-[#1c1c1a]">
                          <span className="font-tamil">{place.name.ta}</span>
                          <span className="text-[#c0c8c3] mx-2">/</span>
                          <span>{place.name.en}</span>
                        </h2>
                        <div className="flex items-center gap-2 font-mono text-[12px] text-[#5c5f5a]">
                          <img src="/assets/figma/v2/s7-imgContainer2.svg" alt="" width={13} height={13} />
                          <span>{distLabel}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {place.facets.map((f) => (
                            <FacetBadge key={f} facet={f} lang={language} />
                          ))}
                          {place.lastVerifiedAt && (
                            <span className="font-mono text-[11px] text-[#5c5f5a] ml-1">
                              AUDITED: {place.lastVerifiedAt}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-1.5">
                        <AccessBadge status={place.accessStatus} lang={language} />
                        {place.accessStatus !== 'RESTRICTED' && (
                          <span className="font-mono text-[11px] text-[#5c5f5a]">
                            {place.accessPoint.lat.toFixed(4)}° N, {place.accessPoint.lon.toFixed(4)}° E
                          </span>
                        )}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}

          {/* Expand Investigation Perimeter */}
          <div className="bg-[#e4eee9]/60 border border-[#bbedd9] rounded-[8px] p-6 space-y-4">
            <div className="flex items-start gap-3">
              <img src="/assets/figma/v2/s7-imgMargin.svg" alt="" width={15} height={17} className="mt-0.5" />
              <div>
                <h2 className="text-[16px] font-semibold text-[#1c1c1a]">
                  Expand Investigation Perimeter
                </h2>
                <p className="text-[13px] text-[#404945] mt-1">
                  The current survey may restrict results by reach time or filters. Broaden the
                  perimeter to search across the full Coimbatore region.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <button
                type="button"
                onClick={() => {
                  setActiveWithinMinutes(90);
                  navigateWithParams({ within: 90 });
                }}
                className="bg-[#1e4e3f] hover:bg-[#003729] text-white px-5 py-3 rounded-[4px] font-semibold text-[12px] uppercase tracking-[0.6px] cursor-pointer flex items-center gap-2"
              >
                <span>WIDEN TO 90 MIN</span>
                <span>/</span>
                <span className="font-tamil">90 நிமிடங்களாக விரிவுபடுத்து</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveBaseTown(null);
                  setActiveFacets([]);
                  setActiveWithinMinutes(90);
                  navigateWithParams({ town: null, facets: [], within: 90 });
                }}
                className="text-[12px] font-semibold uppercase tracking-[0.6px] text-[#003729] underline underline-offset-4 cursor-pointer flex items-center gap-2"
              >
                <span>SEARCH THE WHOLE REGION</span>
                <span>/</span>
                <span className="font-tamil">முழு பகுதியிலும் தேடு</span>
              </button>
            </div>
          </div>
        </div>
      </AppShell>
    );
  }

  // S3 Search Results Split View
  return (
    <AppShell activeNav="search">
      <div className="atlas-container py-6 space-y-6">
        {/* Query Header & Intent Bar */}
        <div className="bg-[#f6f3ef] rounded-[8px] border border-[#e5e2de] p-6 shadow-[0px_1px_1px_rgba(0,0,0,0.05)] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (inputQuery.trim()) navigateWithParams({ q: inputQuery });
              }}
              className="bg-white rounded-[4px] border border-[#e5e2de] px-3 py-1.5 flex items-center gap-2 shadow-sm min-w-[260px] flex-1 max-w-[460px]"
            >
              <img src="/assets/figma/v2/s3-imgContainer.svg" alt="" width={14} height={14} />
              <input
                type="text"
                value={inputQuery}
                onChange={(e) => setInputQuery(e.target.value)}
                className="flex-1 bg-transparent border-none outline-none font-mono text-[13px] text-[#1c1c1a]"
              />
              <button
                type="button"
                onClick={() => navigateWithParams({ q: '' })}
                aria-label="Clear search input"
                className="p-1 hover:bg-[#f6f3ef] rounded cursor-pointer"
              >
                <img src="/assets/figma/v2/s3-imgContainer1.svg" alt="" width={10} height={10} />
              </button>
            </form>

            <div className="flex items-center gap-2">
              <span className="size-[8px] rounded-full bg-[#386757]" />
              <span className="font-mono text-[11px] font-bold tracking-[0.88px] uppercase text-[#5c5f5a]">
                INDEX GEODATA: {effectiveTownSlug ? `${effectiveTownSlug.toUpperCase()} QUADRANT` : 'COIMBATORE 60KM QUADRANT'}
              </span>
            </div>
          </div>

          {/* Active Filter Chips */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-[11px] font-semibold uppercase tracking-[0.55px] text-[#5c5f5a] mr-1">
              ACTIVE FILTERS:
            </span>

            {effectiveFacets.map((facet) => (
              <button
                key={facet}
                type="button"
                onClick={() => {
                  const next = effectiveFacets.filter((f) => f !== facet);
                  setActiveFacets(next);
                  navigateWithParams({ facets: next });
                }}
                className="bg-[#bbedd9] text-[#003729] px-2.5 py-1 rounded-[12px] text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <span className={language === 'ta' ? 'font-tamil' : ''}>
                  {language === 'ta' ? FACET_META[facet].ta : FACET_META[facet].en}
                </span>
                <img src="/assets/figma/v2/s3-imgContainer2.svg" alt="" width={8} height={8} />
              </button>
            ))}

            {effectiveTownSlug && (
              <button
                type="button"
                onClick={() => {
                  setActiveBaseTown(null);
                  navigateWithParams({ town: null });
                }}
                className="bg-[#bbedd9] text-[#003729] px-2.5 py-1 rounded-[12px] text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <span className="capitalize">{effectiveTownSlug}</span>
                <img src="/assets/figma/v2/s3-imgContainer2.svg" alt="" width={8} height={8} />
              </button>
            )}

            {effectiveTownSlug && (
              <button
                type="button"
                onClick={() => setIsFilterOpen(true)}
                className="bg-[#bbedd9] text-[#003729] px-2.5 py-1 rounded-[12px] text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <span>&lt; {activeWithinMinutes} min drive</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsFilterOpen(true)}
              className="px-2.5 py-1 rounded-[12px] bg-white border border-[#e5e2de] text-[11px] font-semibold uppercase tracking-[0.6px] text-[#1c1c1a] cursor-pointer"
            >
              + Filters
            </button>

            {(effectiveFacets.length > 0 || effectiveTownSlug) && (
              <button
                type="button"
                onClick={() => {
                  setActiveBaseTown(null);
                  setActiveFacets([]);
                  setActiveWithinMinutes(60);
                  navigateWithParams({ town: null, facets: [], within: 60 });
                }}
                className="ml-2 text-[11px] font-semibold uppercase tracking-[0.88px] text-[#5c5f5a] underline cursor-pointer"
              >
                RESET ALL
              </button>
            )}
          </div>

          {/* Results Count Line */}
          <div
            aria-live="polite"
            className="pt-2 flex flex-wrap items-baseline gap-3"
          >
            <h1 className="text-[20px] font-semibold tracking-[-0.4px] text-[#1c1c1a]">
              {isLoading
                ? language === 'ta'
                  ? 'தேடுகிறது…'
                  : 'Searching…'
                : `${sortedPlaces.length} ${sortedPlaces.length === 1 ? 'place matches' : 'places match'} ‘${urlQuery}’`}
            </h1>
            {!isLoading && (
              <span className="font-tamil text-[14px] text-[#5c5f5a]">
                “{urlQuery}”க்கு {sortedPlaces.length} இடங்கள்
              </span>
            )}
          </div>
        </div>

        {apiError && (
          <div className="p-4 rounded-[4px] bg-[#ffdad6]/50 border border-[#ba1a1a]/30 flex items-center justify-between gap-4 text-[13px] text-[#93000a]">
            <span>Something went wrong. {apiError}</span>
            <button
              type="button"
              onClick={executeSearch}
              className="px-3 py-1 rounded bg-[#93000a] text-white font-mono text-[11px] uppercase cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {/* Split View: Left 7 cols Results + Right 5 cols Topographic Cartogram */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column */}
          <div className="lg:col-span-7 space-y-4">
            <div className="bg-[#f0edea] px-4 py-2 rounded-[4px] flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] uppercase tracking-[0.6px] text-[#5c5f5a]">
                SORT SURVEY RECORDS:
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSortBy('drive')}
                  className={`px-3 py-1.5 rounded-[4px] font-mono text-[11px] font-bold uppercase cursor-pointer transition-colors ${
                    sortBy === 'drive'
                      ? 'bg-[#003729] text-white'
                      : 'bg-white text-[#5c5f5a] hover:text-[#1c1c1a]'
                  }`}
                >
                  {language === 'ta' ? 'பயண நேரம்' : 'DRIVE TIME'}
                </button>
                <button
                  type="button"
                  onClick={() => setSortBy('verified')}
                  className={`px-3 py-1.5 rounded-[4px] font-mono text-[11px] font-bold uppercase cursor-pointer transition-colors ${
                    sortBy === 'verified'
                      ? 'bg-[#003729] text-white'
                      : 'bg-white text-[#5c5f5a] hover:text-[#1c1c1a]'
                  }`}
                >
                  {language === 'ta' ? 'சமீபத்தில் சரிபார்க்கப்பட்டது' : 'RECENTLY VERIFIED'}
                </button>
              </div>
            </div>

            {isLoading && (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="bg-white rounded-[8px] border border-[#e5e2de] p-5 animate-pulse flex gap-4"
                  >
                    <div className="size-[96px] rounded-[4px] bg-[#ebe8e4] shrink-0" />
                    <div className="flex-1 space-y-2.5">
                      <div className="h-5 bg-[#ebe8e4] rounded w-2/3" />
                      <div className="h-4 bg-[#f0edea] rounded w-1/3" />
                      <div className="h-4 bg-[#f0edea] rounded w-full" />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {!isLoading &&
              sortedPlaces.map((place) => {
                const distLine =
                  place.distance?.kind === 'ROAD'
                    ? `${place.distance.fromTown} · ${place.distance.roadKm} km · ${formatDriveDuration(place.distance.driveMinutes)}`
                    : place.distance?.kind === 'CROW'
                      ? `${(place.distance.crowM / 1000).toFixed(1)} km · ${language === 'ta' ? 'நேர் தூரம்' : 'Straight-line distance'}`
                      : language === 'ta'
                        ? 'பயண நேரம் சரிபார்க்கப்படவில்லை'
                        : 'Drive time not verified';

                return (
                  <Link
                    key={place.slug}
                    href={`/place/${place.slug}`}
                    onMouseEnter={() => setSelectedSlug(place.slug)}
                    className="block bg-white rounded-[8px] border border-[#e5e2de] hover:border-[#003729] p-5 transition-all no-underline shadow-[0px_1px_1px_rgba(0,0,0,0.05)]"
                  >
                    <div className="flex gap-4">
                      <div className="relative size-[96px] rounded-[4px] bg-[#ebe8e4] overflow-hidden shrink-0 flex items-center justify-center">
                        {place.thumbnailUrl ? (
                          <img
                            src={place.thumbnailUrl}
                            alt={place.name[language] || place.name.en}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="font-mono text-[10px] text-[#5c5f5a]">ARCHIVE</span>
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h2 className="text-[18px] font-semibold text-[#1c1c1a] leading-[24px]">
                              {language === 'ta' ? place.name.ta : place.name.en}{' '}
                              <span className="font-tamil text-[15px] font-normal text-[#5c5f5a]">
                                {language === 'ta' ? place.name.en : place.name.ta}
                              </span>
                            </h2>
                            <div className="mt-1 flex items-center gap-1.5 font-mono text-[12px] text-[#5c5f5a]">
                              <img src="/assets/figma/v2/s3-imgContainer3.svg" alt="" width={11} height={10} />
                              <span>{distLine}</span>
                            </div>
                          </div>
                          <AccessBadge status={place.accessStatus} lang={language} />
                        </div>

                        <p className="mt-2.5 text-[13px] leading-[20px] text-[#404945] line-clamp-2">
                          {place.summary[language] || place.summary.en}
                        </p>

                        <div className="mt-3 pt-2.5 border-t border-[#e5e2de] flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {place.facets.slice(0, 3).map((facet) => (
                              <FacetBadge key={facet} facet={facet} lang={language} />
                            ))}
                          </div>
                          {place.lastVerifiedAt && (
                            <span className="flex items-center gap-1 font-mono text-[11px] text-[#5c5f5a]">
                              <img src="/assets/figma/v2/s3-imgContainer4.svg" alt="" width={11} height={11} />
                              <span>VERIFIED: {place.lastVerifiedAt}</span>
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </Link>
                );
              })}

            {!isLoading && hasCautionPlaces && (
              <div className="bg-[#e4eee9]/70 border border-[#bbedd9] rounded-[8px] p-4 flex items-start gap-3">
                <img src="/assets/figma/v2/s3-imgMargin.svg" alt="" width={18} height={15} className="mt-0.5 shrink-0" />
                <div className="text-[13px] text-[#1c1c1a]">
                  <p className="font-semibold mb-1">
                    {language === 'ta'
                      ? 'அணுகல் எச்சரிக்கை · Access Protocol'
                      : 'Field Access Caution · அணுகல் எச்சரிக்கை'}
                  </p>
                  <p className="text-[#404945] leading-[20px]">
                    {language === 'ta'
                      ? 'பருவகால அல்லது அனுமதி தேவைப்படும் இடங்களுக்கு செல்வதற்கு முன் முழு ஆவணத்தில் நேரத்தையும் சோதனைச்சாவடி விதிகளையும் சரிபார்க்கவும்.'
                      : 'Some matched records carry seasonal, permit, or restricted access conditions. Open the full dossier to review forest checkpost windows before travel.'}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Topographic Cartogram */}
          <div className="lg:col-span-5 bg-white rounded-[8px] border border-[#e5e2de] overflow-hidden shadow-sm lg:sticky lg:top-[76px]">
            <div className="px-4 py-3 bg-[#f6f3ef] border-b border-[#e5e2de] flex items-center justify-between font-mono text-[11px] text-[#5c5f5a]">
              <div className="flex items-center gap-2 font-bold text-[#1c1c1a]">
                <img src="/assets/figma/v2/s3-imgContainer5.svg" alt="" width={14} height={14} />
                <span>TOPOGRAPHIC CARTOGRAM</span>
              </div>
              <span>DATUM: WGS84</span>
            </div>

            <div className="h-[380px] relative">
              <MapCanvas
                initialCenter={mapCenter}
                initialZoom={10}
                places={sortedPlaces}
                selectedSlug={selectedSlug}
                onPlaceClick={handlePinClick}
              />
            </div>

            <div className="p-4 bg-[#f6f3ef] border-t border-[#e5e2de] grid grid-cols-2 gap-3 font-mono text-[11px] text-[#5c5f5a]">
              <div>
                <p className="text-[#1c1c1a] font-bold">
                  {mapCenter[1].toFixed(4)}° N, {mapCenter[0].toFixed(4)}° E
                </p>
                <p>{sortedPlaces.length} ACTIVE PINS</p>
              </div>
              <div className="text-right">
                <p className="text-[#1c1c1a] font-bold">
                  {effectiveTownSlug ? effectiveTownSlug.toUpperCase() : 'COIMBATORE 60KM'}
                </p>
                <p>ACCESS POINTS ONLY</p>
              </div>
            </div>
          </div>
        </div>

        {/* Social Media & Google Places Recommendations (Google Places New + YouTube + Instagram) */}
        <section className="bg-white border border-[#e5e2de] rounded-[8px] p-5 md:p-6 space-y-5 shadow-[0px_1px_1px_rgba(0,0,0,0.04)]">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#e5e2de]">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[18px] font-semibold text-[#1c1c1a]">
                  Social Media &amp; Places Recommendations
                </h2>
                <span className="px-2 py-0.5 rounded-[2px] bg-[#bbedd9] text-[#003729] font-mono text-[10px] font-bold uppercase">
                  GOOGLE PLACES · YOUTUBE · INSTAGRAM
                </span>
              </div>
              <p className="text-[13px] text-[#5c5f5a] mt-1">
                Live place suggestions combining Google Places API (New), YouTube guides, and Instagram reels or pasted URLs.
              </p>
            </div>

            {socialData && (
              <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase">
                <span className="px-2 py-1 rounded-[4px] bg-[#f6f3ef] border border-[#e5e2de] text-[#003729]">
                  PLACES: {socialData.providers.googlePlaces}
                </span>
                <span className="px-2 py-1 rounded-[4px] bg-[#f6f3ef] border border-[#e5e2de] text-[#003729]">
                  YT: {socialData.providers.youtube}
                </span>
                <span className="px-2 py-1 rounded-[4px] bg-[#f6f3ef] border border-[#e5e2de] text-[#003729]">
                  IG: {socialData.providers.instagram}
                </span>
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void loadSocialRecommendations({
                query: inputQuery || undefined,
                instagramUrl: instagramUrlInput || undefined,
              });
            }}
            className="flex flex-wrap items-center gap-2.5"
          >
            <input
              type="url"
              value={instagramUrlInput}
              onChange={(e) => setInstagramUrlInput(e.target.value)}
              placeholder="Paste an Instagram reel/post URL (https://www.instagram.com/reel/...)"
              className="flex-1 min-w-[240px] h-[40px] px-3 rounded-[4px] border border-[#c0c8c3] bg-[#fcf9f5] text-[13px] text-[#1c1c1a] placeholder:text-[#717974] focus:outline-none focus:border-[#003729]"
            />
            <button
              type="submit"
              disabled={socialLoading}
              className="h-[40px] px-4 rounded-[4px] bg-[#003729] hover:bg-[#1e4e3f] disabled:opacity-60 text-[#fcf9f5] text-[11px] font-semibold uppercase tracking-[0.6px] cursor-pointer"
            >
              {socialLoading ? 'ANALYZING…' : 'RECOMMEND FROM SOCIAL'}
            </button>
            <button
              type="button"
              disabled={socialLoading}
              onClick={handleUseNearestSocial}
              className="h-[40px] px-3.5 rounded-[4px] bg-white border border-[#003729] text-[#003729] hover:bg-[#f0f5f2] disabled:opacity-60 text-[11px] font-semibold uppercase tracking-[0.5px] cursor-pointer"
            >
              NEAREST TO ME
            </button>
          </form>

          {socialData?.analyzedInstagramUrl && (
            <div className="p-3.5 rounded-[6px] bg-[#f6f3ef] border border-[#e5e2de] text-[13px] space-y-1">
              <p className="font-mono text-[11px] font-bold uppercase text-[#1e4e3f]">
                EXTRACTED FROM INSTAGRAM URL
              </p>
              <p className="font-semibold text-[#1c1c1a]">{socialData.analyzedInstagramUrl.title}</p>
              {socialData.analyzedInstagramUrl.mentionedLocations.length > 0 && (
                <p className="text-[12px] text-[#404945]">
                  Matched locations: {socialData.analyzedInstagramUrl.mentionedLocations.join(', ')}
                </p>
              )}
            </div>
          )}

          {socialData && socialData.places.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {socialData.places.slice(0, 6).map((place) => (
                <div
                  key={place.id}
                  className="border border-[#e5e2de] rounded-[6px] p-4 bg-[#fcf9f5] flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase text-[#5c5f5a]">
                      <span className="px-1.5 py-0.5 rounded-[2px] bg-[#e4eee9] text-[#003729] font-bold">
                        {place.source === 'GOOGLE_PLACES' ? 'GOOGLE PLACES' : 'VERIFIED DOSSIER'}
                      </span>
                      {place.rating !== null && (
                        <span>
                          ★ {place.rating.toFixed(1)}
                          {place.reviewCount ? ` (${place.reviewCount})` : ''}
                        </span>
                      )}
                    </div>
                    <h3 className="text-[15px] font-semibold text-[#1c1c1a] leading-snug">
                      {place.name}
                    </h3>
                    {place.distanceM !== null && (
                      <p className="font-mono text-[10px] text-[#1e4e3f]">
                        {(place.distanceM / 1000).toFixed(1)} km away
                      </p>
                    )}
                    {place.summary && (
                      <p className="text-[12px] text-[#5c5f5a] line-clamp-2">{place.summary}</p>
                    )}
                    {place.wikipedia && (
                      <div className="mt-1.5 p-2 rounded-[4px] bg-[#f6f3ef] border border-[#e5e2de] space-y-1">
                        <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-[#404945]">
                          <span className="font-bold uppercase">WIKIPEDIA HISTORY</span>
                          <a
                            href={place.wikipedia.pageUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#003729] hover:underline no-underline"
                          >
                            WIKI ↗
                          </a>
                        </div>
                        <p className="text-[11px] text-[#1c1c1a] line-clamp-3 leading-relaxed">
                          {place.wikipedia.historyExcerpt || place.wikipedia.summary}
                        </p>
                      </div>
                    )}
                    {place.matchedSignals.length > 0 && (
                      <div className="pt-1 flex flex-wrap gap-1.5">
                        {place.matchedSignals.map((sig) => (
                          <a
                            key={sig.url}
                            href={sig.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-mono text-[10px] px-1.5 py-0.5 rounded-[2px] bg-white border border-[#e5e2de] text-[#1e4e3f] hover:underline no-underline"
                          >
                            {sig.platform} ↗
                          </a>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#e5e2de] font-mono text-[11px]">
                    {place.dossierUrl ? (
                      <Link
                        href={place.dossierUrl}
                        className="text-[#003729] font-bold uppercase hover:underline no-underline"
                      >
                        OPEN DOSSIER →
                      </Link>
                    ) : (
                      <span className="text-[#5c5f5a]">SCORE {place.recommendationScore}</span>
                    )}
                    <a
                      href={place.directionsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#1c1c1a] font-semibold uppercase hover:underline no-underline"
                    >
                      DIRECTIONS ↗
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}

          {socialData && (socialData.youtube.length > 0 || socialData.instagram.length > 0) && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2">
              {socialData.youtube.length > 0 && (
                <div className="border border-[#e5e2de] rounded-[6px] p-4 bg-[#f6f3ef]/60 space-y-2.5">
                  <h3 className="font-mono text-[11px] font-bold uppercase text-[#1c1c1a]">
                    YOUTUBE GUIDES ({socialData.youtube.length})
                  </h3>
                  <div className="space-y-2">
                    {socialData.youtube.slice(0, 4).map((yt) => (
                      <a
                        key={yt.videoId}
                        href={yt.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block p-2.5 rounded-[4px] bg-white border border-[#e5e2de] hover:border-[#003729] no-underline"
                      >
                        <p className="text-[13px] font-semibold text-[#1c1c1a] line-clamp-1">
                          {yt.title}
                        </p>
                        <p className="font-mono text-[10px] text-[#5c5f5a] mt-0.5">
                          {yt.channelTitle} · {yt.mentionedLocations.join(', ') || 'Coimbatore'}
                        </p>
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {socialData.instagram.length > 0 && (
                <div className="border border-[#e5e2de] rounded-[6px] p-4 bg-[#f6f3ef]/60 space-y-2.5">
                  <h3 className="font-mono text-[11px] font-bold uppercase text-[#1c1c1a]">
                    INSTAGRAM POSTS &amp; REELS ({socialData.instagram.length})
                  </h3>
                  <div className="space-y-2">
                    {socialData.instagram.slice(0, 4).map((ig) => (
                      <a
                        key={ig.shortcode}
                        href={ig.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block p-2.5 rounded-[4px] bg-white border border-[#e5e2de] hover:border-[#003729] no-underline"
                      >
                        <p className="text-[13px] font-semibold text-[#1c1c1a] line-clamp-1">
                          {ig.title}
                        </p>
                        <p className="font-mono text-[10px] text-[#5c5f5a] mt-0.5">
                          {ig.source} · {ig.mentionedLocations.join(', ') || 'Coimbatore'}
                        </p>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      <FilterModal
        isOpen={isFilterOpen}
        onClose={() => setIsFilterOpen(false)}
        onApply={(next) => {
          setActiveBaseTown(next.baseTown);
          setActiveWithinMinutes(next.withinMinutes);
          setActiveFacets(next.facets);
          navigateWithParams({
            town: next.baseTown,
            within: next.withinMinutes,
            facets: next.facets,
          });
        }}
        baseTowns={towns}
        activeBaseTown={activeBaseTown}
        activeWithinMinutes={activeWithinMinutes}
        activeFacets={activeFacets}
        language={language}
        initialCount={sortedPlaces.length}
      />
    </AppShell>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#fcf9f5]" />}>
      <SearchPageContent />
    </Suspense>
  );
}
