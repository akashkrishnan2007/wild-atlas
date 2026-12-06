import { NextRequest } from 'next/server';
import { runApi } from '@/lib/api/errors';
import { jsonResponse } from '@/lib/api/respond';
import { parseJsonBody } from '@/lib/api/request';
import { searchFacebookPages } from '@/lib/social/facebook';

export const runtime = 'nodejs';

const rateLimitKey = 'facebook-pages-search';

export async function GET(request: NextRequest): Promise<Response> {
  return runApi('GET /api/social/facebook', request, async () => {
    const sp = request.nextUrl.searchParams;
    const q = sp.get('q')?.trim();
    const fields = sp.get('fields') ?? 'id,name,location,link';
    const limit = Number(sp.get('limit') ?? '10');

    if (!q) {
      return jsonResponse(
        { error: 'Missing required query parameter "q". Example: /api/social/facebook?q=Facebook' },
        { status: 400 },
      );
    }

    // Simple rate limiting: 5 requests per 60 seconds (global)
    const { enforceRateLimit } = await import('@/lib/api/rate');
    const rateRules = await import('@/lib/api/rate').then((mod) => mod.RATE_RULES);
    const { headers: rateHeaders } = await enforceRateLimit(
      rateLimitKey,
      rateRules.search,
    );

    const results = await searchFacebookPages(q, fields, limit);

    return jsonResponse(
      { data: results, query: q, count: results.length },
      {
        cache: 'no-store',
        headers: rateHeaders,
      },
    );
  });
}

export async function POST(request: Request): Promise<Response> {
  return runApi('POST /api/social/facebook', request, async () => {
    const body = (await parseJsonBody(request, 8 * 1024)) as {
      q?: string;
      fields?: string;
      limit?: number;
    };
    const { q, fields, limit } = body;

    if (!q) {
      return jsonResponse(
        { error: 'Missing required body parameter "q".' },
        { status: 400 },
      );
    }

    const limitNum = typeof limit === 'number' ? Math.min(Math.max(limit, 1), 50) : 10;
    const fieldsStr = fields ?? 'id,name,location,link';

    const results = await searchFacebookPages(q, fieldsStr, limitNum);

    return jsonResponse(
      { data: results, query: q, count: results.length },
      {
        cache: 'no-store',
      },
    );
  });
}