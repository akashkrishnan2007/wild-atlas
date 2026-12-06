'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api-client';
import { PlaceThumbnail } from '@/components/place/PlaceThumbnail';
import { tourismPlatformSearchUrl } from '@/lib/social/tourism';
import { FACET_META, type Facet } from '@/lib/taxonomy';
import type {
  HiddenSpotDto,
  HiddenSpotMediaDto,
  HiddenSpotsResponse,
  Language,
} from '@/lib/store';

interface HiddenSpotsFinderProps {
  slug: string;
  name: string;
  lat: number;
  lon: number;
  language: Language;
  onVideosLoaded?: (videos: HiddenSpotMediaDto[]) => void;
}

const PLATFORM_STYLES: Record<HiddenSpotMediaDto['platform'], string> = {
  INSTAGRAM: 'bg-[#7b3f2a]',
  YOUTUBE: 'bg-[#a3271c]',
  FACEBOOK: 'bg-[#1d4f91]',
  TIKTOK: 'bg-[#181917]',
};

const PLATFORMS: Array<'INSTAGRAM' | 'YOUTUBE' | 'FACEBOOK'> = [
  'INSTAGRAM',
  'YOUTUBE',
  'FACEBOOK',
];

const cache = new Map<string, HiddenSpotDto[]>();

const formatDistance = (meters: number): string => {
  if (meters < 1_000) return `${Math.round(meters)} m`;
  const km = meters / 1_000;
  return `${km >= 10 ? Math.round(km) : km.toFixed(1)} km`;
};

const proxyThumbnail = (url: string | null): string | null => {
  if (!url) return null;
  if (/(^|\.)(instagram\.com|cdninstagram\.com|fbcdn\.net|ytimg\.com|youtube\.com|ggpht\.com)$/i.test(
    (() => {
      try {
        return new URL(url).hostname;
      } catch {
        return '';
      }
    })(),
  )) {
    return `/api/media/thumbnail?url=${encodeURIComponent(url)}`;
  }
  return url;
};

const cleanMediaTitle = (item: HiddenSpotMediaDto): string => {
  if (item.title) return item.title;
  if (item.authorHandle) return `@${item.authorHandle} post`;
  return `${item.platform} post`;
};

const facetLabel = (facets: Facet[], language: Language): string => {
  const facet = facets[0];
  if (!facet) return language === 'ta' ? 'சுற்றுலா' : 'Tourism';
  return FACET_META[facet]?.[language] ?? facet;
};

export function HiddenSpotsFinder({
  slug,
  name,
  lat,
  lon,
  language,
  onVideosLoaded,
}: HiddenSpotsFinderProps) {
  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<HiddenSpotDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const sectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQuery(searchInput.trim());
    }, 420);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const cacheKey = `${slug}|${lat.toFixed(3)}|${lon.toFixed(3)}|${query.toLowerCase()}`;
    const cached = cache.get(cacheKey);
    if (cached) {
      setItems(cached);
      setIsLoading(false);
      setErrorMsg(null);
      return;
    }

    let cancelled = false;
    setIsLoading(true);
    setErrorMsg(null);

    api
      .hiddenSpots({ slug, name, lat, lon, q: query || undefined, limit: 5 })
      .then((response: HiddenSpotsResponse) => {
        const spots = response.spots ?? [];
        cache.set(cacheKey, spots);
        if (!cancelled) {
          setItems(spots);
          if (onVideosLoaded && !query) {
            const videos = spots.flatMap((s) => s.media ?? []).filter((m) => Boolean(m.url));
            onVideosLoaded(videos);
          }
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setErrorMsg(
            error instanceof Error ? error.message : 'Unable to load hidden spots.',
          );
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug, name, lat, lon, query, reloadKey]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      sectionRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }, 180);
    return () => window.clearTimeout(timer);
  }, [items.length]);

  const fallbackQuery = useMemo(
    () => searchInput.trim() || `${name} hidden places`,
    [name, searchInput],
  );

  const socialLinks = useMemo(
    () =>
      PLATFORMS.map((platform) => ({
        platform,
        href: tourismPlatformSearchUrl(platform, `${fallbackQuery} tourism`),
      })),
    [fallbackQuery],
  );

  const handleRetry = () => {
    cache.clear();
    setReloadKey((value) => value + 1);
  };

  return (
    <div
      ref={sectionRef}
      role="region"
      aria-label={`Hidden spots near ${name}`}
      onClick={(event) => event.stopPropagation()}
      className="rounded-[12px] border border-[#d9d2c6] border-l-2 border-l-[#153e31] bg-[#f7f4ee] p-3 atlas-shadow-sm"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="size-[6px] rounded-full bg-[#c98212] shrink-0" />
          <span className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.08em] text-[#525650] truncate">
            {language === 'ta' ? 'மறைவான இடங்கள்' : 'Hidden spots'}
          </span>
        </div>
        {!isLoading && !errorMsg && items.length > 0 && (
          <span className="font-mono text-[9px] text-[#7d8179] shrink-0">
            {items.length} {language === 'ta' ? 'இடங்கள்' : 'GEMS'}
          </span>
        )}
      </div>

      <form
        className="relative mt-2.5"
        onSubmit={(event) => {
          event.preventDefault();
          setQuery(searchInput.trim());
        }}
      >
        <svg
          className="pointer-events-none absolute left-2.5 top-1/2 size-[12px] -translate-y-1/2 text-[#7d8179]"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="7" />
          <path strokeLinecap="round" d="m16.5 16.5 4 4" />
        </svg>
        <input
          type="search"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder={
            language === 'ta'
              ? `${name} அருகில் மறைவான இடங்களைத் தேடுங்கள்`
              : `Search exploration spots near ${name}`
          }
          aria-label={`Search hidden spots near ${name}`}
          className="h-[36px] w-full rounded-[8px] border border-[#d9d2c6] bg-white pl-8 pr-[48px] text-[11.5px] font-medium text-[#181917] outline-none placeholder:text-[#8b8f87] focus:border-[#153e31] focus:ring-1 focus:ring-[#153e31]/20"
        />
        <button
          type="submit"
          className="absolute right-1.5 top-1/2 h-[26px] -translate-y-1/2 rounded-[6px] bg-[#153e31] px-2 font-mono text-[8.5px] font-bold uppercase tracking-[0.05em] text-[#faf8f4] cursor-pointer transition-colors hover:bg-[#0e2c22]"
        >
          {language === 'ta' ? 'தேடு' : 'Find'}
        </button>
      </form>

      <div className="mt-2.5" aria-live="polite">
        {isLoading && (
          <div className="space-y-2">
            {[1, 2].map((row) => (
              <div
                key={row}
                className="flex gap-2.5 rounded-[9px] border border-[#e6e1d8] bg-white p-2 animate-pulse"
              >
                <div className="size-[60px] shrink-0 rounded-[7px] bg-[#eae6de]" />
                <div className="flex-1 space-y-2 py-1">
                  <div className="h-3 w-3/5 rounded bg-[#eae6de]" />
                  <div className="h-2.5 w-2/5 rounded bg-[#f2efe9]" />
                  <div className="h-2.5 w-4/5 rounded bg-[#f2efe9]" />
                </div>
              </div>
            ))}
            <p className="text-center font-mono text-[9px] uppercase tracking-[0.05em] text-[#7d8179]">
              {language === 'ta'
                ? 'மறைவான இடங்களைத் தேடுகிறது…'
                : 'Scanning field index…'}
            </p>
          </div>
        )}

        {!isLoading && errorMsg && (
          <div className="rounded-[9px] border border-[#e6e1d8] bg-white px-3 py-2.5 text-center">
            <p className="text-[11px] text-[#8e2c1b]">
              {language === 'ta'
                ? 'மறைவான இடங்களை ஏற்ற முடியவில்லை.'
                : 'Could not load hidden spots.'}
            </p>
            <button
              type="button"
              onClick={handleRetry}
              className="mt-1.5 rounded-[6px] border border-[#e6e1d8] bg-[#f2efe9] px-2 py-1 font-mono text-[9px] font-semibold uppercase tracking-[0.04em] text-[#153e31] cursor-pointer hover:bg-[#eae6de]"
            >
              Retry
            </button>
          </div>
        )}

        {!isLoading && !errorMsg && items.length === 0 && (
          <div className="rounded-[9px] border border-dashed border-[#d9d2c6] bg-white/70 px-3 py-2.5 text-center">
            <p className="text-[11px] leading-[1.5] text-[#525650]">
              {language === 'ta'
                ? `${name} அருகில் மறைவான இடங்கள் இன்னும் பட்டியலிடப்படவில்லை.`
                : `No exploration spots indexed around ${name} yet. Search the live platforms:`}
            </p>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
              {socialLinks.map((link) => (
                <a
                  key={link.platform}
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-[5px] border border-[#e6e1d8] bg-white px-1.5 py-0.5 font-mono text-[8.5px] font-semibold tracking-[0.03em] text-[#153e31] no-underline hover:bg-[#f2efe9]"
                >
                  {link.platform} ↗
                </a>
              ))}
            </div>
          </div>
        )}

        {!isLoading && !errorMsg && items.length > 0 && (
          <div className="space-y-2">
            {items.map((spot, index) => (
              <article
                key={spot.key}
                className="rounded-[9px] border border-[#e6e1d8] bg-white p-2 transition-all duration-200 atlas-ease hover:border-[#b9d6c8] hover:shadow-[0_4px_12px_-6px_rgba(21,62,49,0.18)]"
              >
                <div className="flex gap-2.5">
                  <div className="relative size-[62px] shrink-0 overflow-hidden rounded-[7px] bg-[#153e31]">
                    <PlaceThumbnail
                      src={spot.thumbnailUrl}
                      slug={spot.slug}
                      name={spot.name.en}
                      lat={spot.lat}
                      lon={spot.lon}
                      facets={spot.facets}
                      alt={spot.name[language] || spot.name.en}
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute left-1 top-1 rounded-[3px] bg-[#153e31]/92 px-1 py-0.5 font-mono text-[6.5px] font-bold uppercase tracking-[0.04em] text-[#faf8f4]">
                      {language === 'ta' ? 'மறைவு' : 'HIDDEN GEM'}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-1.5">
                      <h4 className="truncate text-[13px] font-semibold leading-[1.25] tracking-[-0.01em] text-[#181917]">
                        {spot.name[language] || spot.name.en}
                      </h4>
                      <span className="shrink-0 font-mono text-[8.5px] text-[#7d8179] tabular-nums">
                        #{String(index + 1).padStart(2, '0')}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate font-mono text-[8.5px] uppercase tracking-[0.03em] text-[#7d8179]">
                      {formatDistance(spot.distanceM)} · {facetLabel(spot.facets, language)}
                      {typeof spot.obscurityScore === 'number'
                        ? ` · OBSCURITY ${spot.obscurityScore.toFixed(2)}`
                        : ''}
                    </p>
                    <p className="mt-1 line-clamp-2 text-[10.5px] leading-[1.4] text-[#41453f]">
                      {spot.summary[language] || spot.summary.en}
                    </p>
                  </div>
                </div>

                {spot.media.length > 0 && (
                  <div className="mt-2 space-y-1">
                    {spot.media.slice(0, 2).map((item) => (
                      <a
                        key={`${item.platform}:${item.url}`}
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(event) => event.stopPropagation()}
                        title={cleanMediaTitle(item)}
                        className="group flex items-center gap-2 rounded-[6px] border border-[#e6e1d8] bg-[#faf8f4] p-1 no-underline transition-colors hover:border-[#b9d6c8] hover:bg-white"
                      >
                        <div className="relative size-[30px] shrink-0 overflow-hidden rounded-[4px] bg-[#153e31]">
                          <PlaceThumbnail
                            src={proxyThumbnail(item.thumbnailUrl)}
                            name={spot.name.en}
                            alt=""
                            className="h-full w-full object-cover"
                          />
                          <span
                            className={`absolute inset-x-0 bottom-0 py-[1px] text-center font-mono text-[5.5px] font-bold uppercase tracking-[0.02em] text-white ${PLATFORM_STYLES[item.platform]}`}
                          >
                            {item.platform.slice(0, 2)}
                          </span>
                        </div>
                        <span className="min-w-0 flex-1 truncate text-[10px] font-medium leading-[1.3] text-[#181917] group-hover:text-[#153e31]">
                          {cleanMediaTitle(item)}
                        </span>
                        <span className="shrink-0 font-mono text-[8px] font-semibold text-[#153e31] opacity-60 transition-opacity group-hover:opacity-100">
                          OPEN ↗
                        </span>
                      </a>
                    ))}
                  </div>
                )}

                {spot.media.length === 0 && (
                  <div className="mt-2 flex flex-wrap items-center gap-1">
                    {PLATFORMS.map((platform) => (
                      <a
                        key={platform}
                        href={tourismPlatformSearchUrl(
                          platform,
                          `${spot.name.en} hidden places tourism`,
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(event) => event.stopPropagation()}
                        className="rounded-[5px] border border-[#e6e1d8] bg-[#faf8f4] px-1.5 py-0.5 font-mono text-[8px] font-semibold tracking-[0.03em] text-[#153e31] no-underline hover:bg-white"
                      >
                        {platform} ↗
                      </a>
                    ))}
                  </div>
                )}

                <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-[#ece7dd] pt-1.5">
                  {spot.dossierUrl && (
                    <Link
                      href={spot.dossierUrl}
                      className="rounded-[5px] border border-[#153e31]/25 bg-[#e1ede7] px-1.5 py-0.5 font-mono text-[8px] font-semibold uppercase tracking-[0.03em] text-[#153e31] no-underline hover:bg-[#d3e6dc]"
                    >
                      Dossier ↗
                    </Link>
                  )}
                  <a
                    href={spot.directionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(event) => event.stopPropagation()}
                    className="rounded-[5px] border border-[#e6e1d8] bg-[#faf8f4] px-1.5 py-0.5 font-mono text-[8px] font-semibold uppercase tracking-[0.03em] text-[#153e31] no-underline hover:bg-white"
                  >
                    Directions ↗
                  </a>
                  <span className="ml-auto font-mono text-[7.5px] uppercase tracking-[0.04em] text-[#a3a79f]">
                    {spot.source === 'SOCIAL' ? 'Social find' : 'Field site'}
                  </span>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
