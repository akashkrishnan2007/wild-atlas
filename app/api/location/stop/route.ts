import { z } from 'zod';
import { stopLocationSession } from '@/db/queries/location';
import { runApi } from '@/lib/api/errors';
import { deviceCookie, ensureDevice, withSetCookie } from '@/lib/api/request';
import { CACHE_CONTROL, jsonResponse } from '@/lib/api/respond';

export const runtime = 'nodejs';

const stopSchema = z.object({
  sessionId: z.string().uuid().optional(),
});

export async function POST(request: Request): Promise<Response> {
  return runApi('POST /api/location/stop', request, async () => {
    const device = ensureDevice(request);

    let parsed: z.infer<typeof stopSchema> = {};
    try {
      const text = await request.text();
      if (text.trim()) {
        parsed = stopSchema.parse(JSON.parse(text));
      }
    } catch {
      parsed = {};
    }

    await stopLocationSession(device.id, parsed.sessionId);

    const response = jsonResponse(
      { stopped: true },
      { cache: CACHE_CONTROL.noStore },
    );

    return device.isNew ? withSetCookie(response, deviceCookie(device.id)) : response;
  });
}
