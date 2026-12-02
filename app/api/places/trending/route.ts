import { getTrendingPlacesInRegion, googlePlaceToPlaceCard } from '@/lib/places/google-places';
import type { PlaceGeoJSONProperties } from '@/lib/types';

export const revalidate = 3600; // 1 hour

export async function GET() {
  try {
    const trendingPlaces = await getTrendingPlacesInRegion();
    
    const features = trendingPlaces.map((place): GeoJSONFeature<PlaceGeoJSONProperties & { 
      googlePlaceId: string;
      photos: string[];
      rating?: number;
      reviewCount?: number;
    }> => {
      const card = googlePlaceToPlaceCard(place);
      return {
        type: 'Feature',
        geometry: {
          type: 'Point',
          coordinates: [card.accessPoint.lon, card.accessPoint.lat],
        },
        properties: {
          slug: card.slug,
          nameEn: card.name.en,
          nameTa: card.name.ta,
          facets: ['NATURE'], // Default, could be mapped from Google types
          accessStatus: 'OPEN',
          googlePlaceId: card.googlePlaceId,
          photos: card.photos,
          rating: card.rating,
          reviewCount: card.reviewCount,
        },
      };
    });

    return Response.json(
      { type: 'FeatureCollection', features },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=7200',
        },
      }
    );
  } catch (error) {
    console.error('Places discovery error:', error);
    return Response.json(
      { type: 'FeatureCollection', features: [] },
      { status: 200 }
    );
  }
}

type GeoJSONFeature<T> = {
  type: 'Feature';
  geometry: {
    type: 'Point';
    coordinates: [number, number];
  };
  properties: T;
};