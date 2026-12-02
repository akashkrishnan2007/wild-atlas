import { TripPackClient } from '@/components/trip/TripPackClient';

export const dynamic = 'force-dynamic';

export default function TripPackPage() {
  return <TripPackClient initialCorridor="coimbatore-valparai" />;
}
