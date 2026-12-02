// @ts-nocheck
/**
 * Triage Queue - Human review interface for candidates
 * Status: NEW → TRIAGED → VERIFYING → VERIFIED/PUBLISHED | QUARANTINED | REJECTED
 */

import { db } from '@/db/client';
import { candidate, signal, candidateSignal, verificationTask, discoveryEvent, signalSource } from '@/db/schema/signals';
import { place } from '@/db/schema/place';
import { sql, and, eq, desc, isNull, inArray } from 'drizzle-orm';

export interface TriageCandidate {
  id: string;
  nameVariants: Array<{ text: string; script: 'tamil' | 'latin' | 'other'; source: string; confidence: string }>;
  centroid: { lat: number; lon: number } | null;
  centroidPrecision: string;
  nearestSettlement: string | null;
  district: string | null;
  emergenceScore: number | null;
  velocity: number | null;
  documentation: number | null;
  novelty: string;
  signalCount: number;
  distinctSources: number;
  signalDateRange: { earliest: string; latest: string } | null;
  sampleUrls: string[];
  proposedFacets: string[];
  documentationCheck: any;
  nearestBaseTown: any;
  accessStatus: any;
  safetyFlags: string[];
  culturalFlags: string[];
  openQuestions: string[];
  whySurfaced: string | null;
  recommendedAction: string;
  rejectionReason: string | null;
  status: string;
  createdAt: Date;
  signals: Array<{
    id: string;
    source: string;
    title: string;
    url: string;
    publishedAt: Date;
    engagement: any;
    geoHint: any;
  }>;
}

/**
 * Get triage queue - candidates ready for human review
 */
export async function getTriageQueue(filters?: {
  status?: string[];
  limit?: number;
  offset?: number;
}): Promise<{ candidates: TriageCandidate[]; total: number }> {
  const whereConditions = [];
  
  if (filters?.status?.length) {
    whereConditions.push(inArray(candidate.status, filters.status));
  } else {
    whereConditions.push(inArray(candidate.status, ['NEW', 'TRIAGED']));
  }
  
  // Must have passed minimum evidence gate (emergence score not null)
  whereConditions.push(sql`${candidate.emergenceScore} IS NOT NULL`);
  
  const orderBy = desc(candidate.emergenceScore);
  const limit = filters?.limit || 20;
  const offset = filters?.offset || 0;
  
  // Get total count
  const countResult = await db
    .select({ count: sql<number>`count(*)` })
    .from(candidate)
    .where(and(...whereConditions));
  
  const total = countResult[0]?.count || 0;
  
  // Get candidates
  const candidates = await db
    .select()
    .from(candidate)
    .where(and(...whereConditions))
    .orderBy(orderBy)
    .limit(limit)
    .offset(offset);
  
  // Enrich with signals
  const enriched: TriageCandidate[] = [];
  
  for (const cand of candidates) {
    const signals = await db
      .select({
        id: signal.id,
        source: signal.source,
        title: signal.title,
        url: signal.url,
        publishedAt: signal.publishedAt,
        engagement: signal.engagement,
        geoHint: signal.geoHint,
      })
      .from(signal)
      .innerJoin(candidateSignal, eq(candidateSignal.signalId, signal.id))
      .where(eq(candidateSignal.candidateId, cand.id))
      .orderBy(desc(signal.publishedAt));
    
    const centroid = parseCentroid(cand.centroid);
    
    enriched.push({
      id: cand.id,
      nameVariants: cand.nameVariants,
      centroid,
      centroidPrecision: cand.centroidPrecision,
      nearestSettlement: cand.nearestSettlement,
      district: cand.district,
      emergenceScore: cand.emergenceScore ? parseFloat(cand.emergenceScore.toString()) : null,
      velocity: cand.velocity ? parseFloat(cand.velocity.toString()) : null,
      documentation: cand.documentation ? parseFloat(cand.documentation.toString()) : null,
      novelty: cand.novelty,
      signalCount: cand.signalCount,
      distinctSources: cand.distinctSources,
      signalDateRange: cand.signalDateRange,
      sampleUrls: cand.sampleUrls,
      proposedFacets: cand.proposedFacets,
      documentationCheck: cand.documentationCheck,
      nearestBaseTown: cand.nearestBaseTown,
      accessStatus: cand.accessStatus,
      safetyFlags: cand.safetyFlags,
      culturalFlags: cand.culturalFlags,
      openQuestions: cand.openQuestions,
      whySurfaced: cand.whySurfaced,
      recommendedAction: cand.recommendedAction,
      rejectionReason: cand.rejectionReason,
      status: cand.status,
      createdAt: cand.createdAt,
      signals,
    });
  }
  
  return { candidates: enriched, total };
}

/**
 * Triage action - human decision on candidate
 */
export async function triageCandidate(
  candidateId: string,
  action: 'VERIFY' | 'QUARANTINE' | 'REJECT',
  triagedBy: string,
  reason?: string,
  rejectionReason?: 'NOT_A_PLACE' | 'ALREADY_DOCUMENTED' | 'PRIVATE_LAND' | 'RESTRICTED_AREA' | 'CULTURALLY_SENSITIVE' | 'UNSAFE' | 'INSUFFICIENT_EVIDENCE' | 'DUPLICATE',
  openQuestions?: string[]
): Promise<void> {
  const now = new Date();
  
  if (action === 'VERIFY') {
    // Create verification task
    await db.transaction(async (tx) => {
      // Update candidate
      await tx
        .update(candidate)
        .set({
          status: 'VERIFYING',
          triagedAt: now,
          triagedBy,
          recommendedAction: 'VERIFY',
          openQuestions: openQuestions || [],
        })
        .where(eq(candidate.id, candidateId));
      
      // Create verification task with checklist
      await tx.insert(verificationTask).values({
        candidateId,
        assignee: triagedBy,
        checklist: generateVerificationChecklist(candidateId),
      });
      
      // Log discovery event
      await tx.insert(discoveryEvent).values({
        candidateId,
        eventType: 'TRIAGED',
        evidence: { action: 'VERIFY', triagedBy, reason },
        occurredAt: now,
      });
    });
  } else if (action === 'QUARANTINE') {
    await db.transaction(async (tx) => {
      await tx
        .update(candidate)
        .set({
          status: 'QUARANTINED',
          triagedAt: now,
          triagedBy,
          recommendedAction: 'QUARANTINE',
          openQuestions: openQuestions || [],
        })
        .where(eq(candidate.id, candidateId));
      
      await tx.insert(discoveryEvent).values({
        candidateId,
        eventType: 'QUARANTINED',
        evidence: { action: 'QUARANTINE', triagedBy, reason },
        occurredAt: now,
      });
    });
  } else if (action === 'REJECT') {
    await db.transaction(async (tx) => {
      await tx
        .update(candidate)
        .set({
          status: 'REJECTED',
          triagedAt: now,
          triagedBy,
          recommendedAction: 'REJECT',
          rejectionReason: rejectionReason || 'INSUFFICIENT_EVIDENCE',
          openQuestions: openQuestions || [],
        })
        .where(eq(candidate.id, candidateId));
      
      await tx.insert(discoveryEvent).values({
        candidateId,
        eventType: 'REJECTED',
        evidence: { action: 'REJECT', triagedBy, reason, rejectionReason },
        occurredAt: now,
      });
    });
  }
}

/**
 * Generate verification checklist based on candidate properties
 */
function generateVerificationChecklist(candidateId: string): Array<{
  id: string;
  question: string;
  answer?: 'YES' | 'NO' | 'UNKNOWN';
  evidenceUrls?: string[];
  notes?: string;
}> {
  return [
    {
      id: 'access_point',
      question: 'Is there a clear, safe access point (parking/trailhead) separate from the site coordinates?',
    },
    {
      id: 'access_road',
      question: 'What is the road condition to the access point? (paved / gravel / jeep track / walk only)',
    },
    {
      id: 'gate_timing',
      question: 'What are the gate opening/closing hours? Are there closed days?',
    },
    {
      id: 'permits',
      question: 'Is a permit required? If yes, where/how to obtain?',
    },
    {
      id: 'night_driving',
      question: 'Is night driving banned on the access road?',
    },
    {
      id: 'safety',
      question: 'Any safety hazards? (steep drops, flash floods, wildlife, landslides)',
    },
    {
      id: 'cultural',
      question: 'Is this an active worship site, sacred grove, or culturally sensitive area?',
    },
    {
      id: 'base_town',
      question: 'Which is the nearest base town with fuel, food, stay options?',
    },
    {
      id: 'last_mile',
      question: 'Describe the last mile from access point to site (surface, distance, time).',
    },
    {
      id: 'coordinates',
      question: 'Confirm the exact access point coordinates (not the site itself if restricted).',
    },
  ];
}

/**
 * Complete verification - publish or quarantine
 */
export async function completeVerification(
  candidateId: string,
  outcome: 'VERIFIED' | 'QUARANTINED' | 'REJECTED',
  verifiedBy: string,
  evidenceUrls: string[],
  notes?: string
): Promise<void> {
  const now = new Date();
  
  if (outcome === 'VERIFIED') {
    // Create place from candidate
    const cand = await db.select().from(candidate).where(eq(candidate.id, candidateId)).limit(1);
    if (cand.length === 0) throw new Error('Candidate not found');
    
    const c = cand[0];
    const centroid = parseCentroid(c.centroid);
    
    await db.transaction(async (tx) => {
      // Create place entry
      const placeResult = await tx.insert(place).values({
        slug: `candidate-${candidateId.slice(0, 8)}`,
        nameEn: c.nameVariants.find((v: any) => v.script === 'latin')?.text || c.nameVariants[0]?.text || 'Unknown',
        nameTa: c.nameVariants.find((v: any) => v.script === 'tamil')?.text || c.nameVariants[0]?.text || 'Unknown',
        nameVariants: c.nameVariants.map((v: any) => v.text),
        summaryEn: `Discovered via Scout pipeline. ${c.whySurfaced || ''}`,
        summaryTa: `Scout வழியாக கண்டுபிடிக்கப்பட்ட இடம். ${c.whySurfaced || ''}`,
        bodyEn: {
          story: `This place was discovered through the Scout emergence detection pipeline. ${c.whySurfaced || ''}`,
          documented: 'Field verification pending.',
          lore: null,
          gettingThere: 'To be documented during verification.',
          practical: 'Access details to be confirmed.',
        },
        bodyTa: {
          story: `இந்த இடம் Scout pojavாத்தல் கானில் மூலம் கண்டுபிடிக்கப்பட்டது. ${c.whySurfaced || ''}`,
          documented: 'மேற்கோள் சரிபார்ப்பு நடப்பில்.',
          lore: null,
          gettingThere: 'செல்வது எப்படி என்பதை சரிபார்ப்பு време எழுதப்படும்.',
          practical: 'அணுகல் விவரங்கள் உறுதிசெய்யப்படும்.',
        },
        facets: c.proposedFacets,
        accessStatus: c.accessStatus?.value || 'UNKNOWN',
        accessPoint: centroid
          ? sql`ST_SetSRID(ST_MakePoint(${centroid.lon}, ${centroid.lat}), 4326)::geography`
          : null,
        safetyClass: c.safetyFlags.includes('HAZARDOUS') ? 'HAZARDOUS' : 'MODERATE',
        culturalStatus: c.culturalFlags.includes('SENSITIVE') ? 'SENSITIVE' : 'SECULAR',
        confidence: 'PARTIAL',
        lastMileSurface: 'WALK',
        lastMileKm: null,
        lastMileMinutes: null,
        permitRequired: c.accessStatus?.value === 'PERMIT',
        nightDrivingBanned: c.safetyFlags.includes('NIGHT_DRIVING_BANNED'),
        authoredBy: verifiedBy,
        reviewedBy: verifiedBy,
        tamilReviewedBy: null, // Must be filled by Tamil reviewer
        lastVerifiedAt: now,
        publishSiteCoordinates: !c.culturalFlags.includes('SENSITIVE') && !c.safetyFlags.includes('HAZARDOUS'),
      }).returning({ id: place.id });
      
      const placeId = placeResult[0].id;
      
      // Update candidate
      await tx
        .update(candidate)
        .set({
          status: 'VERIFIED',
          verifiedAt: now,
          verifiedBy,
          publishedAt: now,
        })
        .where(eq(candidate.id, candidateId));
      
      // Update verification task
      await tx
        .update(verificationTask)
        .set({
          outcome: 'VERIFIED',
          completedAt: now,
          evidenceUrls,
        })
        .where(eq(verificationTask.candidateId, candidateId));
      
      // Link candidate to place
      await tx.insert(discoveryEvent).values({
        placeId,
        candidateId,
        eventType: 'VERIFIED',
        evidence: { verifiedBy, notes, evidenceUrls },
        occurredAt: now,
      });
    });
  } else {
    await db.transaction(async (tx) => {
      await tx
        .update(candidate)
        .set({
          status: outcome,
          verifiedAt: now,
          verifiedBy,
        })
        .where(eq(candidate.id, candidateId));
      
      await tx
        .update(verificationTask)
        .set({
          outcome,
          completedAt: now,
          evidenceUrls,
        })
        .where(eq(verificationTask.candidateId, candidateId));
      
      await tx.insert(discoveryEvent).values({
        candidateId,
        eventType: outcome === 'QUARANTINED' ? 'QUARANTINED' : 'REJECTED',
        evidence: { verifiedBy, notes, evidenceUrls },
        occurredAt: now,
      });
    });
  }
}

function parseCentroid(centroid: any): { lat: number; lon: number } | null {
  if (!centroid) return null;
  if (typeof centroid === 'string') {
    const match = centroid.match(/POINT\s*\(\s*([\d.-]+)\s+([\d.-]+)\s*\)/);
    if (match) {
      return { lon: parseFloat(match[1]), lat: parseFloat(match[2]) };
    }
    try {
      const parsed = JSON.parse(centroid);
      if (parsed.type === 'Point' && Array.isArray(parsed.coordinates)) {
        return { lon: parsed.coordinates[0], lat: parsed.coordinates[1] };
      }
    } catch {}
  }
  return null;
}
