'use client';

import { useRouter } from 'next/navigation';
import { AppShell } from '@/components/layout/AppShell';
import { LocationExplainer } from '@/components/location/LocationExplainerModal';
import { useAppStore } from '@/lib/store';

export const dynamic = 'force-dynamic';

export default function LocationPermissionPage() {
  const router = useRouter();
  const { language } = useAppStore();

  return (
    <AppShell>
      <LocationExplainer
        language={language}
        onSuccess={(nearby) => {
          if (nearby.places.length > 0) {
            router.push(`/map?place=${encodeURIComponent(nearby.places[0].slug)}`);
          } else {
            router.push('/map');
          }
        }}
        onChooseBaseTown={() => router.push('/map')}
      />
    </AppShell>
  );
}
