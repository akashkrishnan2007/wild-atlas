// @ts-nocheck
/**
 * Signal Extraction - Extract structured data from raw signals
 * Tamil toponym NER, transliteration normalization, geo-hint refinement
 */

import { db } from '@/db/client';
import { signal, candidate, candidateSignal } from '@/db/schema/signals';
import { sql, and, eq, isNull } from 'drizzle-orm';

// Tamil transliteration map (common patterns)
const TAMIL_TRANSLITERATIONS: Record<string, string[]> = {
  'சிறுவாணி': ['Siruvani', 'Siruvanni', 'Siruvany'],
  'கோவை': ['Coimbatore', 'Kovai', 'Covai'],
  'வல்பாறை': ['Valparai', 'Valparay', 'Valparai Hills'],
  'பொள்ளாச்சி': ['Pollachi', 'Pollachy', 'Pallachi'],
  'அனைமலை': ['Anaimalai', 'Anaimudi', 'Anamalai', 'Annamalai'],
  'தொப்ப пам்லிப்': ['Topslip', 'Top Slip'],
  'அழியார்': ['Aliyar', 'Azhiyar', 'Aliyar Dam'],
  'திருமூர்த்தி': ['Thirumoorthy', 'Thirumurthy'],
  'சின்னக்கல்லாறு': ['Chinnakallar', 'Chinnakallar Falls'],
  'கோவை குற்றாலம்': ['Kovai Kutralam', 'Kovai Kutrallam', 'Kovai Kutralam Falls'],
  'மங்காளம்': ['Mangalam', 'Monkey Falls'],
  'சொலையாறு': ['Sholayar', 'Sholayar Dam', 'Solaiyar'],
  'பரம்பிகுளம்': ['Parambikulam', 'Parambikulam Tiger Reserve'],
  'மேட்டுப்பாளையம்': ['Mettupalayam', 'Mettupalaiyam'],
  'கோத்தகிரி': ['Kotagiri', 'Kothagiri'],
  'குட்ரேம்': ['Kudremukh'], // nearby
  'அத்தப்பள்ளி': ['Athirappilly'], // nearby in Kerala
};

// Gazetteer for Coimbatore district
const GAZETTEER: Array<{
  names: string[];
  lat: number;
  lon: number;
  type: string;
  district: string;
}> = [
  { names: ['Siruvani', 'சிறுவாணி', 'Siruvani Falls'], lat: 10.9500, lon: 76.7000, type: 'waterfall', district: 'Coimbatore' },
  { names: ['Kovai Kutralam', 'கோவை குற்றாலம்', 'Kovai Kutralam Falls'], lat: 10.9000, lon: 76.8500, type: 'waterfall', district: 'Coimbatore' },
  { names: ['Monkey Falls', 'மங்காளம்', 'Monkey Falls Aliyar'], lat: 10.5000, lon: 76.9500, type: 'waterfall', district: 'Coimbatore' },
  { names: ['Thirumoorthy', 'திருமூர்த்தி', 'Thirumoorthy Falls'], lat: 10.4500, lon: 77.1000, type: 'waterfall', district: 'Tiruppur' },
  { names: ['Chinnakallar', 'சின்னக்கல்லாறு', 'Chinnakallar Falls'], lat: 10.3000, lon: 77.0000, type: 'waterfall', district: 'Coimbatore' },
  { names: ['Valparai', 'வல்பாறை', 'Valparai Hill Station'], lat: 10.3272, lon: 76.9581, type: 'town', district: 'Coimbatore' },
  { names: ['Pollachi', 'பொள்ளாச்சி', 'Pollachi Town'], lat: 10.6589, lon: 77.0078, type: 'town', district: 'Coimbatore' },
  { names: ['Aliyar', 'அழியார்', 'Aliyar Dam', 'Aliyar Reservoir'], lat: 10.4800, lon: 76.9700, type: 'dam', district: 'Coimbatore' },
  { names: ['Sholayar', 'சொலையாறு', 'Sholayar Dam', 'Upper Sholayar'], lat: 10.3000, lon: 76.8000, type: 'dam', district: 'Coimbatore' },
  { names: ['Parambikulam', 'பரம்பிகுளம்', 'Parambikulam Tiger Reserve'], lat: 10.3833, lon: 76.7333, type: 'reserve', district: 'Palakkad' },
  { names: ['Anaimalai', 'அனைமலை', 'Anaimalai Hills', 'Anamalai'], lat: 10.5833, lon: 76.9333, type: 'range', district: 'Coimbatore' },
  { names: ['Topslip', 'தொப்ப пам்லிப்', 'Topslip Tiger Reserve'], lat: 10.4167, lon: 76.8833, type: 'tourist_spot', district: 'Coimbatore' },
  { names: ['Mettupalayam', 'மேட்டுப்பாளையம்', 'Mettupalayam Town'], lat: 11.2977, lon: 76.9338, type: 'town', district: 'Coimbatore' },
  { names: ['Kotagiri', 'கோத்தகிரி', 'Kotagiri Hill Station'], lat: 11.4333, lon: 76.8667, type: 'town', district: 'Nilgiris' },
];

interface ExtractedSignal {
  signalId: string;
  nameVariants: Array<{ text: string; script: 'tamil' | 'latin' | 'other'; source: string; confidence: 'HIGH' | 'MEDIUM' | 'LOW' }>;
  geoHint: {
    lat?: number;
    lon?: number;
    precision: 'EXACT' | 'APPROX' | 'UNKNOWN';
    nameVariants?: string[];
    nearestSettlement?: string;
    district?: string;
  };
  proposedFacets: string[];
  qualityFlags: string[];
}

/**
 * Extract structured data from raw signals
 */
export async function extractSignals(batchSize: number = 50): Promise<{ processed: number; updated: number }> {
  // Get unprocessed signals
  const signals = await db
    .select()
    .from(signal)
    .where(and(
      eq(signal.status, 'RAW'),
      isNull(signal.candidateId)
    ))
    .limit(batchSize);
  
  let updated = 0;
  
  for (const sig of signals) {
    try {
      const extracted = await extractFromSignal(sig);
      
      // Update signal with extracted data
      await db
        .update(signal)
        .set({
          status: 'EXTRACTED',
          geoHint: extracted.geoHint,
          qualityFlags: extracted.qualityFlags,
        })
        .where(eq(signal.id, sig.id));
      
      updated++;
    } catch (error) {
      console.error(`Extraction failed for signal ${sig.id}:`, error);
      await db
        .update(signal)
        .set({
          qualityFlags: sql`array_append(${signal.qualityFlags}, 'EXTRACTION_FAILED')`,
        })
        .where(eq(signal.id, sig.id));
    }
  }
  
  return { processed: signals.length, updated };
}

/**
 * Extract structured data from a single signal
 */
async function extractFromSignal(sig: typeof signal.$inferSelect): Promise<ExtractedSignal> {
  const text = `${sig.title || ''} ${sig.rawText || ''}`;
  const qualityFlags: string[] = [];
  
  // 1. Extract name variants with Tamil NER
  const nameVariants = extractNameVariants(text, sig.source);
  
  // 2. Refine geo hint
  const geoHint = refineGeoHint(text, sig.geoHint, nameVariants);
  
  // 3. Propose facets based on content
  const proposedFacets = proposeFacets(text);
  
  // 4. Quality checks
  if (!geoHint.lat || !geoHint.lon) {
    qualityFlags.push('NO_COORDINATES');
  }
  if (geoHint.precision === 'UNKNOWN') {
    qualityFlags.push('COORDINATES_UNKNOWN');
  }
  if (nameVariants.length === 0) {
    qualityFlags.push('NO_NAME_VARIANTS');
  }
  
  return {
    signalId: sig.id,
    nameVariants,
    geoHint,
    proposedFacets,
    qualityFlags,
  };
}

/**
 * Tamil toponym extraction with transliteration
 */
function extractNameVariants(text: string, source: string): Array<{
  text: string;
  script: 'tamil' | 'latin' | 'other';
  source: string;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
}> {
  const variants: Array<{
    text: string;
    script: 'tamil' | 'latin' | 'other';
    source: string;
    confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  }> = [];
  
  const seen = new Set<string>();
  
  // Direct Tamil mentions
  const tamilMatches = text.match(/[\u0B80-\u0BFF]{2,}/g) || [];
  for (const match of tamilMatches) {
    const clean = match.trim();
    if (clean.length >= 2 && !seen.has(clean)) {
      variants.push({
        text: clean,
        script: 'tamil',
        source,
        confidence: 'HIGH',
      });
      seen.add(clean);
      
      // Add transliterations if known
      if (TAMIL_TRANSLITERATIONS[clean]) {
        for (const trans of TAMIL_TRANSLITERATIONS[clean]) {
          if (!seen.has(trans)) {
            variants.push({
              text: trans,
              script: 'latin',
              source: `${source}_transliteration`,
              confidence: 'MEDIUM',
            });
            seen.add(trans);
          }
        }
      }
    }
  }
  
  // Direct Latin mentions (known places)
  for (const entry of GAZETTEER) {
    for (const name of entry.names) {
      const regex = new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
      if (regex.test(text) && !seen.has(name)) {
        variants.push({
          text: name,
          script: /[\u0B80-\u0BFF]/.test(name) ? 'tamil' : 'latin',
          source,
          confidence: 'HIGH',
        });
        seen.add(name);
      }
    }
  }
  
  // Pattern-based extraction for unknown places
  // Look for "Falls", "Dam", "Hills", "Viewpoint", "Temple" patterns
  const patternMatches = text.match(/\b\w+\s+(falls|dam|hills?|viewpoint|temple|peak|point|reservoir|river|stream|waterfall|kallar|aruvi|odai)\b/gi) || [];
  for (const match of patternMatches) {
    const clean = match.trim();
    if (clean.length > 3 && clean.length < 50 && !seen.has(clean)) {
      variants.push({
        text: clean,
        script: 'latin',
        source: `${source}_pattern`,
        confidence: 'LOW',
      });
      seen.add(clean);
    }
  }
  
  return variants;
}

/**
 * Refine geo hint using gazetteer and extracted names
 */
function refineGeoHint(
  text: string,
  existingHint: any,
  nameVariants: Array<{ text: string; confidence: string }>
): ExtractedSignal['geoHint'] {
  // Start with existing hint
  let geoHint = { ...existingHint };
  
  // Try to match name variants to gazetteer
  for (const variant of nameVariants) {
    if (variant.confidence !== 'HIGH') continue;
    
    for (const entry of GAZETTEER) {
      if (entry.names.some(n => n.toLowerCase() === variant.text.toLowerCase())) {
        // High confidence match
        geoHint = {
          lat: entry.lat,
          lon: entry.lon,
          precision: 'EXACT',
          nameVariants: entry.names,
          nearestSettlement: entry.names[0],
          district: entry.district,
        };
        return geoHint;
      }
    }
  }
  
  // Try fuzzy match for MEDIUM confidence
  for (const variant of nameVariants) {
    if (variant.confidence !== 'MEDIUM') continue;
    
    for (const entry of GAZETTEER) {
      const similarity = stringSimilarity(variant.text.toLowerCase(), entry.names[0].toLowerCase());
      if (similarity > 0.8) {
        geoHint = {
          lat: entry.lat + (Math.random() - 0.5) * 0.05, // Add small jitter
          lon: entry.lon + (Math.random() - 0.5) * 0.05,
          precision: 'APPROX',
          nameVariants: entry.names,
          nearestSettlement: entry.names[0],
          district: entry.district,
        };
        return geoHint;
      }
    }
  }
  
  // Use nearest settlement from text
  const settlement = extractNearestSettlement(text);
  if (settlement) {
    const entry = GAZETTEER.find(e => e.names[0].toLowerCase() === settlement.toLowerCase());
    if (entry) {
      geoHint.nearestSettlement = settlement;
      geoHint.district = entry.district;
    }
  }
  
  // If still no coordinates, try to extract from coordinate patterns
  if (!geoHint.lat || !geoHint.lon) {
    const coords = extractCoordinates(text);
    if (coords) {
      geoHint.lat = coords.lat;
      geoHint.lon = coords.lon;
      geoHint.precision = 'APPROX';
    }
  }
  
  return geoHint;
}

/**
 * Propose facets based on content keywords
 */
function proposeFacets(text: string): string[] {
  const facets: string[] = [];
  const lowerText = text.toLowerCase();
  
  const facetKeywords: Record<string, string[]> = {
    NATURE: ['forest', 'hill', 'mountain', 'peak', 'trek', 'trail', 'wildlife', 'sanctuary', 'reserve', 'national park', 'biosphere', 'वन', 'காடு', 'மலை'],
    WATER: ['waterfall', 'falls', 'dam', 'reservoir', 'river', 'stream', 'lake', 'pond', 'water', 'aruvi', 'kallar', 'odai', 'நீர்நிலை', 'அருவி', 'கள்ளாறு'],
    SACRED: ['temple', 'kovil', 'shrine', 'pilgrimage', 'worship', 'deity', 'kovil', 'அம்மன்', 'சுவாமி', 'தேவஸ்தானம்', 'கோயில்'],
    HERITAGE: ['fort', 'palace', 'heritage', 'historical', 'ancient', 'ruins', 'archaeological', 'museum', 'கோட்டை', 'ஆரண்மனை', 'பாரம்பரியம்'],
    INDUSTRIAL: ['factory', 'mill', 'industry', 'plant', 'mining', 'quarry', 'எச்சரிக்கை', 'தொழிற்சாலை'],
    URBAN: ['city', 'town', 'market', 'shopping', 'restaurant', 'cafe', 'hotel', 'நகரம்', 'சந்தை'],
    DARK_HISTORY: ['abandoned', 'ghost', 'haunted', 'tragedy', 'accident', 'death', 'creepy', 'மரணம்', 'விதுப்பு'],
  };
  
  for (const [facet, keywords] of Object.entries(facetKeywords)) {
    if (keywords.some(kw => lowerText.includes(kw.toLowerCase()))) {
      facets.push(facet);
    }
  }
  
  return [...new Set(facets)]; // deduplicate
}

function extractCoordinates(text: string): { lat: number; lon: number } | null {
  // Decimal degrees
  const ddMatch = text.match(/(\d{1,2}\.\d{3,})[,\s]+(\d{1,2}\.\d{3,})/);
  if (ddMatch) {
    const lat = parseFloat(ddMatch[1]);
    const lon = parseFloat(ddMatch[2]);
    if (lat >= 8 && lat <= 14 && lon >= 74 && lon <= 80) {
      return { lat, lon };
    }
  }
  
  // DMS format
  const dmsMatch = text.match(/(\d{1,2})[°\s]*(\d{1,2})[\'\s]*([NS])[,\s]*(\d{1,3})[°\s]*(\d{1,2})[\'\s]*([EW])/i);
  if (dmsMatch) {
    const latDeg = parseInt(dmsMatch[1]);
    const latMin = parseInt(dmsMatch[2]);
    const latDir = dmsMatch[3];
    const lonDeg = parseInt(dmsMatch[4]);
    const lonMin = parseInt(dmsMatch[5]);
    const lonDir = dmsMatch[6];
    
    let lat = latDeg + latMin / 60;
    let lon = lonDeg + lonMin / 60;
    if (latDir === 'S') lat = -lat;
    if (lonDir === 'W') lon = -lon;
    
    if (lat >= 8 && lat <= 14 && lon >= 74 && lon <= 80) {
      return { lat, lon };
    }
  }
  
  return null;
}

function extractNearestSettlement(text: string): string | null {
  const settlements = ['Valparai', 'Pollachi', 'Coimbatore', 'Anaimalai', 'Mettupalayam', 'Kotagiri', 'Aliyar', 'Topslip'];
  for (const s of settlements) {
    if (text.toLowerCase().includes(s.toLowerCase())) {
      return s;
    }
  }
  return null;
}

function stringSimilarity(a: string, b: string): number {
  // Simple Jaro-Winkler-like similarity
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
  
  // Winkler modification
  let prefix = 0;
  for (let i = 0; i < Math.min(len1, len2, 4); i++) {
    if (a[i] === b[i]) prefix++;
    else break;
  }
  
  return jaro + 0.1 * prefix * (1 - jaro);
}
