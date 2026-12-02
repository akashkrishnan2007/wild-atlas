import { z } from 'zod';
import { badRequest, notFound, runApi } from '@/lib/api/errors';
import {
  deviceCookie,
  ensureDevice,
  ipHash,
  parseJsonBody,
  withSetCookie,
} from '@/lib/api/request';
import { enforceRateLimit, RATE_RULES } from '@/lib/api/rate';
import { CACHE_CONTROL, jsonResponse } from '@/lib/api/respond';
import { CORRECTION_FIELDS, CORRECTION_SUCCESS } from '@/lib/corrections';
import { ensureDeviceRow } from '@/db/queries/devices';
import { findPublicPlaceId, insertCorrection } from '@/db/queries/corrections';

export const runtime = 'nodejs';

const bodySchema = z.object({
  placeSlug: z.string().regex(/^[a-z0-9-]+$/),
  field: z.enum(CORRECTION_FIELDS),
  message: z.string().min(10).max(2000),
  channel: z.literal('WEB').default('WEB'),
  website: z.string().max(200).default(''),
});

const looksLikeHtml = (value: string): boolean => /<\/?[a-z][^>]*>/i.test(value);

export async function POST(request: Request): Promise<Response> {
  return runApi('POST /api/corrections', request, async () => {
    const parsed = bodySchema.parse(await parseJsonBody(request, 8 * 1024));
    const message = parsed.message.trim();

    if (looksLikeHtml(message)) {
      throw badRequest('The message must be plain text; HTML is not accepted.', [
        { path: 'message', message: 'HTML is not allowed.' },
      ]);
    }

    const receivedAt = new Date().toISOString();

    // Honeypot: pretend success and write nothing at all.
    if (parsed.website.trim() !== '') {
      return jsonResponse(
        { status: 'OPEN', receivedAt, message: CORRECTION_SUCCESS },
        { status: 201, cache: CACHE_CONTROL.noStore },
      );
    }

    const device = ensureDevice(request);
    const { headers: rateHeaders } = await enforceRateLimit(
      ipHash(request),
      RATE_RULES.corrections,
    );

    const placeId = await findPublicPlaceId(parsed.placeSlug);
    if (!placeId) throw notFound('Place not found.');

    await ensureDeviceRow(device.id);
    const correction = await insertCorrection({
      placeId,
      deviceId: device.id,
      field: parsed.field,
      message,
      channel: 'WEB',
    });
    if (!correction) throw new Error('Correction insert returned no row');

    const response = jsonResponse(
      {
        id: correction.id,
        status: correction.status,
        receivedAt,
        message: CORRECTION_SUCCESS,
      },
      { status: 201, cache: CACHE_CONTROL.noStore, headers: rateHeaders },
    );

    return device.isNew ? withSetCookie(response, deviceCookie(device.id)) : response;
  });
}
