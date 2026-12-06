import { harvestAllSources } from '@/lib/scout/harvest';
import { extractSignals } from '@/lib/scout/extract';
import { clusterSignals } from '@/lib/scout/cluster';
import { checkNovelty } from '@/lib/scout/novelty';
import { scoreCandidates } from '@/lib/scout/score';

export const runtime = 'nodejs';
export const maxDuration = 300; // 5 minutes (Hobby plan maximum)

export async function GET(request: Request) {
  try {
    // Verify cron secret
    const authHeader = request.headers.get('authorization');
    if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const startTime = Date.now();
    const results: { steps: Record<string, unknown> } = { steps: {} };

    // Step 1: Harvest (run daily, Firecrawl primary)
    console.log('[Cron] Starting harvest...');
    const harvestStart = Date.now();
    const harvestResults = await harvestAllSources();
    results.steps.harvest = {
      duration: Date.now() - harvestStart,
      sourcesRun: harvestResults.length,
      signalsFound: harvestResults.reduce((sum, r) => sum + r.signalsFound, 0),
      signalsNew: harvestResults.reduce((sum, r) => sum + r.signalsNew, 0),
      errors: harvestResults.flatMap((r) => r.errors).length,
    };
    console.log('[Cron] Harvest complete:', results.steps.harvest);

    // Step 2: Extract (run after harvest)
    console.log('[Cron] Starting extraction...');
    const extractStart = Date.now();
    const extractResult = await extractSignals(200);
    results.steps.extract = { ...extractResult, duration: Date.now() - extractStart } as Record<string, unknown>;
    console.log('[Cron] Extraction complete:', results.steps.extract);

    // Step 3: Cluster
    console.log('[Cron] Starting clustering...');
    const clusterStart = Date.now();
    const clusterResult = await clusterSignals();
    results.steps.cluster = { ...clusterResult, duration: Date.now() - clusterStart } as Record<string, unknown>;
    console.log('[Cron] Clustering complete:', results.steps.cluster);

    // Step 4: Novelty
    console.log('[Cron] Starting novelty check...');
    const noveltyStart = Date.now();
    const noveltyResult = await checkNovelty(100);
    results.steps.novelty = { ...noveltyResult, duration: Date.now() - noveltyStart } as Record<string, unknown>;
    console.log('[Cron] Novelty complete:', results.steps.novelty);

    // Step 5: Score
    console.log('[Cron] Starting scoring...');
    const scoreStart = Date.now();
    const scoreResult = await scoreCandidates(100);
    results.steps.score = { ...scoreResult, duration: Date.now() - scoreStart } as Record<string, unknown>;
    console.log('[Cron] Scoring complete:', results.steps.score);

    const totalDuration = Date.now() - startTime;

    return Response.json({
      success: true,
      totalDuration,
      timestamp: new Date().toISOString(),
      results,
    });
  } catch (error) {
    console.error('[Cron] Scout pipeline failed:', error);
    return Response.json(
      {
        error: 'Scout pipeline failed',
        details: error instanceof Error ? error.message : 'Unknown',
      },
      { status: 500 },
    );
  }
}
