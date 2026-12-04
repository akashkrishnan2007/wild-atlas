import { badRequest, notFound, runApi } from '@/lib/api/errors';
import { getLang, ipHash } from '@/lib/api/request';
import { parseFacets, parseWithin } from '@/lib/api/query';
import { enforceRateLimit, RATE_RULES } from '@/lib/api/rate';
import { CACHE_CONTROL, jsonResponse } from '@/lib/api/respond';
import { inRegion } from '@/lib/geo';
import { searchPlacesByText, toNearbyPlaceCard } from '@/lib/places/google-places';
import { parseIntent } from '@/lib/search/intent';
import { isTourismQuery } from '@/lib/search/tourism';
import { getSearchCatalog, nearestPlaceCards, searchPlaceCards } from '@/db/queries/search';
import { getTownBySlug, getTownPoint } from '@/db/queries/towns';
import type { Localized, SearchResponse, ZeroResult } from '@/lib/types';

export const runtime = 'nodejs';

const NO_MATCH: Localized = {
  en: 'No exact match — did you mean…',
  ta: 'சரியான பொருத்தம் இல்லை — இவை உங்களுக்கு உதவுமா…',
};

const OUT_OF_REGION: Localized = {
  en: 'Wild Atlas covers Coimbatore district and 60 km around it.',
  ta: 'வைல்ட் அட்லஸ் கோயம்புத்தூர் மாவட்டம் மற்றும் 60 கி.மீ சுற்றளவை மட்டுமே கொண்டுள்ளது.',
};

const TOURISM_ONLY: Localized = {
  en: 'Wild Atlas searches tourism, nature, waterfalls, temples, and heritage places around Coimbatore.',
  ta: 'வைல்ட் அட்லஸ் கோயம்புத்தூரைச் சுற்றியுள்ள சுற்றுலா, இயற்கை, அருவிகள், கோயில்கள் மற்றும் பாரம்பரிய இடங்களை மட்டுமே தேடுகிறது.',
};

export async function GET(request: Request): Promise<Response> {
  return runApi('GET /api/search', request, async () => {
    const url = new URL(request.url);
    const rawQuery = url.searchParams.get('q');
    if (rawQuery === null || rawQuery.trim().length === 0) {
      throw badRequest("Query parameter 'q' is required.", [
        { path: 'q', message: 'Required.' },
      ]);
    }
    if (rawQuery.length > 120) {
      throw badRequest("Query parameter 'q' must be at most 120 characters.", [
        { path: 'q', message: 'Too long.' },
      ]);
    }

    const { headers: rateHeaders } = await enforceRateLimit(
      ipHash(request),
      RATE_RULES.search,
    );

    const lang = getLang(request);
    const explicitTownSlug = url.searchParams.get('town');
    const facetsParam = parseFacets(url.searchParams.get('facets'));
    const within = parseWithin(url.searchParams.get('within'), 60);
    const catalog = await getSearchCatalog();
    const intent = parseIntent(rawQuery, catalog);

    if (!isTourismQuery(rawQuery).allowed) {
      const body: SearchResponse = {
        intent,
        count: 0,
        places: [],
        zeroResult: { reason: 'NO_MATCH', message: TOURISM_ONLY, nearest: [] },
        lang,
      };
      return jsonResponse(body, {
        cache: CACHE_CONTROL.publicRead,
        headers: rateHeaders,
      });
    }

    let explicitTown: { id: string; slug: string } | null = null;
    let townPoint: { lon: number; lat: number } | null = null;

    if (explicitTownSlug) {
      const town = await getTownBySlug(explicitTownSlug);
      if (!town) throw notFound('Town not found.');
      explicitTown = { id: town.id, slug: town.slug };
      townPoint = await getTownPoint(town.slug);
      if (townPoint && !inRegion(townPoint.lat, townPoint.lon)) {
        const zeroResult: ZeroResult = {
          reason: 'OUT_OF_REGION',
          message: OUT_OF_REGION,
          nearest: [],
        };
        const body: SearchResponse = {
          intent,
          count: 0,
          places: [],
          zeroResult,
          lang,
        };
        return jsonResponse(body, {
          cache: CACHE_CONTROL.publicRead,
          headers: rateHeaders,
        });
      }
    }

    let town = explicitTown;
    if (!town && intent.townHint) {
      const hinted = await getTownBySlug(intent.townHint);
      if (hinted) {
        town = { id: hinted.id, slug: hinted.slug };
        townPoint = await getTownPoint(hinted.slug);
      }
    }

    const facets = facetsParam.length > 0 ? facetsParam : intent.facets;
    let places = await searchPlaceCards({
      q: intent.freeText,
      facets,
      signals: intent.signals,
      keywords: intent.keywords,
      town,
      withinMinutes: town ? within : null,
      placeHint: intent.placeHint,
      limit: 50,
    });

    if (places.length === 0) {
      const center = townPoint
        ? { lat: townPoint.lat, lng: townPoint.lon }
        : { lat: 11.0168, lng: 76.9558 };
      const gpMatches = await searchPlacesByText(
        `${rawQuery.trim()} Coimbatore Tamil Nadu`,
        center,
        45_000,
      ).catch(() => []);
      if (gpMatches.length > 0) {
        places = gpMatches
          .map((gp) =>
            toNearbyPlaceCard(gp, { lat: center.lat, lon: center.lng }),
          )
          .filter((card) => inRegion(card.accessPoint.lat, card.accessPoint.lon))
          .slice(0, 20);
      }
    }

    let zeroResult: ZeroResult | null = null;
    if (places.length === 0) {
      if (!townPoint) {
        townPoint = await getTownPoint('coimbatore');
      }
      const nearest = townPoint
        ? await nearestPlaceCards({
            lon: townPoint.lon,
            lat: townPoint.lat,
            town,
            limit: 3,
          })
        : [];
      zeroResult = { reason: 'NO_MATCH', message: NO_MATCH, nearest };
    }

    const body: SearchResponse = {
      intent,
      count: places.length,
      places,
      zeroResult,
      lang,
    };

    return jsonResponse(body, {
      cache: CACHE_CONTROL.publicRead,
      headers: rateHeaders,
    });
  });
}
