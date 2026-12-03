import { sql } from 'drizzle-orm';
import { db } from '@/db/client';
import { getNearbyPlaceCards } from '@/db/queries/places';
import { searchPlaceCards } from '@/db/queries/search';
import { haversineMeters } from '@/lib/geo';
import {
  getTrendingPlacesInRegion,
  googlePlaceToPlaceCard,
  searchPlacesByText,
  searchPlacesNearby,
  type GooglePlace,
} from '@/lib/places/google-places';
import type { Facet } from '@/lib/taxonomy';
import { discoverFacebookPosts, type FacebookRecommendationItem } from './facebook';
import {
  analyzeInstagramUrl,
  discoverInstagramMedia,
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
  source: 'CATALOG' | 'GOOGLE_PLACES';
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
  providers: {
    googlePlaces: 'active' | 'unconfigured';
    youtube: 'youtube_api' | 'firecrawl_oembed' | 'none';
    instagram: 'graph_api' | 'firecrawl' | 'none';
    facebook: 'firecrawl' | 'none';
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

  const extractedTerms = analyzedInstagramUrl?.mentionedLocations ?? [];
  const effectiveQuery =
    input.query?.trim() ||
    (extractedTerms.length > 0 ? extractedTerms.slice(0, 3).join(' ') : 'Coimbatore waterfalls Western Ghats');

  const center =
    typeof input.lat === 'number' && typeof input.lon === 'number'
      ? { lat: input.lat, lng: input.lon }
      : { lat: 11.0168, lng: 76.9558 };

  const [catalogNearby, catalogSearch, googleResults, ytDiscovery, igDiscovery, fbDiscovery] =
    await Promise.all([
      typeof input.lat === 'number' && typeof input.lon === 'number'
        ? getNearbyPlaceCards({
            lat: input.lat,
            lon: input.lon,
            radiusM: input.radiusM ?? 25000,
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
            `${effectiveQuery} near Coimbatore Tamil Nadu`,
            center,
            input.radiusM ?? 50000,
          );
        }
        if (typeof input.lat === 'number' && typeof input.lon === 'number') {
          return searchPlacesNearby(
            center.lat,
            center.lng,
            input.radiusM ?? 25000,
            undefined,
            undefined,
            'DISTANCE',
          );
        }
        return getTrendingPlacesInRegion();
      })(),
      discoverYouTubeVideos({ query: effectiveQuery, limit: 6 }),
      discoverInstagramMedia({ query: effectiveQuery, limit: 6 }),
      discoverFacebookPosts({ query: effectiveQuery, limit: 6 }),
    ]);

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

  const collectSignalsForPlace = (name: string) => {
    const matched: SocialRecommendedPlace['matchedSignals'] = [];
    let youtubeCount = 0;
    let instagramCount = 0;
    let facebookCount = 0;

    for (const yt of ytDiscovery.items) {
      if (youtubeCount >= 2) break;
      if (
        matchesLocationName(name, yt.mentionedLocations) ||
        yt.title.toLowerCase().includes(name.toLowerCase().split(' ')[0])
      ) {
        matched.push({ platform: 'YOUTUBE', title: yt.title, url: yt.url });
        youtubeCount += 1;
      }
    }
    for (const ig of combinedIg) {
      if (instagramCount >= 2) break;
      if (
        matchesLocationName(name, ig.mentionedLocations) ||
        ig.caption.toLowerCase().includes(name.toLowerCase().split(' ')[0])
      ) {
        matched.push({ platform: 'INSTAGRAM', title: ig.title, url: ig.url });
        instagramCount += 1;
      }
    }
    for (const fb of fbDiscovery.items) {
      if (facebookCount >= 2) break;
      if (
        matchesLocationName(name, fb.mentionedLocations) ||
        fb.title.toLowerCase().includes(name.toLowerCase().split(' ')[0])
      ) {
        matched.push({ platform: 'FACEBOOK', title: fb.title, url: fb.url });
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
    const signals = collectSignalsForPlace(card.name.en);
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

    const signals = collectSignalsForPlace(mapped.name.en);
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

  recommendations.sort((a, b) => b.recommendationScore - a.recommendationScore);

  const topPlaces = recommendations.slice(0, 20);
  await Promise.all(
    topPlaces.slice(0, 6).map(async (place) => {
      place.wikipedia = await getLocationWikipediaHistory(place.name, {
        lat: place.lat,
        lon: place.lon,
      }).catch(() => null);
    }),
  );

  const metaCfg = getMetaOAuthConfig();

  return {
    query: effectiveQuery,
    analyzedInstagramUrl,
    places: topPlaces,
    youtube: ytDiscovery.items,
    instagram: combinedIg,
    facebook: fbDiscovery.items,
    providers: {
      googlePlaces: process.env.GOOGLE_PLACES_API_KEY ? 'active' : 'unconfigured',
      youtube: ytDiscovery.mode,
      instagram: igDiscovery.mode,
      facebook: fbDiscovery.mode,
      instagramOAuth: {
        configuredForDeploy: Boolean(metaCfg.clientId && metaCfg.configId && metaCfg.redirectUri),
        redirectUri: metaCfg.redirectUri,
        connected: metaCfg.hasInstagramToken && metaCfg.hasBusinessAccountId,
      },
    },
  };
}
