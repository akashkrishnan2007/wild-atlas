import { runApi } from '@/lib/api/errors';
import { jsonResponse } from '@/lib/api/respond';
import { getIntegrationStatus } from '@/lib/social/credentials';
import { integrationHealth } from '@/lib/media/discover';

export const runtime = 'nodejs';

export async function GET(request: Request): Promise<Response> {
  return runApi('GET /api/integrations/instagram/status', request, async () => {
    const [status, health] = await Promise.all([
      getIntegrationStatus(),
      integrationHealth(),
    ]);

    return jsonResponse(
      {
        ...status,
        health,
        generatedAt: new Date().toISOString(),
      },
      { cache: 'no-store' },
    );
  });
}
