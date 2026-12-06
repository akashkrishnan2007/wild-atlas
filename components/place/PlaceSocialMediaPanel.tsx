'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { api } from '@/lib/api-client';
import { PlaceThumbnail } from '@/components/place/PlaceThumbnail';
import { tourismPlatformSearchUrl } from '@/lib/social/tourism';
import type { Language, PlaceSocialMediaDto, MediaSpotDTO } from '@/lib/store';

type SocialSignal = {
  platform: 'YOUTUBE' | 'INSTAGRAM' | 'FACEBOOK';
  title: string;
  url: string;
};

interface PlaceSocialMediaPanelProps {
  slug: string;
  name: string;
  language: Language;
  signals?: SocialSignal[];
  // New props for social spot (discovered from social media)
  socialSpotMedia?: PlaceSocialMediaDto[];
  discoveredSpots?: MediaSpotDTO[];
  isLoading?: boolean;
  error?: string | null;
  onClose?: () => void;
}

const mediaCache = new Map<string, PlaceSocialMediaDto[]>();

const PLATFORM_STYLES: Record<string, { badge: string; label: string }> = {
  INSTAGRAM: { badge: 'bg-[#7b3f2a]', label: 'INSTAGRAM' },
  YOUTUBE: { badge: 'bg-[#a3271c]', label: 'YOUTUBE' },
  FACEBOOK: { badge: 'bg-[#1d4f91]', label: 'FACEBOOK' },
  TIKTOK: { badge: 'bg-[#181917]', label: 'TIKTOK' },
};

const engagementScore = (item: PlaceSocialMediaDto): number => {
  const engagement = item.engagement ?? {};
  return (
    (engagement.views ?? engagement.plays ?? 0) +
    (engagement.likes ?? 0) * 40 +
    (engagement.comments ?? 0) * 120 +
    (engagement.shares ?? 0) * 200
  );
};

const compactNumber = (value: number): string => {
  if (value < 1_000) return String(value);
  if (value < 1_000_000) {
    const thousands = value / 1_000;
    return `${thousands >= 100 ? Math.round(thousands) : thousands.toFixed(1).replace(/\.0$/, '')}K`;
  }
  const millions = value / 1_000_000;
  return `${millions >= 100 ? Math.round(millions) : millions.toFixed(1).replace(/\.0$/, '')}M`;
};

const formatDate = (value: string | null): string | null => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
};

const truncate = (value: string, max = 118): string =>
  value.length > max ? `${value.slice(0, max - 3).trimEnd()}…` : value;

const cleanCaption = (caption: string | null | undefined): string => {
  if (!caption) return '';
  const lines = caption
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines[0] && /^#\s*(Reel|Post|Video)\s+by\b/i.test(lines[0])) {
    lines.shift();
  }
  let text = lines.join(' ').replace(/\s+/g, ' ').trim();
  text = text
    .replace(/^Follow\s+@[\w.]+\s+for[^.]*\.\s*/i, ' ')
    .trim()
    .replace(/^DM for details\s*/i, ' ')
    .trim();
  return text
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/#[\p{L}\p{N}_]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
};

const normalizeTitle = (title: string): string => {
  const value = title.trim();
  const pipe = value.indexOf('|');
  if (pipe > 0 && pipe <= 60) {
    const prefix = value.slice(0, pipe);
    if (!/[.!?]/.test(prefix)) return value.slice(pipe + 1).trim();
  }
  return value;
};

const summarize = (item: PlaceSocialMediaDto): string => {
  const title = item.title ? normalizeTitle(item.title) : '';
  const cleaned = cleanCaption(item.caption);
  const titleIsTruncated = /(\.\.\.|…)$/.test(title);
  if (title.length > 4 && !titleIsTruncated && !/^(follow|dm)\b/i.test(title)) {
    return truncate(title);
  }
  if (cleaned) return truncate(cleaned);
  if (title.length > 4) return truncate(title);
  if (item.authorHandle) return `Post by @${item.authorHandle}`;
  return item.locationLabel ?? 'Social post';
};

const proxyThumbnail = (url: string | null): string | null =>
  url ? `/api/media/thumbnail?url=${encodeURIComponent(url)}` : null;

export function PlaceSocialMediaPanel({
  slug,
  name,
  language,
  signals = [],
  socialSpotMedia,
  discoveredSpots,
  isLoading: loadingProp,
  error: errorProp,
  onClose,
}: PlaceSocialMediaPanelProps) {
  const [items, setItems] = useState<PlaceSocialMediaDto[]>(
    socialSpotMedia ?? (mediaCache.get(slug) ?? []),
  );
  const [isLoading, setIsLoading] = useState(() => {
    if (loadingProp !== undefined) return loadingProp;
    return !mediaCache.has(slug) && !socialSpotMedia;
  });
  const [errorMsg, setErrorMsg] = useState<string | null>(
    errorProp ?? null,
  );
  const [reloadKey, setReloadKey] = useState(0);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (socialSpotMedia !== undefined) {
      setItems(socialSpotMedia);
      setIsLoading(Boolean(loadingProp));
      setErrorMsg(errorProp ?? null);
    }
  }, [socialSpotMedia, loadingProp, errorProp]);

  useEffect(() => {
    if (socialSpotMedia !== undefined) return;
    const cached = mediaCache.get(slug);
    if (cached) {
      setItems(cached);
      setIsLoading(false);
      setErrorMsg(null);
      return;
    }

    let cancelled = false;
    setIsLoading(true);
    setErrorMsg(null);
    setItems([]);

    api
      .placeMedia(slug, name)
      .then((response) => {
        const top = [...(response.media ?? [])]
          .sort((a, b) => engagementScore(b) - engagementScore(a))
          .slice(0, 6);
        mediaCache.set(slug, top);
        if (!cancelled) setItems(top);
      })
      .catch((error) => {
        if (!cancelled) {
          setErrorMsg(
            error instanceof Error ? error.message : 'Unable to load social posts right now.',
          );
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug, name, reloadKey, socialSpotMedia]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      panelRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }, 140);
    return () => window.clearTimeout(timer);
  }, []);

  const platformCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of items) {
      counts.set(item.platform, (counts.get(item.platform) ?? 0) + 1);
    }
    return counts;
  }, [items]);

  const extraSignals = useMemo(() => {
    const seen = new Set(items.map((item) => item.url));
    return signals.filter((signal) => !seen.has(signal.url)).slice(0, 3);
  }, [items, signals]);

  const socialSearches = [
    {
      label: 'INSTAGRAM',
      query: `${name} tourism`,
      href: tourismPlatformSearchUrl('INSTAGRAM', `${name} tourism`),
    },
    {
      label: 'YOUTUBE',
      query: `${name} places to visit`,
      href: tourismPlatformSearchUrl('YOUTUBE', `${name} places to visit`),
    },
    {
      label: 'FACEBOOK',
      query: `${name} famous for`,
      href: tourismPlatformSearchUrl('FACEBOOK', `${name} famous for`),
    },
  ];

  const handleRetry = () => {
    mediaCache.delete(slug);
    setReloadKey((value) => value + 1);
  };

  return (
    <div
      ref={panelRef}
      onClick={(event) => event.stopPropagation()}
      className="rounded-[12px] border border-[#d9d2c6] border-l-2 border-l-[#c98212] bg-[#f7f4ee] p-3 atlas-shadow-sm space-y-2.5"
      aria-live="polite"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="size-[6px] rounded-full bg-[#c98212] shrink-0" />
          <span className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.08em] text-[#525650] truncate">
            {language === 'ta' ? 'சமூக ஊடகம்' : 'Social exploration'}
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {!isLoading && items.length > 0 && (
            <span className="font-mono text-[9px] text-[#7d8179]">
              {Array.from(platformCounts.entries())
                .map(([platform, count]) => `${count} ${platform}`)
                .join(' · ')}
            </span>
          )}
          {onClose && (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onClose();
              }}
              aria-label={language === 'ta' ? 'மூடு' : 'Close media panel'}
              title={language === 'ta' ? 'மூடு' : 'Close'}
              className="size-[22px] rounded-[6px] border border-[#e6e1d8] bg-white hover:bg-[#eae6de] text-[#525650] hover:text-[#181917] flex items-center justify-center cursor-pointer transition-colors"
            >
              <X className="size-3" strokeWidth={2.2} />
            </button>
          )}
        </div>
      </div>

      {isLoading && (
        <div className="space-y-2">
          {[1, 2].map((row) => (
            <div
              key={row}
              className="flex gap-2.5 rounded-[9px] border border-[#e6e1d8] bg-white p-2 animate-pulse"
            >
              <div className="size-[72px] shrink-0 rounded-[7px] bg-[#eae6de]" />
              <div className="flex-1 space-y-2 py-1">
                <div className="h-3 w-4/5 rounded bg-[#eae6de]" />
                <div className="h-2.5 w-3/5 rounded bg-[#f2efe9]" />
                <div className="h-2.5 w-2/5 rounded bg-[#f2efe9]" />
              </div>
            </div>
          ))}
          <p className="text-center font-mono text-[9px] uppercase tracking-[0.05em] text-[#7d8179]">
            {language === 'ta' ? 'சமூகப் பதிவுகளைத் தேடுகிறது…' : 'Scanning social posts…'}
          </p>
        </div>
      )}

      {!isLoading && errorMsg && (
        <div className="rounded-[9px] border border-[#e6e1d8] bg-white px-3 py-2.5 text-center">
          <p className="text-[11px] text-[#8e2c1b]">
            {language === 'ta'
              ? 'சமூகப் பதிவுகளை ஏற்ற முடியவில்லை.'
              : 'Could not load social posts.'}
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
              ? 'இந்த இடத்திற்கான சமூகப் பதிவுகள் இன்னும் சேகரிக்கப்படவில்லை.'
              : 'No social posts indexed for this place yet. Search the live platforms:'}
          </p>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
            {socialSearches.map((search) => (
              <a
                key={search.label}
                href={search.href}
                target="_blank"
                rel="noopener noreferrer"
                title={search.query}
                className="rounded-[5px] border border-[#e6e1d8] bg-white px-1.5 py-0.5 font-mono text-[8.5px] font-semibold tracking-[0.03em] text-[#153e31] no-underline hover:bg-[#f2efe9]"
              >
                {search.label} ↗
              </a>
            ))}
          </div>
        </div>
      )}

      {!isLoading && !errorMsg && items.length > 0 && (
        <div className="space-y-2">
          {items.map((item, index) => {
            const platform = PLATFORM_STYLES[item.platform] ?? PLATFORM_STYLES.TIKTOK;
            const thumbnail = proxyThumbnail(item.thumbnailUrl);
            const engagement = item.engagement ?? {};
            const views = engagement.views ?? engagement.plays ?? null;
            const likes = engagement.likes ?? null;
            const comments = engagement.comments ?? null;
            const date = formatDate(item.postedAt);

            return (
              <a
                key={item.id}
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(event) => event.stopPropagation()}
                aria-label={`${platform.label} post: ${summarize(item)}`}
                className="group flex gap-2.5 rounded-[9px] border border-[#e6e1d8] bg-white p-2 no-underline transition-all duration-200 atlas-ease hover:border-[#b9d6c8] hover:shadow-[0_4px_12px_-6px_rgba(21,62,49,0.18)]"
              >
                <div className="relative h-[72px] w-[72px] shrink-0 overflow-hidden rounded-[7px] bg-[#153e31] flex items-center justify-center">
                  <PlaceThumbnail
                    src={thumbnail}
                    name={item.locationLabel || name}
                    alt=""
                    className="h-full w-full object-cover transition-transform duration-300 atlas-ease group-hover:scale-[1.04]"
                  />
                  <span
                    className={`absolute left-1 top-1 rounded-[4px] px-1 py-0.5 font-mono text-[7px] font-bold uppercase tracking-[0.04em] text-white ${platform.badge}`}
                  >
                    {platform.label}
                  </span>
                  <span className="absolute bottom-1 right-1 rounded-[4px] bg-black/65 px-1 py-0.5 font-mono text-[7.5px] font-bold text-white tabular-nums">
                    #{String(index + 1).padStart(2, '0')}
                  </span>
                </div>

                <div className="min-w-0 flex-1 py-0.5">
                  <p className="line-clamp-2 text-[11.5px] font-medium leading-[1.35] text-[#181917] group-hover:text-[#153e31]">
                    {summarize(item)}
                  </p>
                  <p className="mt-1 truncate font-mono text-[8.5px] uppercase tracking-[0.03em] text-[#7d8179]">
                    {item.authorHandle ? `@${item.authorHandle}` : item.locationLabel ?? platform.label}
                    {date ? ` · ${date}` : ''}
                  </p>
                  <div className="mt-1.5 flex items-center gap-2 font-mono text-[9px] text-[#525650] tabular-nums">
                    {views ? <span>▶ {compactNumber(views)}</span> : null}
                    {likes ? <span>♥ {compactNumber(likes)}</span> : null}
                    {comments ? <span>{compactNumber(comments)} comments</span> : null}
                    <span className="ml-auto text-[8.5px] font-semibold text-[#153e31] opacity-60 transition-opacity group-hover:opacity-100">
                      OPEN ↗
                    </span>
                  </div>
                </div>
              </a>
            );
          })}
        </div>
      )}

      {!isLoading && !errorMsg && discoveredSpots && discoveredSpots.length > 0 && (
        <div className="border-t border-[#e6e1d8] pt-2 space-y-1.5">
          <span className="block font-mono text-[8.5px] uppercase tracking-[0.06em] text-[#7d8179]">
            {language === 'ta' ? 'அருகிலுள்ள மறைந்த இடங்கள்' : 'Nearby hidden spots'}
          </span>
          <div className="flex flex-wrap gap-1.5">
            {discoveredSpots.slice(0, 4).map((spot) => (
              <span
                key={spot.id}
                className="rounded-[6px] border border-[#e6e1d8] bg-white px-2 py-0.5 font-mono text-[9px] text-[#153e31]"
              >
                {spot.name}
              </span>
            ))}
          </div>
        </div>
      )}

      {!isLoading && !errorMsg && extraSignals.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-[#e6e1d8] pt-2">
          <span className="font-mono text-[8px] uppercase tracking-[0.05em] text-[#7d8179]">
            More signals
          </span>
          {extraSignals.map((signal) => (
            <a
              key={`${signal.platform}:${signal.url}`}
              href={signal.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(event) => event.stopPropagation()}
              className="max-w-full truncate rounded-[5px] border border-[#e6e1d8] bg-white px-1.5 py-0.5 font-mono text-[8px] font-semibold uppercase tracking-[0.03em] text-[#153e31] no-underline hover:bg-[#f2efe9]"
              title={signal.title}
            >
              {signal.platform} ↗
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
