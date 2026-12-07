import { z } from 'zod';
import { badRequest, conflict, runApi } from '@/lib/api/errors';
import { deviceCookie, ensureDevice, parseJsonBody, withSetCookie } from '@/lib/api/request';
import { enforceRateLimit, RATE_RULES } from '@/lib/api/rate';
import { CACHE_CONTROL, jsonResponse } from '@/lib/api/respond';
import { isCorridorSlug } from '@/lib/taxonomy';
import { getPackSummary } from '@/lib/trip/manifest';
import { ensureDeviceRow } from '@/db/queries/devices';
import {
  getPlannedTrip,
  insertTrip,
  insertTripStops,
  toTripDto,
  type TripRow,
} from '@/db/queries/trips';

export const runtime = 'nodejs';

const isoString = z.string().refine((value) => !Number.isNaN(Date.parse(value)), {
  message: 'Expected an ISO timestamp.',
});

const bodySchema = z.object({
  corridor: z.string().min(1).max(80),
  startsAt: isoString,
  endsAt: isoString,
});

const sameDates = (row: TripRow, startsAt: string, endsAt: string): boolean =>
  Date.parse(String(row.starts_at)) === Date.parse(startsAt) &&
  Date.parse(String(row.ends_at)) === Date.parse(endsAt);

const tripResponse = async (row: TripRow, stopCount: number, status: number) => {
  const dto = toTripDto(row);
  const pack = await getPackSummary(dto.corridor, stopCount);
  return jsonResponse(
    { ...dto, pack, homeRadiusBypassed: true },
    { status, cache: CACHE_CONTROL.noStore },
  );
};

const isUniqueViolation = (error: unknown): boolean => {
  if (!(error instanceof Error)) return false;
  return (
    (error as Error & { code?: string }).code === '23505' ||
    /duplicate key|unique constraint/i.test(error.message)
  );
};

export async function POST(request: Request): Promise<Response> {
  return runApi('POST /api/trips', request, async () => {
    const body = bodySchema.parse(await parseJsonBody(request, 8 * 1024));
    if (!isCorridorSlug(body.corridor)) {
      throw badRequest('Unknown corridor.', [
        { path: 'corridor', message: 'Unknown corridor.' },
      ]);
    }
    if (Date.parse(body.endsAt) <= Date.parse(body.startsAt)) {
      throw badRequest("'endsAt' must be after 'startsAt'.", [
        { path: 'endsAt', message: 'Must be after startsAt.' },
      ]);
    }

    const device = ensureDevice(request);
    // A first-time device has no row yet. The trip foreign key requires one,
    // so create it before the rate-limit and insert path. This also updates
    // last_seen_at for an existing device.
    await ensureDeviceRow(device.id);
    const { headers: rateHeaders } = await enforceRateLimit(
      `trip:${device.id}`,
      RATE_RULES.trips,
    );

    const existing = await getPlannedTrip(device.id, body.corridor);
    if (existing) {
      if (!sameDates(existing, body.startsAt, body.endsAt)) {
        throw conflict('A planned trip for this corridor already exists with different dates.');
      }
      const response = await tripResponse(existing, 0, 200);
      for (const [key, value] of Object.entries(rateHeaders)) response.headers.set(key, value);
      return device.isNew ? withSetCookie(response, deviceCookie(device.id)) : response;
    }

    let row: TripRow;
    try {
      row = await insertTrip({
        deviceId: device.id,
        corridor: body.corridor,
        startsAt: body.startsAt,
        endsAt: body.endsAt,
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const raced = await getPlannedTrip(device.id, body.corridor);
      if (!raced) throw error;
      if (!sameDates(raced, body.startsAt, body.endsAt)) {
        throw conflict('A planned trip for this corridor already exists with different dates.');
      }
      const response = await tripResponse(raced, 0, 200);
      for (const [key, value] of Object.entries(rateHeaders)) response.headers.set(key, value);
      return device.isNew ? withSetCookie(response, deviceCookie(device.id)) : response;
    }

    const stopCount = await insertTripStops(row.id, body.corridor);
    const response = await tripResponse(row, stopCount, 201);
    for (const [key, value] of Object.entries(rateHeaders)) response.headers.set(key, value);
    return device.isNew ? withSetCookie(response, deviceCookie(device.id)) : response;
  });
}
