'use client';

import { useEffect, useState } from 'react';

export interface PlaceThumbnailProps {
  src?: string | null;
  slug?: string;
  name: string;
  lat?: number | null;
  lon?: number | null;
  facets?: string[];
  alt: string;
  className?: string;
}

const buildOnlineImageUrl = ({
  slug,
  name,
  lat,
  lon,
  facets,
}: Pick<PlaceThumbnailProps, 'slug' | 'name' | 'lat' | 'lon' | 'facets'>): string => {
  const params = new URLSearchParams({ raw: '1', name });
  if (slug) params.set('slug', slug);
  if (typeof lat === 'number' && Number.isFinite(lat)) params.set('lat', String(lat));
  if (typeof lon === 'number' && Number.isFinite(lon)) params.set('lon', String(lon));
  if (facets && facets.length > 0) params.set('facets', facets.join(','));
  return `/api/places/image?${params.toString()}`;
};

/**
 * Renders a place's stored thumbnail when available, or automatically fetches
 * a live online image from `/api/places/image` instead of showing a static text
 * placeholder (`NO IMG` / `ARCHIVE`).
 */
export function PlaceThumbnail({
  src,
  slug,
  name,
  lat,
  lon,
  facets,
  alt,
  className = 'w-full h-full object-cover',
}: PlaceThumbnailProps) {
  const fallbackUrl = buildOnlineImageUrl({ slug, name, lat, lon, facets });
  const initialSrc = src || fallbackUrl;

  const [activeSrc, setActiveSrc] = useState<string>(initialSrc);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setActiveSrc(src || buildOnlineImageUrl({ slug, name, lat, lon, facets }));
    setLoaded(false);
    setFailed(false);
  }, [src, slug, name, lat, lon, facets]);

  if (failed) {
    return (
      <svg
        className="size-6 text-[#9aa096]"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5z"
        />
      </svg>
    );
  }

  return (
    <div className="relative w-full h-full">
      {!loaded && <div className="absolute inset-0 bg-[#e6e1d8] animate-pulse" aria-hidden="true" />}
      <img
        src={activeSrc}
        alt={alt}
        loading="lazy"
        className={`${className} ${loaded ? 'opacity-100' : 'opacity-0'} transition-opacity duration-300`}
        onLoad={() => setLoaded(true)}
        onError={() => {
          if (activeSrc !== fallbackUrl) {
            setActiveSrc(fallbackUrl);
            setLoaded(false);
          } else {
            setFailed(true);
          }
        }}
      />
    </div>
  );
}
