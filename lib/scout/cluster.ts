// @ts-nocheck
/**
 * Entity Clustering - Group signals into candidate places
 * Entity resolution for deduplication and multi-source aggregation
 */

import { db } from '@/db/client';
import { signal, candidate, candidateSignal, candidateSource } from '@/db/schema/signals';
import { sql, and, eq, isNull, inArray, desc } from 'drizzle-orm';

interface ClusterResult {
  clustersCreated: number;
  signalsClustered: number;
  duplicatesFound: number;
}

const CLUSTER_DISTANCE_KM = 2.0; // Max distance to consider same place
const MIN_SIGNALS_FOR_CANDIDATE = 3;
const MIN_SOURCES_FOR_CANDIDATE = 2;
const MIN_WEEKS_SPAN = 2;

/**
 * Cluster extracted signals into candidates
 */
export async function clusterSignals(): Promise<ClusterResult> {
  // Get unclustered extracted signals
  const signals = await db
    .select()
    .from(signal)
    .where(and(
      eq(signal.status, 'EXTRACTED'),
      isNull(signal.candidateId)
    ))
    .orderBy(desc(signal.capturedAt));
  
  let clustersCreated = 0;
  let signalsClustered = 0;
  let duplicatesFound = 0;
  
  // Build spatial index for existing candidates
  const existingCandidates = await db
    .select({
      id: candidate.id,
      centroid: candidate.centroid,
      nameVariants: candidate.nameVariants,
    })
    .from(candidate)
    .where(sql`${candidate.centroid} IS NOT NULL`);
  
  for (const sig of signals) {
    if (!sig.geoHint?.lat || !sig.geoHint?.lon) {
      await db
        .update(signal)
        .set({ status: 'QUARANTINED', qualityFlags: sql`array_append(${signal.qualityFlags}, 'NO_COORDINATES')` })
        .where(eq(signal.id, sig.id));
      continue;
    }
    
    // Find nearby candidates
    const nearby = await findNearbyCandidates(sig.geoHint.lat, sig.geoHint.lon, existingCandidates);
    
    // Find best match by name similarity
    let bestMatch: typeof existingCandidates[0] | null = null;
    let bestScore = 0;
    
    for (const cand of nearby) {
      const score = calculateNameSimilarity(sig, cand);
      if (score > bestScore && score > 0.6) {
        bestScore = score;
        bestMatch = cand;
      }
    }
    
    if (bestMatch) {
      // Link to existing candidate
      await linkSignalToCandidate(sig.id, bestMatch.id, bestScore);
      signalsClustered++;
      duplicatesFound++;
      
      // Update candidate aggregation
      await updateCandidateAggregation(bestMatch.id);
    } else {
      // Create new candidate
      const newCandidateId = await createCandidateFromSignal(sig);
      if (newCandidateId) {
        clustersCreated++;
        signalsClustered++;
        existingCandidates.push({ id: newCandidateId, centroid: sig.geoHint, nameVariants: [] });
      }
    }
  }
  
  return { clustersCreated, signalsClustered, duplicatesFound };
}

async function findNearbyCandidates(
  lat: number,
  lon: number,
  candidates: Array<{ id: string; centroid: any; nameVariants: any }>
): Promise<Array<{ id: string; centroid: any; nameVariants: any; distance: number }>> {
  const nearby: Array<{ id: string; centroid: any; nameVariants: any; distance: number }> = [];
  
  for (const cand of candidates) {
    if (!cand.centroid) continue;
    
    // Parse centroid from PostGIS geography
    const coords = parseCentroid(cand.centroid);
    if (!coords) continue;
    
    const distance = haversineDistance(lat, lon, coords.lat, coords.lon);
    if (distance <= CLUSTER_DISTANCE_KM) {
      nearby.push({ ...cand, distance });
    }
  }
  
  return nearby.sort((a, b) => a.distance - b.distance);
}

function parseCentroid(centroid: any): { lat: number; lon: number } | null {
  if (!centroid) return null;
  // Handle PostGIS geography point format
  if (typeof centroid === 'string') {
    // EWKT format: "SRID=4326;POINT(lon lat)"
    const match = centroid.match(/POINT\s*\(\s*([\d.-]+)\s+([\d.-]+)\s*\)/);
    if (match) {
      return { lon: parseFloat(match[1]), lat: parseFloat(match[2]) };
    }
    // GeoJSON format
    try {
      const parsed = JSON.parse(centroid);
      if (parsed.type === 'Point' && Array.isArray(parsed.coordinates)) {
        return { lon: parsed.coordinates[0], lat: parsed.coordinates[1] };
      }
    } catch {}
  }
  return null;
}

function haversineDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Earth radius in km
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function toRad(deg: number): number {
  return deg * Math.PI / 180;
}

function calculateNameSimilarity(sig: any, cand: any): number {
  const sigNames = sig.geoHint?.nameVariants || [];
  const candNames = cand.nameVariants?.map((v: any) => v.text) || [];
  
  if (sigNames.length === 0 || candNames.length === 0) return 0;
  
  let maxScore = 0;
  for (const sigName of sigNames) {
    for (const candName of candNames) {
      const score = stringSimilarity(sigName.toLowerCase(), candName.toLowerCase());
      maxScore = Math.max(maxScore, score);
    }
  }
  
  return maxScore;
}

function stringSimilarity(a: string, b: string): number {
  if (a === b) return 1;
  if (a.length === 0 || b.length === 0) return 0;
  
  const len1 = a.length;
  const len2 = b.length;
  const matchDistance = Math.floor(Math.max(len1, len2) / 2) - 1;
  
  const aMatches = new Array(len1).fill(false);
  const bMatches = new Array(len2).fill(false);
  
  let matches = 0;
  let transpositions = 0;
  
  for (let i = 0; i < len1; i++) {
    const start = Math.max(0, i - matchDistance);
    const end = Math.min(i + matchDistance + 1, len2);
    
    for (let j = start; j < end; j++) {
      if (!bMatches[j] && a[i] === b[j]) {
        aMatches[i] = true;
        bMatches[j] = true;
        matches++;
        break;
      }
    }
  }
  
  if (matches === 0) return 0;
  
  let k = 0;
  for (let i = 0; i < len1; i++) {
    if (aMatches[i]) {
      while (!bMatches[k]) k++;
      if (a[i] !== b[k]) transpositions++;
      k++;
    }
  }
  
  const jaro = (matches / len1 + matches / len2 + (matches - transpositions / 2) / matches) / 3;
  
  let prefix = 0;
  for (let i = 0; i < Math.min(len1, len2, 4); i++) {
    if (a[i] === b[i]) prefix++;
    else break;
  }
  
  return jaro + 0.1 * prefix * (1 - jaro);
}

async function linkSignalToCandidate(signalId: string, candidateId: string, weight: number): Promise<void> {
  await db.insert(candidateSignal).values({
    candidateId,
    signalId,
    weight: weight.toFixed(2),
  }).onConflictDoNothing();
  
  await db
    .update(signal)
    .set({ candidateId, status: 'CLUSTERED' })
    .where(eq(signal.id, signalId));
}

async function createCandidateFromSignal(sig: any): Promise<string | null> {
  try {
    // Prepare name variants from signal
    const nameVariants = (sig.geoHint?.nameVariants || []).map((name: string) => ({
      text: name,
      script: /[\u0B80-\u0BFF]/.test(name) ? 'tamil' : 'latin',
      source: sig.source,
      confidence: 'MEDIUM' as const,
    }));
    
    // Add signal's own title if it looks like a name
    if (sig.title && sig.title.length > 2 && sig.title.length < 100) {
      const script = /[\u0B80-\u0BFF]/.test(sig.title) ? 'tamil' : 'latin';
      nameVariants.push({
        text: sig.title,
        script,
        source: sig.source,
        confidence: 'LOW',
      });
    }
    
    // Deduplicate
    const uniqueVariants = nameVariants.filter(
      (v, i, arr) => arr.findIndex(v2 => v2.text.toLowerCase() === v.text.toLowerCase()) === i
    );
    
    const result = await db.insert(candidate).values({
      nameVariants: uniqueVariants,
      centroid: sig.geoHint.lat && sig.geoHint.lon 
        ? sql`ST_SetSRID(ST_MakePoint(${sig.geoHint.lon}, ${sig.geoHint.lat}), 4326)::geography`
        : null,
      centroidPrecision: sig.geoHint.precision || 'UNKNOWN',
      centroidSource: sig.source,
      nearestSettlement: sig.geoHint.nearestSettlement,
      district: sig.geoHint.district,
      signalCount: 1,
      distinctSources: 1,
      signalDateRange: {
        earliest: sig.publishedAt?.toISOString() || sig.capturedAt.toISOString(),
        latest: sig.publishedAt?.toISOString() || sig.capturedAt.toISOString(),
      },
      sampleUrls: [sig.url],
      proposedFacets: sig.proposedFacets || [],
      status: 'NEW',
    }).returning({ id: candidate.id });
    
    if (result.length > 0) {
      const candidateId = result[0].id;
      await linkSignalToCandidate(sig.id, candidateId, 1.0);
      return candidateId;
    }
    
    return null;
  } catch (error) {
    console.error('Failed to create candidate:', error);
    return null;
  }
}

async function updateCandidateAggregation(candidateId: string): Promise<void> {
  // Get all signals for this candidate
  const signals = await db
    .select({
      source: signal.source,
      capturedAt: signal.capturedAt,
      publishedAt: signal.publishedAt,
      url: signal.url,
      geoHint: signal.geoHint,
    })
    .from(signal)
    .innerJoin(candidateSignal, eq(candidateSignal.signalId, signal.id))
    .where(eq(candidateSignal.candidateId, candidateId));
  
  if (signals.length === 0) return;
  
  const sources = new Set(signals.map(s => s.source));
  const dates = signals
    .map(s => s.publishedAt || s.capturedAt)
    .filter(d => d)
    .sort((a, b) => a.getTime() - b.getTime());
  
  // Calculate weighted centroid
  let totalWeight = 0;
  let weightedLat = 0;
  let weightedLon = 0;
  
  for (const sig of signals) {
    if (sig.geoHint?.lat && sig.geoHint?.lon) {
      const weight = sig.geoHint.precision === 'EXACT' ? 3 : sig.geoHint.precision === 'APPROX' ? 2 : 1;
      weightedLat += sig.geoHint.lat * weight;
      weightedLon += sig.geoHint.lon * weight;
      totalWeight += weight;
    }
  }
  
  const newCentroid = totalWeight > 0
    ? { lat: weightedLat / totalWeight, lon: weightedLon / totalWeight }
    : null;
  
  await db
    .update(candidate)
    .set({
      signalCount: signals.length,
      distinctSources: sources.size,
      signalDateRange: dates.length > 0 ? {
        earliest: dates[0].toISOString(),
        latest: dates[dates.length - 1].toISOString(),
      } : null,
      sampleUrls: signals.slice(0, 10).map(s => s.url),
      centroid: newCentroid
        ? sql`ST_SetSRID(ST_MakePoint(${newCentroid.lon}, ${newCentroid.lat}), 4326)::geography`
        : null,
    })
    .where(eq(candidate.id, candidateId));
}