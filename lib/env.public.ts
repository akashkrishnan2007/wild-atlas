/**
 * Public environment. Only NEXT_PUBLIC_* values may be read by client code.
 */
export const publicEnv = {
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000',
  pmtilesUrl: process.env.NEXT_PUBLIC_PMTILES_URL ?? '',
  mapAssetsUrl:
    process.env.NEXT_PUBLIC_MAP_ASSETS_URL ??
    'https://protomaps.github.io/basemaps-assets',
  packBaseUrl: process.env.NEXT_PUBLIC_PACK_BASE_URL ?? '',
  imageBaseUrl: process.env.NEXT_PUBLIC_IMAGE_BASE_URL ?? '',
  posthogKey: process.env.NEXT_PUBLIC_POSTHOG_KEY ?? '',
  posthogHost: process.env.NEXT_PUBLIC_POSTHOG_HOST ?? 'https://eu.i.posthog.com',
} as const;
