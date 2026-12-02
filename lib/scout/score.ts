// @ts-nocheck
/**
 * Emergence Scoring - Calculate attention velocity / documentation gap
 * Formula: emergence = velocity * decay(days_since_last_signal) / (1 + documentation)
 */

import { db } from '@/db/client';
import { candidate, signal, candidateSignal } from '@/db/schema/signals';
import { sql, and, eq, desc, gte, lte } from 'drizzle-orm';

interface ScoringInput {
  signalCount: number;
  distinctSources: number;
  signalDateRange: { earliest: string; latest: string } | null;
  engagement: {
    totalViews: number;
    totalLikes: number;
    totalComments: number;
    totalShares: number;
  };
  documentation: number;
  wikimediaPageviews: number;
  searchImpressions: number;
}

interface ScoringResult {
  candidateId: string;
  attention: number;
  velocity: number;
  decay: number;
  emergence: number;
  passesGate: boolean;
  gateReasons: string[];
}

/**
 * Score all candidates with novelty assessed
 */
export async function scoreCandidates(batchSize: number = 50): Promise<{ processed: number; updated: number }> {
  const candidates = await db
    .select()
    .from(candidate)
    .where(sql`${candidate.novelty} IS NOT NULL AND ${candidate.emergenceScore} IS NULL`)
    .limit(batchSize);
  
  let updated = 0;
  
  for (const cand of candidates) {
    try {
      const result = await scoreCandidate(cand);
      
      await db
        .update(candidate)
        .set({
          emergenceScore: result.emergence.toFixed(3),
          velocity: result.velocity.toFixed(3),
        })
        .where(eq(candidate.id, cand.id));
      
      updated++;
    } catch (error) {
      console.error(`Scoring failed for ${cand.id}:`, error);
    }
  }
  
  return { processed: candidates.length, updated };
}

/**
 * Calculate emergence score for a candidate
 */
async function scoreCandidate(cand: any): Promise<ScoringResult> {
  // Get all signals for this candidate
  const signals = await db
    .select({
      source: signal.source,
      capturedAt: signal.capturedAt,
      publishedAt: signal.publishedAt,
      engagement: signal.engagement,
    })
    .from(signal)
    .innerJoin(candidateSignal, eq(candidateSignal.signalId, signal.id))
    .where(eq(candidateSignal.candidateId, cand.id));
  
  // Calculate inputs
  const input = calculateScoringInput(signals, cand);
  
  // Calculate attention
  // attention(t) = 3*mentions + 2*engagement + 1*wikimedia_pageviews + 1*search_impressions
  const mentions = input.signalCount;
  const engagement = input.engagement.totalLikes + input.engagement.totalComments + input.engagement.totalShares;
  
  const attention = 3 * mentions + 2 * engagement + input.wikimediaPageviews + input.searchImpressions;
  
  // Calculate velocity
  // velocity = (attention_7d - attention_prev_7d) / max(attention_prev_7d, 5)
  const velocity = await calculateVelocity(cand.id);
  
  // Calculate decay
  // decay(days_since_last_signal)
  const decay = calculateDecay(input.signalDateRange);
  
  // Calculate emergence
  // emergence = velocity * decay / (1 + documentation)
  const documentation = parseFloat(cand.documentation || '0');
  const emergence = (velocity * decay) / (1 + documentation);
  
  // Check minimum evidence gate
  const { passesGate, gateReasons } = checkMinimumEvidenceGate(input, cand);
  
  return {
    candidateId: cand.id,
    attention,
    velocity,
    decay,
    emergence: Math.max(0, emergence),
    passesGate,
    gateReasons,
  };
}

function calculateScoringInput(signals: any[], cand: any): ScoringInput {
  const now = new Date();
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const fourteenDaysAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
  
  let totalViews = 0;
  let totalLikes = 0;
  let totalComments = 0;
  let totalShares = 0;
  
  let attention7d = 0;
  let attentionPrev7d = 0;
  
  const sources = new Set<string>();
  let earliest = now;
  let latest = new Date(0);
  
  for (const sig of signals) {
    sources.add(sig.source);
    
    const pubDate = sig.publishedAt ? new Date(sig.publishedAt) : sig.capturedAt;
    if (pubDate < earliest) earliest = pubDate;
    if (pubDate > latest) latest = pubDate;
    
    const eng = sig.engagement || {};
    totalViews += eng.views || 0;
    totalLikes += eng.likes || 0;
    totalComments += eng.comments || 0;
    totalShares += eng.shares || 0;
    
    // Calculate attention per signal
    const sigAttention = 3 + 2 * ((eng.likes || 0) + (eng.comments || 0) + (eng.shares || 0));
    
    if (pubDate >= sevenDaysAgo) {
      attention7d += sigAttention;
    } else if (pubDate >= fourteenDaysAgo) {
      attentionPrev7d += sigAttention;
    }
  }
  
  return {
    signalCount: signals.length,
    distinctSources: sources.size,
    signalDateRange: earliest < latest ? {
      earliest: earliest.toISOString(),
      latest: latest.toISOString(),
    } : null,
    engagement: {
      totalViews,
      totalLikes,
      totalComments,
      totalShares,
    },
    documentation: parseFloat(cand.documentation || '0'),
    wikimediaPageviews: 0, // TODO: fetch from Wikimedia API
    searchImpressions: 0, // TODO: estimate from search trends
  };
}

async function calculateVelocity(candidateId: string): Promise<number> {
  // Get signals from last 14 days
  const now = new Date();
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const fourteenDaysAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
  
  const signals = await db
    .select({
      source: signal.source,
      publishedAt: signal.publishedAt,
      capturedAt: signal.capturedAt,
      engagement: signal.engagement,
    })
    .from(signal)
    .innerJoin(candidateSignal, eq(candidateSignal.signalId, signal.id))
    .where(and(
      eq(candidateSignal.candidateId, candidateId),
      gte(signal.capturedAt, fourteenDaysAgo)
    ));
  
  let attention7d = 0;
  let attentionPrev7d = 0;
  const sevenDaysAgoMs = sevenDaysAgo.getTime();
  const fourteenDaysAgoMs = fourteenDaysAgo.getTime();
  
  for (const sig of signals) {
    const pubDate = sig.publishedAt ? new Date(sig.publishedAt).getTime() : new Date(sig.capturedAt).getTime();
    const eng = sig.engagement || {};
    const sigAttention = 3 + 2 * ((eng.likes || 0) + (eng.comments || 0) + (eng.shares || 0));
    
    if (pubDate >= sevenDaysAgoMs) {
      attention7d += sigAttention;
    } else if (pubDate >= fourteenDaysAgoMs) {
      attentionPrev7d += sigAttention;
    }
  }
  
  // velocity = (attention_7d - attention_prev_7d) / max(attention_prev_7d, 5)
  const denominator = Math.max(attentionPrev7d, 5);
  return (attention7d - attentionPrev7d) / denominator;
}

function calculateDecay(dateRange: { earliest: string; latest: string } | null): number {
  if (!dateRange) return 0.5; // Default moderate decay
  
  const latest = new Date(dateRange.latest);
  const now = new Date();
  const daysSinceLastSignal = (now.getTime() - latest.getTime()) / (1000 * 60 * 60 * 24);
  
  // Exponential decay: e^(-days/30)
  // After 30 days: 0.37, after 60 days: 0.14, after 90 days: 0.05
  return Math.exp(-daysSinceLastSignal / 30);
}

function checkMinimumEvidenceGate(input: ScoringInput, cand: any): { passesGate: boolean; gateReasons: string[] } {
  const reasons: string[] = [];
  
  // ≥ 8 signals
  if (input.signalCount < 8) {
    reasons.push(`INSUFFICIENT_SIGNALS: ${input.signalCount}/8`);
  }
  
  // ≥ 3 distinct source types
  if (input.distinctSources < 3) {
    reasons.push(`INSUFFICIENT_SOURCES: ${input.distinctSources}/3`);
  }
  
  // Signals spanning ≥ 2 distinct weeks
  if (input.signalDateRange) {
    const earliest = new Date(input.signalDateRange.earliest);
    const latest = new Date(input.signalDateRange.latest);
    const weekDiff = (latest.getTime() - earliest.getTime()) / (1000 * 60 * 60 * 24 * 7);
    if (weekDiff < 2) {
      reasons.push(`INSUFFICIENT_TIME_SPAN: ${weekDiff.toFixed(1)}/2 weeks`);
    }
  } else {
    reasons.push('NO_DATE_RANGE');
  }
  
  return {
    passesGate: reasons.length === 0,
    gateReasons: reasons,
  };
}
