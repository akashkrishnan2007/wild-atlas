import { notFound, runApi } from '@/lib/api/errors';
import { requireDevice } from '@/lib/api/request';
import { parseUuidParam } from '@/lib/api/query';
import { CACHE_CONTROL, jsonResponse } from '@/lib/api/respond';
import { getPackSummary } from '@/lib/trip/manifest';
import {
  cancelTrip,
  getTripById,
  getTripStops,
  toTripDto,
} from '@/db/queries/trips';

export const runtime = 'nodejs';

type Context = { params: Promise<{ tripId: string }> };

export async function GET(request: Request, context: Context): Promise<Response> {
  return runApi('GET /api/trips/[tripId]', request, async () => {
    const device = requireDevice(request);
    const { tripId } = await context.params;
    parseUuidParam(tripId);

    const trip = await getTripById(device.id, tripId);
    if (!trip) throw notFound('Trip not found.');

    const stops = await getTripStops(trip.id);
    const pack = await getPackSummary(trip.corridor, stops.length);
    return jsonResponse(
      { ...toTripDto(trip), stops, pack },
      { cache: CACHE_CONTROL.noStore },
    );
  });
}

export async function DELETE(request: Request, context: Context): Promise<Response> {
  return runApi('DELETE /api/trips/[tripId]', request, async () => {
    const device = requireDevice(request);
    const { tripId } = await context.params;
    parseUuidParam(tripId);

    const cancelled = await cancelTrip(device.id, tripId);
    if (!cancelled) throw notFound('Trip not found.');

    return jsonResponse({ deleted: true, tripId }, { cache: CACHE_CONTROL.noStore });
  });
}
