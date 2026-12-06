import { db } from '@/db/client';
import { publicPlace } from '@/db/schema/views';
import { sql } from 'drizzle-orm';
import type { PlaceGeoJSONProperties } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    // Try with PostGIS function first
    const rows = await db
      .select({
        slug: publicPlace.slug,
        nameEn: publicPlace.nameEn,
        nameTa: publicPlace.nameTa,
        // Use ST_AsGeoJSON if PostGIS is available, fallback to extracting coords manually
        accessPoint: sql<string>`ST_AsGeoJSON(${publicPlace.accessPoint})`.as('access_point'),
        facets: publicPlace.facets,
        accessStatus: publicPlace.accessStatus,
      })
      .from(publicPlace);

    const features = rows.map((r): GeoJSONFeature<PlaceGeoJSONProperties> => {
      let geometry: { type: 'Point'; coordinates: [number, number] };
      try {
        geometry = JSON.parse(r.accessPoint);
      } catch {
        // Fallback: extract from EWKT format if ST_AsGeoJSON failed
        const match = r.accessPoint.match(/POINT\(([\d.-]+)\s+([\d.-]+)\)/);
        if (match) {
          geometry = { type: 'Point', coordinates: [parseFloat(match[1]), parseFloat(match[2])] };
        } else {
          geometry = { type: 'Point', coordinates: [0, 0] };
        }
      }
      return {
        type: 'Feature',
        geometry,
        properties: {
          slug: r.slug,
          nameEn: r.nameEn,
          nameTa: r.nameTa,
          facets: r.facets as PlaceGeoJSONProperties['facets'],
          accessStatus: r.accessStatus as PlaceGeoJSONProperties['accessStatus'],
        },
      };
    });

    const featureCollection = {
      type: 'FeatureCollection' as const,
      features,
    };

    return Response.json(featureCollection, {
      headers: {
        // The layer mirrors publishable_place, so it must not outlive an
        // unpublish decision in a CDN cache.
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('Places GeoJSON error:', error);
    // Return empty feature collection instead of 500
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