import { runApi } from '@/lib/api/errors';
import { parseCookies } from '@/lib/api/request';
import { jsonResponse } from '@/lib/api/respond';
import { exchangeMetaOAuthCode, getMetaOAuthConfig } from '@/lib/social/instagram';
import { saveMetaCredentials } from '@/lib/social/credentials';

export const runtime = 'nodejs';
export const maxDuration = 30;

const html = (title: string, message: string, status = 200, back = '/'): Response =>
  new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>body{font-family:system-ui,sans-serif;background:#0f1c14;color:#eef5ea;display:grid;min-height:100vh;place-items:center;margin:0}main{max-width:560px;padding:32px;border:1px solid #2b4935;border-radius:16px;background:#14261b}a{color:#8fd694}</style></head><body><main><h1>${title}</h1><p>${message}</p><p><a href="${back}">Return to Wild Atlas</a></p></main></body></html>`,
    {
      status,
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'no-store',
      },
    },
  );

const wantsJson = (request: Request): boolean =>
  new URL(request.url).searchParams.get('format') === 'json';

const errorResponse = (
  request: Request,
  status: number,
  code: string,
  message: string,
): Response => {
  if (wantsJson(request)) {
    return jsonResponse({ ok: false, error: { code, message } }, { status, cache: 'no-store' });
  }
  return html('Instagram connection failed', message, status);
};

export async function GET(request: Request): Promise<Response> {
  return runApi('GET /api/integrations/instagram/callback', request, async () => {
    const url = new URL(request.url);
    const errorDescription =
      url.searchParams.get('error_description') ?? url.searchParams.get('error');
    const code = url.searchParams.get('code');
    const state = url.searchParams.get('state');
    const cookieState = parseCookies(request).wa_meta_state;

    if (errorDescription) {
      return errorResponse(request, 400, 'OAUTH_DENIED', errorDescription);
    }
    if (!state || !cookieState || state !== cookieState) {
      return errorResponse(
        request,
        400,
        'STATE_MISMATCH',
        'The OAuth state did not match. Start the connection again from this same HTTPS domain.',
      );
    }
    if (!code) {
      return errorResponse(request, 400, 'MISSING_CODE', 'Meta did not return an authorization code.');
    }

    const config = getMetaOAuthConfig();
    const exchanged = await exchangeMetaOAuthCode(code, config.redirectUri);
    if (!exchanged.ok) {
      const status = exchanged.reason === 'MISSING_SECRET' ? 503 : 502;
      return errorResponse(request, status, exchanged.reason, exchanged.message);
    }

    try {
      await saveMetaCredentials({
        accessToken: exchanged.accessToken,
        instagramBusinessAccountId: exchanged.instagramBusinessAccountId,
        instagramUsername: exchanged.instagramUsername,
        pages: exchanged.pages,
        scopes: [],
        expiresInSeconds: exchanged.expiresInSeconds,
      });
    } catch (error) {
      return errorResponse(
        request,
        500,
        'CREDENTIAL_STORE_FAILED',
        error instanceof Error
          ? `Could not save the Meta credentials: ${error.message}`
          : 'Could not save the Meta credentials.',
      );
    }

    const body = {
      ok: true,
      instagramBusinessAccountId: exchanged.instagramBusinessAccountId,
      instagramUsername: exchanged.instagramUsername,
      pages: exchanged.pagesCount,
    };

    if (wantsJson(request)) {
      return jsonResponse(body, {
        cache: 'no-store',
        headers: { 'set-cookie': 'wa_meta_state=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0' },
      });
    }

    const redirect = new URL('/', url.origin);
    redirect.searchParams.set('instagram', 'connected');
    if (exchanged.instagramUsername) redirect.searchParams.set('ig', exchanged.instagramUsername);

    return new Response(null, {
      status: 302,
      headers: {
        location: redirect.toString(),
        'set-cookie': 'wa_meta_state=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0',
        'cache-control': 'no-store',
      },
    });
  });
}
