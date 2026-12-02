import { badRequest, gone, notFound, runApi, unprocessable } from '@/lib/api/errors';
import { getLang } from '@/lib/api/request';
import { CACHE_CONTROL, jsonResponse } from '@/lib/api/respond';
import { getDossier } from '@/db/queries/dossier';

export const runtime = 'nodejs';

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> },
): Promise<Response> {
  return runApi('GET /api/places/[slug]', request, async () => {
    const { slug } = await context.params;
    if (!/^[a-z0-9-]+$/.test(slug)) {
      throw badRequest('The slug is not valid.', [{ path: 'slug', message: 'Invalid slug.' }]);
    }

    const result = await getDossier(slug);
    if (result.status === 'not_found') throw notFound('Place not found.');
    if (result.status === 'not_public') throw unprocessable('PLACE_NOT_PUBLIC');
    if (result.status === 'gone') throw gone('This place has been retired.');

    return jsonResponse(
      { place: result.dossier, lang: getLang(request) },
      {
        cache: CACHE_CONTROL.dossier,
        headers: { 'x-wild-atlas-tag': `place:${slug}` },
      },
    );
  });
}
