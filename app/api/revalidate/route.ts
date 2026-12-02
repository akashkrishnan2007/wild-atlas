import { z } from 'zod';
import { revalidateTag } from 'next/cache';
import { badRequest, runApi } from '@/lib/api/errors';
import { parseJsonBody, requireCronAuth } from '@/lib/api/request';
import { CACHE_CONTROL, jsonResponse } from '@/lib/api/respond';
import { cacheClear } from '@/lib/cache';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const TAG_RE = /^(place:[a-z0-9-]+|places|towns|taxonomy)$/;

const bodySchema = z.object({
  tags: z.array(z.string().min(1).max(120)).min(1).max(50),
});

export async function POST(request: Request): Promise<Response> {
  return runApi('POST /api/revalidate', request, async () => {
    requireCronAuth(request);
    const body = bodySchema.parse(await parseJsonBody(request, 8 * 1024));

    const invalid = body.tags.filter((tag) => !TAG_RE.test(tag));
    if (invalid.length > 0) {
      throw badRequest(
        'One or more tags are not allowed.',
        invalid.map((tag) => ({ path: 'tags', message: `Tag '${tag}' is not allowed.` })),
      );
    }

    const unique = [...new Set(body.tags)];
    for (const tag of unique) revalidateTag(tag);
    cacheClear();

    return jsonResponse(
      { ok: true, revalidated: unique },
      { cache: CACHE_CONTROL.noStore },
    );
  });
}
