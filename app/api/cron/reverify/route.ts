import { runApi } from '@/lib/api/errors';
import { jsonResponse } from '@/lib/api/respond';
import { startJobRun } from '@/scripts/db';
import type { ReverifyResult } from '@/lib/verification/reverify';

export const runtime = 'nodejs';

export async function GET(request: Request): Promise<Response> {
  return runApi('GET /api/cron/reverify', request, async () => {
    const job = await startJobRun('reverify');
    try {
      const { reverifyPlaces } = await import('@/lib/verification/reverify');
      const result: ReverifyResult = await reverifyPlaces();
      await job.finish(result as unknown as Record<string, unknown>);
      return jsonResponse(result);
    } catch (error) {
      await job.fail(error);
      throw error;
    }
  });
}