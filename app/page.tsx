import { Suspense } from 'react';
import { MapHomeClient } from '@/components/map/MapHomeClient';

export const dynamic = 'force-dynamic';

export default function HomePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#fcf9f5]" />}>
      <MapHomeClient />
    </Suspense>
  );
}
