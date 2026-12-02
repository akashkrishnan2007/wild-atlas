import { extractSignals } from '@/lib/scout/extract';
import { clusterSignals } from '@/lib/scout/cluster';
import { checkNovelty } from '@/lib/scout/novelty';
import { scoreCandidates } from '@/lib/scout/score';

export const runtime = 'nodejs';
export const maxDuration = 300;

export async function POST(request: Request) {
  try {
    const authHeader = request.headers.get('authorization');
    if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const results = {
      extract: { processed: 0, updated: 0 },
      cluster: { clustersCreated: 0, signalsClustered: 0, duplicatesFound: 0 },
      novelty: { processed: 0, updated: 0 },
      score: { processed: 0, updated: 0 },
    };

    // 1. Extract
    results.extract = await extractSignals(100);

    // 2. Cluster
    results.cluster = await clusterSignals();

    // 3. Novelty
    results.novelty = await checkNovelty(50);

    // 4. Score
    results.score = await scoreCandidates(50);

    return Response.json({
      success: true,
      results,
    });
  } catch (error) {
    console.error('Scout process failed:', error);
    return Response.json(
      { error: 'Process failed', details: error instanceof Error ? error.message : 'Unknown' },
      { status: 500 }
    );
  }
}

export async function GET() {
  return Response.json({
    message: 'POST to run full Scout pipeline: extract → cluster → novelty → score',
    steps: ['extract', 'cluster', 'novelty', 'score'],
  });
}