import { runApi } from '@/lib/api/errors';
import { requireDevice } from '@/lib/api/request';
import { CACHE_CONTROL, jsonResponse } from '@/lib/api/respond';
import { unlinkDevice } from '@/lib/telegram/link';

export const runtime = 'nodejs';

export async function POST(request: Request): Promise<Response> {
  return runApi('POST /api/telegram/unlink', request, async () => {
    const device = requireDevice(request);
    const unlinked = await unlinkDevice(device.id);
    return jsonResponse(
      { unlinked, notificationsEnabled: false },
      { cache: CACHE_CONTROL.noStore },
    );
  });
}
