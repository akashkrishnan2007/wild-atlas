import { runApi } from '@/lib/api/errors';
import { parseEligible } from '@/lib/api/query';
import { CACHE_CONTROL, jsonResponse } from '@/lib/api/respond';
import { listTowns } from '@/db/queries/towns';

export const runtime = 'nodejs';

export async function GET(request: Request): Promise<Response> {
  return runApi('GET /api/towns', request, async () => {
    const url = new URL(request.url);
    const eligible = parseEligible(url.searchParams.get('eligible'));
    const towns = await listTowns(eligible);
    return jsonResponse(
      { count: towns.length, towns },
      { cache: CACHE_CONTROL.publicRead },
    );
  });
}
