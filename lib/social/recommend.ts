import { sql } from 'drizzle-orm';
import { db } from '@/db/client';
import { getNearbyPlaceCards } from '@/db/queries/places';
import { searchPlaceCards } from '@/db/queries/search';
import { haversineMeters } from '@/lib/geo';
import { loadStoredMediaSpots } from '@/lib/media/discover';
import { discoverMedia } from '@/lib/media/discover';
import type { MediaSpotDTO, MediaDiscoveryResponse } from '@/lib/media/types';
import { resolveFastPlaceImageUrl } from '@/lib/media/online-images';
import { reverseGeocode } from '@/lib/media/geocode';
import { isTourismQuery } from '@/lib/search/tourism';
import {
  discoverTourismSpotsNearby,
  pickTourismAreaLabel,
} from '@/lib/places/web-tourism-discovery';
import {
  getTrendingPlacesInRegion,
  googlePlaceToPlaceCard,
  searchPlacesByText,
  searchPlacesNearby,
  type GooglePlace,
} from '@/lib/places/google-places';
import type { Facet } from '@/lib/taxonomy';
import { discoverFacebookPosts, type FacebookRecommendationItem } from './facebook';
import { buildTourismSearchQueries, type TourismSearchAnchor } from './tourism';
import {
  analyzeInstagramUrl,
  discoverInstagramMedia,
  extractHashtags,
  getMetaOAuthConfig,
  type InstagramSignalItem,
} from './instagram';
import { getLocationWikipediaHistory, type WikipediaHistory } from './wikipedia';
import { discoverYouTubeVideos, type YouTubeRecommendationItem } from './youtube';

export interface SocialRecommendedPlace {
  id: string;
  slug: string;
  name: string;
  nameTa: string;
  summary: string;
  lat: number;
  lon: number;
  distanceM: number | null;
  rating: number | null;
  reviewCount: number | null;
  photos: string[];
  source: 'CATALOG' | 'GOOGLE_PLACES' | 'WEB_TOURISM';
  dossierUrl: string | null;
  directionsUrl: string;
  wikipedia: WikipediaHistory | null;
  matchedSignals: Array<{
    platform: 'YOUTUBE' | 'INSTAGRAM' | 'FACEBOOK';
    title: string;
    url: string;
  }>;
  recommendationScore: number;
}

export interface SocialRecommendInput {
  query?: string;
  instagramUrl?: string;
  lat?: number;
  lon?: number;
  radiusM?: 5000 | 10000 | 15000 | 25000;
  facets?: Facet[];
  persistSignals?: boolean;
}

export interface SocialRecommendationsResponse {
  query: string;
  analyzedInstagramUrl: InstagramSignalItem | null;
  places: SocialRecommendedPlace[];
  youtube: YouTubeRecommendationItem[];
  instagram: InstagramSignalItem[];
  facebook: FacebookRecommendationItem[];
  /** Social posts already stored in the database, grouped by their spot. */
  mediaSpots: MediaSpotDTO[];
  providers: {
    googlePlaces: 'active' | 'unconfigured';
    youtube: 'youtube_api' | 'firecrawl_oembed' | 'none';
    instagram: 'graph_api' | 'firecrawl' | 'public_rss' | 'none';
    facebook: 'firecrawl' | 'none';
    stored?: {
      spots: number;
      media: number;
      byPlatform: Record<string, number>;
    };
    live?: {
      spots: number;
      media: number;
      byPlatform: Record<string, number>;
      cached: boolean;
      runId: string | null;
    };
    instagramOAuth: {
      configuredForDeploy: boolean;
      redirectUri: string;
      connected: boolean;
    };
  };
}

async function persistDiscoveredSignals(
  ytItems: YouTubeRecommendationItem[],
  igItems: InstagramSignalItem[],
  fbItems: FacebookRecommendationItem[],
): Promise<void> {
  try {
    for (const item of ytItems.slice(0, 8)) {
      await db.execute(sql`
        INSERT INTO signal (source, source_id, url, title, raw_text, language, status, geo_hint)
        SELECT
          'YOUTUBE',
          ${item.videoId},
          ${item.url},
          ${item.title},
          ${`${item.title}\n\n${item.description}`},
          'en',
          'RAW',
          ${JSON.stringify({ nameVariants: item.mentionedLocations })}::jsonb
        WHERE NOT EXISTS (
          SELECT 1 FROM signal WHERE source = 'YOUTUBE' AND source_id = ${item.videoId}
        )
      `);
    }

    for (const item of igItems.slice(0, 8)) {
      await db.execute(sql`
        INSERT INTO signal (source, source_id, url, title, raw_text, language, status, geo_hint)
        SELECT
          'INSTAGRAM_HASHTAG',
          ${item.shortcode},
          ${item.url},
          ${item.title},
          ${`${item.title}\n\n${item.caption}`},
          'en',
          'RAW',
          ${JSON.stringify({ nameVariants: item.mentionedLocations })}::jsonb
        WHERE NOT EXISTS (
          SELECT 1 FROM signal WHERE source = 'INSTAGRAM_HASHTAG' AND source_id = ${item.shortcode}
        )
      `);
    }

    for (const item of fbItems.slice(0, 8)) {
      await db.execute(sql`
        INSERT INTO signal (source, source_id, url, title, raw_text, language, status, geo_hint)
        SELECT
          'FACEBOOK_GROUP',
          ${item.id},
          ${item.url},
          ${item.title},
          ${`${item.title}\n\n${item.caption}`},
          'en',
          'RAW',
          ${JSON.stringify({ nameVariants: item.mentionedLocations })}::jsonb
        WHERE NOT EXISTS (
          SELECT 1 FROM signal WHERE source = 'FACEBOOK_GROUP' AND source_id = ${item.id}
        )
      `);
    }
  } catch {
    // Non-blocking: recommendations still return even if signal archival skips
  }
}

const matchesLocationName = (placeName: string, locationTerms: string[]): boolean => {
  const lower = placeName.toLowerCase();
  return locationTerms.some((term) => {
    const t = term.toLowerCase().trim();
    return t.length >= 3 && (lower.includes(t) || t.includes(lower));
  });
};

/**
 * Generates multi-source travel recommendations across verified dossiers, Google Places (New),
 * YouTube videos/reels, and Instagram public/Graph API posts.
 */
export async function getSocialRecommendations(
  input: SocialRecommendInput = {},
): Promise<SocialRecommendationsResponse> {
  const analyzedInstagramUrl = input.instagramUrl?.trim()
    ? await analyzeInstagramUrl(input.instagramUrl.trim())
    : null;

  const center =
    typeof input.lat === 'number' && typeof input.lon === 'number'
      ? { lat: input.lat, lng: input.lon }
      : { lat: 11.0168, lng: 76.9558 };

  const hasViewport = typeof input.lat === 'number' && typeof input.lon === 'number';
  const revArea = hasViewport
    ? await reverseGeocode({ lat: center.lat, lon: center.lng }).catch(() => null)
    : null;
  const areaHint = pickTourismAreaLabel(revArea) || 'Coimbatore';

  const extractedTerms = analyzedInstagramUrl?.mentionedLocations ?? [];
  const effectiveQuery =
    input.query?.trim() ||
    (extractedTerms.length > 0
      ? extractedTerms.slice(0, 3).join(' ')
      : `${areaHint} waterfalls hills temples tourism`);

  if (input.query?.trim() && !isTourismQuery(input.query.trim()).allowed) {
    const metaCfg = getMetaOAuthConfig();
    return {
      query: input.query.trim(),
      analyzedInstagramUrl: null,
      places: [],
      youtube: [],
      instagram: [],
      facebook: [],
      mediaSpots: [],
      providers: {
        googlePlaces: process.env.GOOGLE_PLACES_API_KEY ? 'active' : 'unconfigured',
        youtube: 'none',
        instagram: 'none',
        facebook: 'none',
        stored: { spots: 0, media: 0, byPlatform: {} },
        live: { spots: 0, media: 0, byPlatform: {}, cached: false, runId: null },
        instagramOAuth: {
          configuredForDeploy: Boolean(metaCfg.clientId && metaCfg.configId && metaCfg.redirectUri),
          redirectUri: metaCfg.redirectUri,
          connected: metaCfg.hasInstagramToken && metaCfg.hasBusinessAccountId,
        },
      },
    };
  }

  const radiusM = input.radiusM ?? 5000;
  const [catalogNearby, catalogSearch, googleResults, webDiscovery] = await Promise.all([
    hasViewport
      ? getNearbyPlaceCards({
          lat: center.lat,
          lon: center.lng,
          radiusM,
          facets: input.facets,
          limit: 12,
        }).catch(() => [])
      : Promise.resolve([]),
    searchPlaceCards({
      q: input.query?.trim() || '',
      facets: input.facets ?? [],
      limit: 12,
    }).catch(() => []),
    (async (): Promise<GooglePlace[]> => {
      if (input.query?.trim() || extractedTerms.length > 0) {
        return searchPlacesByText(
          `${effectiveQuery} near ${areaHint}`,
          center,
          radiusM,
        );
      }
      if (hasViewport) {
        return searchPlacesNearby(
          center.lat,
          center.lng,
          radiusM,
          undefined,
          undefined,
          'DISTANCE',
        );
      }
      return getTrendingPlacesInRegion();
    })(),
    discoverTourismSpotsNearby({
      lat: center.lat,
      lon: center.lng,
      radiusM,
      facets: input.facets,
      areaHint,
    }).catch(() => ({ spots: [], areaLabel: areaHint, socialVideos: [] })),
  ]);

  const tourismAnchors: TourismSearchAnchor[] = [
    ...catalogNearby.slice(0, 8).map((card) => ({
      name: card.name.en,
      nameTa: card.name.ta,
      facets: card.facets,
    })),
    ...webDiscovery.spots.slice(0, 8).map((spot) => ({
      name: spot.name,
      nameTa: null,
      facets: spot.facets,
    })),
    ...googleResults.slice(0, 5).map((place) => ({
      name: place.name,
      nameTa: null,
      facets: null,
    })),
    ...catalogSearch.slice(0, 4).map((card) => ({
      name: card.name.en,
      nameTa: card.name.ta,
      facets: card.facets,
    })),
  ];
  const tourismQueries = buildTourismSearchQueries({
    anchors: tourismAnchors,
    areaName: input.query?.trim() ? null : areaHint,
    userQuery:
      input.query?.trim() ||
      (extractedTerms.length > 0 ? extractedTerms.slice(0, 3).join(' ') : null),
    limit: 6,
  });

  const allAnchorNames = [
    ...catalogNearby.slice(0, 8).map((card) => card.name.en),
    ...webDiscovery.spots.slice(0, 10).map((spot) => spot.name),
    ...googleResults.slice(0, 5).map((place) => place.name),
    ...catalogSearch.slice(0, 4).map((card) => card.name.en),
  ];
  const knownLabels = Array.from(
    new Set(
      allAnchorNames
        .map((name) => name.trim())
        .filter(Boolean),
    ),
  );

  const storedPlaceSlugs = input.query?.trim()
    ? [...catalogNearby, ...catalogSearch].map((card) => card.slug)
    : [];

  // Run live media discovery around the user's location when available.
  // This finds tourist spots from fresh social posts (Instagram, YouTube, Facebook)
  // near the user's coordinates, not just from the static catalog.
  const liveMediaDiscovery = hasViewport
    ? discoverMedia({
        center: { lat: center.lat, lon: center.lng },
        radiusM,
        query: input.query?.trim() || null,
        platforms: ['instagram', 'facebook', 'youtube'],
        force: false,
        limit: 30,
        maxScrapes: 8,
      }).catch(() => null)
    : Promise.resolve(null);

  const [ytDiscovery, igDiscovery, fbDiscovery, storedSpots, liveMedia] = await Promise.all([
    discoverYouTubeVideos({ queries: tourismQueries, knownLabels, limit: 6 }),
    discoverInstagramMedia({ queries: tourismQueries, knownLabels, limit: 6 }),
    discoverFacebookPosts({ queries: tourismQueries, knownLabels, limit: 6 }),
    loadStoredMediaSpots({
      query: input.query?.trim() || null,
      placeSlugs: storedPlaceSlugs,
      center: hasViewport ? { lat: center.lat, lon: center.lng } : null,
      radiusM: hasViewport ? radiusM : null,
      limit: 40,
    }).catch(() => []),
    liveMediaDiscovery,
  ]);

  const storedSignalsByPlace = new Map<string, SocialRecommendedPlace['matchedSignals']>();
  const storedSpotByPlaceSlug = new Map<string, MediaSpotDTO>();
  const storedByPlatform: Record<string, number> = {};
  let storedMediaCount = 0;
  for (const spot of storedSpots) {
    for (const item of spot.media) {
      storedMediaCount += 1;
      storedByPlatform[item.platform] = (storedByPlatform[item.platform] ?? 0) + 1;
    }
    if (!spot.place) continue;
    const existingSpot = storedSpotByPlaceSlug.get(spot.place.slug);
    if (!existingSpot || existingSpot.media.length < spot.media.length) {
      storedSpotByPlaceSlug.set(spot.place.slug, spot);
    }
    const signals = storedSignalsByPlace.get(spot.place.slug) ?? [];
    for (const item of spot.media) {
      if (item.platform === 'TIKTOK') continue;
      signals.push({
        platform: item.platform,
        title: item.title || item.caption?.slice(0, 100) || spot.name,
        url: item.url,
      });
    }
    storedSignalsByPlace.set(spot.place.slug, signals.slice(0, 6));
  }

  // Process live media discovery results - these are fresh social posts
  // discovered around the user's location. Convert them into the same
  // MediaSpotDTO format so they can be returned and displayed on the map.
  const liveSpots: MediaSpotDTO[] = [];
  const liveByPlatform: Record<string, number> = {};
  let liveMediaCount = 0;
  if (liveMedia?.spots?.length) {
    for (const spot of liveMedia.spots) {
      for (const item of spot.media) {
        liveMediaCount += 1;
        liveByPlatform[item.platform] = (liveByPlatform[item.platform] ?? 0) + 1;
      }
      // Convert live media spot to our DTO format
      liveSpots.push({
        id: spot.id,
        slug: spot.slug,
        name: spot.name,
        nameTa: spot.nameTa,
        lat: spot.lat,
        lon: spot.lon,
        distanceM: spot.distanceM,
        radiusM: spot.radiusM,
        status: spot.status,
        ownership: spot.ownership,
        accessHint: spot.accessHint,
        mediaCount: spot.mediaCount,
        platformCounts: spot.platformCounts,
        coverImageUrl: spot.coverImageUrl,
        coverSourceUrl: spot.coverSourceUrl,
        score: spot.score,
        lastSeenAt: spot.lastSeenAt,
        place: spot.place,
        media: spot.media.slice(0, 60),
      });
    }
  }

  const combinedIg = analyzedInstagramUrl
    ? [
        analyzedInstagramUrl,
        ...igDiscovery.items.filter(
          (item: InstagramSignalItem) => item.shortcode !== analyzedInstagramUrl.shortcode,
        ),
      ]
    : igDiscovery.items;

  if (
    input.persistSignals !== false &&
    (ytDiscovery.items.length > 0 || combinedIg.length > 0 || fbDiscovery.items.length > 0)
  ) {
    void persistDiscoveredSignals(ytDiscovery.items, combinedIg, fbDiscovery.items);
  }

  const recommendations: SocialRecommendedPlace[] = [];
  const seenKeys = new Set<string>();

  const collectSignalsForPlace = (name: string, slug: string) => {
    // Stored (database) posts come first: they are already tied to the exact
    // reviewed place, while live results still need name matching.
    const matched: SocialRecommendedPlace['matchedSignals'] = [
      ...(storedSignalsByPlace.get(slug) ?? []),
    ];
    const seenUrls = new Set(matched.map((signal) => signal.url));
    let youtubeCount = 0;
    let instagramCount = 0;
    let facebookCount = 0;

    for (const yt of ytDiscovery.items) {
      if (youtubeCount >= 2) break;
      if (
        matchesLocationName(name, yt.mentionedLocations) ||
        yt.title.toLowerCase().includes(name.toLowerCase().split(' ')[0])
      ) {
        if (!seenUrls.has(yt.url)) {
          matched.push({ platform: 'YOUTUBE', title: yt.title, url: yt.url });
          seenUrls.add(yt.url);
        }
        youtubeCount += 1;
      }
    }
    for (const ig of combinedIg) {
      if (instagramCount >= 2) break;
      if (
        matchesLocationName(name, ig.mentionedLocations) ||
        ig.caption.toLowerCase().includes(name.toLowerCase().split(' ')[0])
      ) {
        if (!seenUrls.has(ig.url)) {
          matched.push({ platform: 'INSTAGRAM', title: ig.title, url: ig.url });
          seenUrls.add(ig.url);
        }
        instagramCount += 1;
      }
    }
    for (const fb of fbDiscovery.items) {
      if (facebookCount >= 2) break;
      if (
        matchesLocationName(name, fb.mentionedLocations) ||
        fb.title.toLowerCase().includes(name.toLowerCase().split(' ')[0])
      ) {
        if (!seenUrls.has(fb.url)) {
          matched.push({ platform: 'FACEBOOK', title: fb.title, url: fb.url });
          seenUrls.add(fb.url);
        }
        facebookCount += 1;
      }
    }
    return matched.slice(0, 6);
  };

  for (const card of [...catalogNearby, ...catalogSearch]) {
    if (seenKeys.has(card.slug)) continue;
    seenKeys.add(card.slug);
    const dist =
      typeof input.lat === 'number' && typeof input.lon === 'number'
        ? haversineMeters({ lat: input.lat, lon: input.lon }, card.accessPoint)
        : card.distance?.kind === 'ROAD'
          ? card.distance.roadKm * 1000
          : card.distance?.kind === 'CROW'
            ? card.distance.crowM
            : null;
    if (hasViewport && dist !== null && dist > radiusM) continue;
    const signals = collectSignalsForPlace(card.name.en, card.slug);
    const boost = signals.length * 1.5;

    recommendations.push({
      id: card.slug,
      slug: card.slug,
      name: card.name.en,
      nameTa: card.name.ta,
      summary: card.summary.en,
      lat: card.accessPoint.lat,
      lon: card.accessPoint.lon,
      distanceM: dist,
      rating: null,
      reviewCount: null,
      photos: card.thumbnailUrl ? [card.thumbnailUrl] : [],
      source: 'CATALOG',
      dossierUrl: `/place/${card.slug}`,
      directionsUrl: `https://www.google.com/maps/dir/?api=1&destination=${card.accessPoint.lat},${card.accessPoint.lon}`,
      wikipedia: null,
      matchedSignals: signals,
      recommendationScore: Number((8 + boost).toFixed(2)),
    });
  }

  for (const gp of googleResults) {
    const mapped = googlePlaceToPlaceCard(gp);
    if (seenKeys.has(gp.place_id) || seenKeys.has(mapped.slug)) {
      continue;
    }
    seenKeys.add(gp.place_id);
    seenKeys.add(mapped.slug);

    const dist =
      typeof input.lat === 'number' && typeof input.lon === 'number'
        ? haversineMeters({ lat: input.lat, lon: input.lon }, mapped.accessPoint)
        : null;
    if (hasViewport && dist !== null && dist > radiusM) continue;

    const signals = collectSignalsForPlace(mapped.name.en, mapped.slug);
    const gpScore =
      (mapped.rating ?? 4.0) * Math.log10((mapped.reviewCount ?? 10) + 10) +
      signals.length * 1.5 +
      (dist !== null ? Math.max(0, 2 - dist / 15000) : 0);

    recommendations.push({
      id: mapped.googlePlaceId,
      slug: mapped.slug,
      name: mapped.name.en,
      nameTa: mapped.name.ta,
      summary: mapped.summary.en,
      lat: mapped.accessPoint.lat,
      lon: mapped.accessPoint.lon,
      distanceM: dist,
      rating: mapped.rating ?? null,
      reviewCount: mapped.reviewCount ?? null,
      photos: mapped.photos,
      source: 'GOOGLE_PLACES',
      dossierUrl: `/place/${mapped.slug}`,
      directionsUrl: `https://www.google.com/maps/dir/?api=1&destination=${mapped.accessPoint.lat},${mapped.accessPoint.lon}`,
      wikipedia: null,
      matchedSignals: signals,
      recommendationScore: Number(gpScore.toFixed(2)),
    });
  }

  for (const spot of webDiscovery.spots) {
    if (hasViewport && spot.distanceM > radiusM) continue;
    if (seenKeys.has(spot.slug)) continue;
    const dup = recommendations.find(
      (existing) =>
        existing.name.toLowerCase().replace(/[^a-z0-9]/g, '') ===
          spot.name.toLowerCase().replace(/[^a-z0-9]/g, '') ||
        haversineMeters({ lat: existing.lat, lon: existing.lon }, { lat: spot.lat, lon: spot.lon }) <=
          180,
    );
    if (dup) {
      if (dup.photos.length === 0 && spot.thumbnailUrl) dup.photos = [spot.thumbnailUrl];
      continue;
    }
    seenKeys.add(spot.slug);

    const extraSignals = collectSignalsForPlace(spot.name, spot.slug);
    const seenUrls = new Set(extraSignals.map((s) => s.url));
    const combinedSignals = [
      ...spot.videos.map((v) => ({
        platform: v.platform,
        title: v.title,
        url: v.url,
      })),
    ];
    for (const s of extraSignals) {
      if (!seenUrls.has(s.url)) {
        seenUrls.add(s.url);
        combinedSignals.push(s);
      }
    }

    recommendations.push({
      id: spot.slug,
      slug: spot.slug,
      name: spot.name,
      nameTa: spot.name,
      summary: spot.summary,
      lat: spot.lat,
      lon: spot.lon,
      distanceM: spot.distanceM,
      rating: null,
      reviewCount: null,
      photos: spot.photos.length > 0 ? spot.photos : spot.thumbnailUrl ? [spot.thumbnailUrl] : [],
      source: 'WEB_TOURISM',
      dossierUrl: `/place/${spot.slug}`,
      directionsUrl: `https://www.google.com/maps/dir/?api=1&destination=${spot.lat},${spot.lon}`,
      wikipedia: spot.wikipediaUrl
        ? {
            title: spot.wikipediaTitle ?? spot.name,
            summary: spot.wikipediaExtract ?? spot.summary,
            historyExcerpt: null,
            pageUrl: spot.wikipediaUrl,
            thumbnailUrl: spot.thumbnailUrl,
          }
        : null,
      matchedSignals: combinedSignals.slice(0, 6),
      recommendationScore: Number((spot.score / 5 + combinedSignals.length * 1.5).toFixed(2)),
    });
  }

  recommendations.sort((a, b) => b.recommendationScore - a.recommendationScore);

  const topPlaces = recommendations.slice(0, 20);
  const photoDeadline = new Promise<void>((resolve) => {
    setTimeout(resolve, 1_800);
  });
  await Promise.race([
    Promise.all([
      ...topPlaces.slice(0, 6).map(async (place) => {
        place.wikipedia = await getLocationWikipediaHistory(place.name, {
          lat: place.lat,
          lon: place.lon,
        }).catch(() => null);
      }),
      ...topPlaces
        .filter((place) => place.photos.length === 0)
        .slice(0, 12)
        .map(async (place) => {
          const url = await resolveFastPlaceImageUrl({
            slug: place.slug,
            name: place.name,
            lat: place.lat,
            lon: place.lon,
          }).catch(() => null);
          if (url) place.photos = [url];
        }),
    ]),
    photoDeadline,
  ]);

  const metaCfg = getMetaOAuthConfig();

  // Also include any stored spots that don't have a matching place, but keep only
  // the best ones (by score) to avoid flooding the response.
  const storedSpotIds = new Set<string>();
  for (const spot of storedSpots) {
    if (spot.place) storedSpotIds.add(spot.id);
  }
  const extraStoredSpots = storedSpots
    .filter((spot) => !storedSpotIds.has(spot.id))
    .sort((a, b) => b.score - a.score)
    .slice(0, 12);

  // Combine stored and live spots, deduplicating by slug
  const allSpots = new Map<string, MediaSpotDTO>();
  for (const spot of [...Array.from(storedSpotByPlaceSlug.values()), ...extraStoredSpots, ...liveSpots]) {
    const existing = allSpots.get(spot.slug);
    if (!existing || existing.media.length < spot.media.length) {
      allSpots.set(spot.slug, spot);
    }
  }

  const mergedYoutube = [...ytDiscovery.items];
  const seenYtIds = new Set(mergedYoutube.map((v) => v.videoId));
  for (const vid of webDiscovery.socialVideos) {
    if (!vid.videoId || seenYtIds.has(vid.videoId)) continue;
    seenYtIds.add(vid.videoId);
    mergedYoutube.push({
      videoId: vid.videoId,
      url: vid.url,
      title: vid.title,
      channelTitle: vid.channelTitle ?? 'YouTube Creator',
      description: '',
      thumbnailUrl: vid.thumbnailUrl ?? undefined,
      mentionedLocations: [],
      hashtags: extractHashtags(vid.title),
      source: 'public_search',
      publishedAt: vid.publishedAt ?? undefined,
    });
    if (mergedYoutube.length >= 12) break;
  }

  return {
    query: effectiveQuery,
    analyzedInstagramUrl,
    places: topPlaces,
    youtube: mergedYoutube,
    instagram: combinedIg,
    facebook: fbDiscovery.items,
    mediaSpots: Array.from(allSpots.values()),
    providers: {
      googlePlaces: process.env.GOOGLE_PLACES_API_KEY ? 'active' : 'unconfigured',
      youtube: ytDiscovery.mode,
      instagram: igDiscovery.mode,
      facebook: fbDiscovery.mode,
      stored: {
        spots: storedSpots.length,
        media: storedMediaCount,
        byPlatform: storedByPlatform,
      },
      live: {
        spots: liveSpots.length,
        media: liveMediaCount,
        byPlatform: liveByPlatform,
        cached: liveMedia?.stats?.cached ?? false,
        runId: liveMedia?.stats?.runId ?? null,
      },
      instagramOAuth: {
        configuredForDeploy: Boolean(metaCfg.clientId && metaCfg.configId && metaCfg.redirectUri),
        redirectUri: metaCfg.redirectUri,
        connected: metaCfg.hasInstagramToken && metaCfg.hasBusinessAccountId,
      },
    },
  };
}
