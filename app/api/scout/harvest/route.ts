import { harvestAllSources } from '@/lib/scout/harvest';

export const runtime = 'nodejs';
export const maxDuration = 300; // 5 minutes

export async function POST(request: Request) {
  try {
    const authHeader = request.headers.get('authorization');
    const expectedKey = process.env.CRON_SECRET || '';
    const authMatch = authHeader?.startsWith('Bearer ');

    if (!authMatch || authHeader?.includes(expectedKey) !== true) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const results = await harvestAllSources();

    const totalFound = results.reduce((sum, r) => sum + r.signalsFound, 0);
    const totalNew = results.reduce((sum, r) => sum + r.signalsNew, 0);
    const allErrors = results.flatMap(r => r.errors);

    return Response.json({
      success: true,
      summary: {
        sourcesRun: results.length,
        signalsFound: totalFound,
        signalsNew: totalNew,
        errors: allErrors.length,
      },
      results,
    });
  } catch (error) {
    console.error('Harvest failed:', error);
    return Response.json(
      { error: 'Harvest failed', details: error instanceof Error ? error.message : 'Unknown' },
      { status: 500 }
    );
  }
}

export async function GET() {
  return Response.json({
    message: 'POST to trigger harvest. Requires Authorization: Bearer CRON_SECRET',
    sources: ['FIRECRAWL', 'YOUTUBE', 'REDDIT', 'NEWS_RSS', 'OSM_NOTES', 'WIKIMEDIA', 'FACEBOOK_GROUP'],
    note: 'Firecrawl is primary source. Official APIs run if configured.'
  });
}
