import { z } from 'zod';
import { runApi, unprocessable } from '@/lib/api/errors';
import {
  deviceCookie,
  ensureDevice,
  langCookie,
  parseJsonBody,
  withSetCookie,
} from '@/lib/api/request';
import { CACHE_CONTROL, jsonResponse } from '@/lib/api/respond';
import { ensurePreference, getPreferences, updatePreferences } from '@/db/queries/preferences';
import { FACETS } from '@/lib/taxonomy';

export const runtime = 'nodejs';

const quiet = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

const patchSchema = z.object({
  radiusM: z.union([z.literal(5000), z.literal(10000), z.literal(15000), z.literal(25000)]).optional(),
  facets: z.array(z.enum(FACETS)).max(7).optional(),
  language: z.enum(['en', 'ta']).optional(),
  quietStart: quiet.nullable().optional(),
  quietEnd: quiet.nullable().optional(),
  notificationsEnabled: z.boolean().optional(),
  digestMode: z.boolean().optional(),
  pausedUntil: z
    .string()
    .nullable()
    .optional()
    .refine((value) => value == null || !Number.isNaN(Date.parse(value)), {
      message: 'Expected an ISO timestamp or null.',
    }),
  notifyOnArrival: z.boolean().optional(),
  notifyOnSearch: z.boolean().optional(),
  safetyAlertsEnabled: z.boolean().optional(),
  safetyRadiusM: z
    .union([z.literal(5000), z.literal(10000), z.literal(15000), z.literal(25000)])
    .optional(),
  safetyVideoLanguage: z.enum(['auto', 'en', 'ta', 'hi']).optional(),
});

export async function GET(request: Request): Promise<Response> {
  return runApi('GET /api/preferences', request, async (requestId) => {
    try {
      const device = ensureDevice(request);
      await ensurePreference(device.id);
      const preferences = await getPreferences(device.id);
      const response = jsonResponse(preferences, { cache: CACHE_CONTROL.noStore });
      return device.isNew ? withSetCookie(response, deviceCookie(device.id)) : response;
    } catch (error) {
      console.error(`[${requestId}] GET /api/preferences error:`, error);
      throw error;
    }
  });
}

export async function PATCH(request: Request): Promise<Response> {
  return runApi('PATCH /api/preferences', request, async () => {
    const patch = patchSchema.parse(await parseJsonBody(request, 8 * 1024));
    const device = ensureDevice(request);

    const result = await updatePreferences(device.id, patch);
    if (result.status === 'telegram_not_linked') {
      throw unprocessable('TELEGRAM_NOT_LINKED');
    }

    let response = jsonResponse(result.preferences, { cache: CACHE_CONTROL.noStore });
    if (device.isNew) response = withSetCookie(response, deviceCookie(device.id));
    if (patch.language) {
      response.headers.append('set-cookie', langCookie(patch.language));
    }
    return response;
  });
}
