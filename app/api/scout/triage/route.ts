import { getTriageQueue, triageCandidate } from '@/lib/scout/triage';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status')?.split(',') || ['NEW', 'TRIAGED'];
    const limit = parseInt(searchParams.get('limit') || '20');
    const offset = parseInt(searchParams.get('offset') || '0');
    
    const { candidates, total } = await getTriageQueue({ status, limit, offset });
    
    return Response.json({ candidates, total, limit, offset });
  } catch (error) {
    console.error('Triage queue error:', error);
    return Response.json(
      { error: 'Failed to fetch triage queue' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { candidateId, action, triagedBy, reason, rejectionReason, openQuestions } = body;
    
    if (!candidateId || !action || !triagedBy) {
      return Response.json(
        { error: 'Missing required fields: candidateId, action, triagedBy' },
        { status: 400 }
      );
    }
    
    if (!['VERIFY', 'QUARANTINE', 'REJECT'].includes(action)) {
      return Response.json(
        { error: 'Invalid action. Must be VERIFY, QUARANTINE, or REJECT' },
        { status: 400 }
      );
    }
    
    await triageCandidate(candidateId, action, triagedBy, reason, rejectionReason, openQuestions);
    
    return Response.json({ success: true, action, candidateId });
  } catch (error) {
    console.error('Triage action error:', error);
    return Response.json(
      { error: 'Triage action failed', details: error instanceof Error ? error.message : 'Unknown' },
      { status: 500 }
    );
  }
}