import { LandingPage } from '@/components/landing/LandingPage';
import { getAtlasOverview } from '@/db/queries/overview';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const overview = await getAtlasOverview();
  return <LandingPage overview={overview} />;
}
