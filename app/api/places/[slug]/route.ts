import { badRequest, gone, notFound, runApi, unprocessable } from '@/lib/api/errors';
import { getLang } from '@/lib/api/request';
import { CACHE_CONTROL, jsonResponse } from '@/lib/api/respond';
import { getDossier } from '@/db/queries/dossier';
import {
  getPlaceDetails,
  getPlacePhotoUrls,
  mapGoogleTypesToFacets,
} from '@/lib/places/google-places';
import { getLocationWikipediaHistory } from '@/lib/social/wikipedia';
import type { Dossier } from '@/lib/types';

export const runtime = 'nodejs';

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> },
): Promise<Response> {
  return runApi('GET /api/places/[slug]', request, async () => {
    const { slug } = await context.params;
    const isGoogleSlug = /^google-[A-Za-z0-9_-]+$/.test(slug);
    if (!/^[a-z0-9-]+$/.test(slug) && !isGoogleSlug) {
      throw badRequest('The slug is not valid.', [{ path: 'slug', message: 'Invalid slug.' }]);
    }

    if (isGoogleSlug) {
      const placeId = slug.slice('google-'.length);
      const gp = await getPlaceDetails(placeId);
      if (!gp) throw notFound('Place not found.');

      const point = { lon: gp.geometry.location.lng, lat: gp.geometry.location.lat };
      const wiki = await getLocationWikipediaHistory(gp.name, point).catch(() => null);
      const photos = getPlacePhotoUrls(gp, 3);
      const historyText = wiki?.historyExcerpt || wiki?.summary || gp.formatted_address;
      const summaryText = wiki?.summary || gp.vicinity || gp.formatted_address;

      const sources: Dossier['sources'] = [];
      if (wiki) {
        sources.push({
          id: 'src-wiki',
          grade: 'B',
          kind: 'Wikipedia',
          title: `Wikipedia: ${wiki.title}`,
          url: wiki.pageUrl,
          retrievedAt: new Date().toISOString().slice(0, 10),
          notes: 'Location overview and historical background.',
        });
      }
      sources.push({
        id: 'src-google',
        grade: 'B',
        kind: 'Google Places API (New)',
        title: gp.name,
        url: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(gp.name)}&query_place_id=${encodeURIComponent(gp.place_id)}`,
        retrievedAt: new Date().toISOString().slice(0, 10),
        notes: gp.rating ? `Rating ${gp.rating} (${gp.user_ratings_total ?? 0} reviews)` : null,
      });

      const dossier: Dossier = {
        slug,
        name: { en: gp.name, ta: gp.name },
        summary: { en: summaryText, ta: summaryText },
        story: { en: historyText, ta: historyText },
        body: {
          documented: {
            en: `${gp.formatted_address}${gp.rating ? `\nGoogle Rating: ${gp.rating.toFixed(1)} (${gp.user_ratings_total ?? 0} reviews)` : ''}`,
            ta: gp.formatted_address,
          },
          lore: wiki ? { en: wiki.historyExcerpt || wiki.summary, ta: wiki.historyExcerpt || wiki.summary } : null,
          gettingThere: { en: gp.formatted_address, ta: gp.formatted_address },
          practical: gp.opening_hours?.weekday_text?.length
            ? {
                en: gp.opening_hours.weekday_text.join('\n'),
                ta: gp.opening_hours.weekday_text.join('\n'),
              }
            : null,
        },
        facets: mapGoogleTypesToFacets(gp.types, gp.name),
        accessStatus: gp.opening_hours?.open_now === false ? 'SEASONAL' : 'OPEN',
        accessPoint: point,
        accessPointLabel: { en: gp.vicinity || gp.formatted_address, ta: gp.vicinity || gp.formatted_address },
        safetyClass: 'LOW',
        culturalStatus: 'SECULAR',
        confidence: wiki ? 'PARTIAL' : 'UNVERIFIED',
        lastVerifiedAt: new Date().toISOString().slice(0, 10),
        verifiedBy: 'Google Places & Wikipedia',
        sources,
        claims: [],
        images: photos.map((url) => ({
          url,
          width: 800,
          height: 600,
          license: 'Google Places Photo',
          attribution: gp.name,
          sourceUrl: null,
        })),
        baseTowns: [],
        lastMile: { surface: null, km: null, minutes: null, note: null },
        accessWindow: {
          opens: null,
          closes: null,
          closedDays: null,
          permitRequired: false,
          permitNote: null,
          nightDrivingBanned: false,
          seasonStartMonth: null,
          seasonEndMonth: null,
        },
        carryingCapacityNote: null,
        narrativeScore: null,
      };

      return jsonResponse(
        { place: dossier, wikipedia: wiki, lang: getLang(request) },
        { cache: CACHE_CONTROL.noStore },
      );
    }

    const result = await getDossier(slug);
    if (result.status === 'not_found') throw notFound('Place not found.');
    if (result.status === 'not_public') throw unprocessable('PLACE_NOT_PUBLIC');
    if (result.status === 'gone') throw gone('This place has been retired.');

    const wiki = await getLocationWikipediaHistory(
      result.dossier.name.en,
      result.dossier.accessPoint,
    ).catch(() => null);

    const dossier = { ...result.dossier };
    if (wiki) {
      if (!dossier.body.lore) {
        const wikiText = wiki.historyExcerpt || wiki.summary;
        dossier.body = {
          ...dossier.body,
          lore: { en: wikiText, ta: wikiText },
        };
      }
      if (!dossier.sources.some((s) => /wikipedia\.org/i.test(s.url ?? ''))) {
        dossier.sources = [
          ...dossier.sources,
          {
            id: `wiki-${slug}`,
            grade: 'B',
            kind: 'Wikipedia',
            title: `Wikipedia: ${wiki.title}`,
            url: wiki.pageUrl,
            retrievedAt: new Date().toISOString().slice(0, 10),
            notes: 'Historical background via Wikipedia API.',
          },
        ];
      }
    }

    return jsonResponse(
      { place: dossier, wikipedia: wiki, lang: getLang(request) },
      {
        cache: CACHE_CONTROL.dossier,
        headers: { 'x-wild-atlas-tag': `place:${slug}` },
      },
    );
  });
}
