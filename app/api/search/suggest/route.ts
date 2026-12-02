import { badRequest, runApi } from '@/lib/api/errors';
import { getLang, ipHash } from '@/lib/api/request';
import { enforceRateLimit, RATE_RULES } from '@/lib/api/rate';
import { CACHE_CONTROL, jsonResponse } from '@/lib/api/respond';
import { getSuggestions } from '@/db/queries/search';

export const runtime = 'nodejs';

export async function GET(request: Request): Promise<Response> {
  return runApi('GET /api/search/suggest', request, async () => {
    const url = new URL(request.url);
    const rawQuery = url.searchParams.get('q') ?? '';
    if (rawQuery.length > 120) {
      throw badRequest("Query parameter 'q' must be at most 120 characters.", [
        { path: 'q', message: 'Too long.' },
      ]);
    }

    const { headers: rateHeaders } = await enforceRateLimit(
      ipHash(request),
      RATE_RULES.suggest,
    );

    const query = rawQuery.trim();
    const suggestions = query ? await getSuggestions(query, getLang(request)) : [];

    return jsonResponse(
      { query, suggestions },
      { cache: CACHE_CONTROL.suggest, headers: rateHeaders },
    );
  });
}
