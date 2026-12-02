import { TripPackClient } from '@/components/trip/TripPackClient';

export const dynamic = 'force-dynamic';

export default async function CorridorTripPackPage({
  params,
}: {
  params: Promise<{ corridor: string }>;
}) {
  const { corridor } = await params;
  return <TripPackClient initialCorridor={corridor} />;
}
