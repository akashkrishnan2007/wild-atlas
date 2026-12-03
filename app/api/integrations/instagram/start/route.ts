import { randomBytes } from 'node:crypto';
import { runApi } from '@/lib/api/errors';
import { jsonResponse } from '@/lib/api/respond';
import { buildMetaInstagramOAuthUrl, getMetaOAuthConfig } from '@/lib/social/instagram';

export const runtime = 'nodejs';

const wantsJson = (request: Request): boolean => {
  const url = new URL(request.url);
  return (
    url.searchParams.get('format') === 'json' ||
    (request.headers.get('accept') ?? '').includes('application/json')
  );
};

export async function GET(request: Request): Promise<Response> {
  return runApi('GET /api/integrations/instagram/start', request, async () => {
    const config = getMetaOAuthConfig();
    const state = randomBytes(24).toString('hex');
    const url = buildMetaInstagramOAuthUrl(state, config.redirectUri);
    const secure = config.redirectUri.startsWith('https://') ? '; Secure' : '';
    const cookie = `wa_meta_state=${state}; Path=/; HttpOnly; SameSite=Lax; Max-Age=600${secure}`;

    if (wantsJson(request)) {
      return jsonResponse(
        {
          url,
          redirectUri: config.redirectUri,
          state,
          appSecretConfigured: config.hasAppSecret,
          message: config.hasAppSecret
            ? null
            : 'Add META_APP_SECRET before completing the Meta callback.',
        },
        { cache: 'no-store', headers: { 'set-cookie': cookie } },
      );
    }

    return new Response(null, {
      status: 302,
      headers: {
        location: url,
        'set-cookie': cookie,
        'cache-control': 'no-store',
      },
    });
  });
}
