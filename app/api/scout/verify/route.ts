import { completeVerification } from '@/lib/scout/triage';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { candidateId, outcome, verifiedBy, evidenceUrls, notes } = body;
    
    if (!candidateId || !outcome || !verifiedBy) {
      return Response.json(
        { error: 'Missing required fields: candidateId, outcome, verifiedBy' },
        { status: 400 }
      );
    }
    
    if (!['VERIFIED', 'QUARANTINED', 'REJECTED'].includes(outcome)) {
      return Response.json(
        { error: 'Invalid outcome. Must be VERIFIED, QUARANTINED, or REJECTED' },
        { status: 400 }
      );
    }
    
    await completeVerification(candidateId, outcome, verifiedBy, evidenceUrls || [], notes);
    
    return Response.json({ success: true, outcome, candidateId });
  } catch (error) {
    console.error('Verification completion error:', error);
    return Response.json(
      { error: 'Verification failed', details: error instanceof Error ? error.message : 'Unknown' },
      { status: 500 }
    );
  }
}

export async function GET() {
  return Response.json({
    message: 'POST to complete verification',
    outcomes: ['VERIFIED', 'QUARANTINED', 'REJECTED'],
    requiredFields: ['candidateId', 'outcome', 'verifiedBy', 'evidenceUrls[]'],
  });
}