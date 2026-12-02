import { ensureDeviceRow } from '@/db/queries/devices';
import { getActiveChatIdForDevice, getActiveLocationSession } from '@/db/queries/location';
import { ensurePreference, getPreferences } from '@/db/queries/preferences';
import { runApi } from '@/lib/api/errors';
import { deviceCookie, ensureDevice, withSetCookie } from '@/lib/api/request';
import { CACHE_CONTROL, jsonResponse } from '@/lib/api/respond';

export const runtime = 'nodejs';

export async function GET(request: Request): Promise<Response> {
  return runApi('GET /api/location/status', request, async () => {
    const device = ensureDevice(request);
    await ensureDeviceRow(device.id);
    await ensurePreference(device.id);

    const [session, chatId, prefs] = await Promise.all([
      getActiveLocationSession(device.id),
      getActiveChatIdForDevice(device.id),
      getPreferences(device.id),
    ]);

    const response = jsonResponse(
      {
        active: Boolean(session),
        session,
        telegramLinked: Boolean(chatId),
        notificationsEnabled: prefs.notificationsEnabled,
      },
      { cache: CACHE_CONTROL.noStore },
    );

    return device.isNew ? withSetCookie(response, deviceCookie(device.id)) : response;
  });
}
