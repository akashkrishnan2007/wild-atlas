#!/usr/bin/env npx tsx
/**
 * Seed Scout pipeline with test signals
 * Run: npx tsx scripts/seed-scout.ts
 */

import { db } from '@/db/client';
import { config } from 'dotenv';
config();
import { signal, candidate } from '@/db/schema/signals';
import { sql } from 'drizzle-orm';

const TEST_SIGNALS = [
  // YouTube-style signals
  {
    source: 'YOUTUBE' as const,
    sourceId: 'test_youtube_1',
    url: 'https://www.youtube.com/watch?v=test1',
    title: 'Siruvani Falls - Hidden Gem in Coimbatore',
    rawText: `Siruvani Falls is a beautiful waterfall located near Coimbatore, Tamil Nadu. The water is crystal clear and the surroundings are lush green. Perfect for a day trip from Coimbatore city. The falls are located in the Siruvani hills, about 35 km from Coimbatore. Access is via a forest road that requires a permit from the forest department.`,
    language: 'en',
    publishedAt: new Date('2024-01-15'),
    engagement: { views: 15000, likes: 850, comments: 120 },
    geoHint: {
      lat: 10.95,
      lon: 76.70,
      precision: 'APPROX' as const,
      nameVariants: ['Siruvani Falls', 'Siruvani'],
      nearestSettlement: 'Coimbatore',
      district: 'Coimbatore',
    },
  },
  {
    source: 'YOUTUBE' as const,
    sourceId: 'test_youtube_2',
    url: 'https://www.youtube.com/watch?v=test2',
    title: 'Valparai Tea Estates and Chinnakallar Falls',
    rawText: `Exploring Valparai tea estates and the amazing Chinnakallar Falls - one of the wettest places in India! The drive from Pollachi to Valparai is stunning with 40 hairpin bends. Chinnakallar is about 15 km from Valparai town.`,
    language: 'en',
    publishedAt: new Date('2024-02-20'),
    engagement: { views: 28000, likes: 1200, comments: 200 },
    geoHint: {
      lat: 10.30,
      lon: 77.00,
      precision: 'APPROX' as const,
      nameVariants: ['Chinnakallar', 'Chinnakallar Falls'],
      nearestSettlement: 'Valparai',
      district: 'Coimbatore',
    },
  },
  {
    source: 'YOUTUBE' as const,
    sourceId: 'test_youtube_3',
    url: 'https://www.youtube.com/watch?v=test3',
    title: 'Monkey Falls Aliyar - Family Picnic Spot',
    rawText: `Monkey Falls near Aliyar Dam is a great family picnic spot. Easy access from Pollachi, just 30 minutes drive. The falls are small but beautiful, with a nice pool for bathing.`,
    language: 'en',
    publishedAt: new Date('2024-03-10'),
    engagement: { views: 8500, likes: 420, comments: 65 },
    geoHint: {
      lat: 10.50,
      lon: 76.95,
      precision: 'APPROX' as const,
      nameVariants: ['Monkey Falls', 'Monkey Falls Aliyar'],
      nearestSettlement: 'Pollachi',
      district: 'Coimbatore',
    },
  },
  // Reddit-style signals
  {
    source: 'REDDIT' as const,
    sourceId: 'test_reddit_1',
    url: 'https://reddit.com/r/tamilnadu/comments/test1',
    title: 'Hidden waterfall near Coimbatore - Kovai Kutralam',
    rawText: `Found this amazing waterfall called Kovai Kutralam near Siruvani. It's not on Google Maps properly. The trek is moderate, about 2 km from the road. Water flows year-round. Coordinates approximately 10.9, 76.85.`,
    language: 'en',
    publishedAt: new Date('2024-01-25'),
    engagement: { views: 0, likes: 245, comments: 38 },
    geoHint: {
      lat: 10.90,
      lon: 76.85,
      precision: 'APPROX' as const,
      nameVariants: ['Kovai Kutralam', 'Kovai Kutralam Falls'],
      nearestSettlement: 'Coimbatore',
      district: 'Coimbatore',
    },
  },
  {
    source: 'REDDIT' as const,
    sourceId: 'test_reddit_2',
    url: 'https://reddit.com/r/indiatravel/comments/test2',
    title: 'Thirumoorthy Falls - Underrated spot near Udumalpet',
    rawText: `Thirumoorthy Falls is one of those places that's beautiful but not crowded. Located near the Thirumoorthy Dam. The temple nearby is ancient. Good road access, about 20 km from Udumalpet.`,
    language: 'en',
    publishedAt: new Date('2024-02-15'),
    engagement: { views: 0, likes: 180, comments: 25 },
    geoHint: {
      lat: 10.45,
      lon: 77.10,
      precision: 'APPROX' as const,
      nameVariants: ['Thirumoorthy Falls', 'Thirumoorthy'],
      nearestSettlement: 'Udumalpet',
      district: 'Tiruppur',
    },
  },
  // News RSS signals
  {
    source: 'NEWS_RSS' as const,
    sourceId: 'test_news_1',
    url: 'https://www.thehindu.com/news/national/tamil-nadu/new-trekking-route-anaimalai/article67000000.ece',
    title: 'New trekking route opened in Anaimalai Hills',
    rawText: `The Forest Department has opened a new trekking route in the Anaimalai Hills connecting Top Slip to Valparai. The 15 km trail passes through shola forests and offers views of the Grass Hills. Permits required from Pollachi Forest Office.`,
    language: 'en',
    publishedAt: new Date('2024-03-01'),
    engagement: {},
    geoHint: {
      lat: 10.42,
      lon: 76.88,
      precision: 'APPROX' as const,
      nameVariants: ['Top Slip Trek', 'Anaimalai Trek', 'Topslip to Valparai'],
      nearestSettlement: 'Topslip',
      district: 'Coimbatore',
    },
  },
  {
    source: 'NEWS_RSS' as const,
    sourceId: 'test_news_2',
    url: 'https://timesofindia.indiatimes.com/city/chennai/waterfall-discovered-near-coimbatore/articleshow/12345678.cms',
    title: 'New waterfall discovered near Coimbatore',
    rawText: `Local trekkers have discovered a previously undocumented waterfall in the Boluvampatti range, about 25 km from Coimbatore. The waterfall, tentatively named "Boluvampatti Falls", is seasonal and best visited post-monsoon. Forest department yet to assess access.`,
    language: 'en',
    publishedAt: new Date('2024-03-15'),
    engagement: {},
    geoHint: {
      lat: 11.10,
      lon: 76.80,
      precision: 'APPROX' as const,
      nameVariants: ['Boluvampatti Falls', 'Boluvampatti Waterfall'],
      nearestSettlement: 'Coimbatore',
      district: 'Coimbatore',
    },
  },
  // OSM Notes
  {
    source: 'OSM_NOTES' as const,
    sourceId: 'test_osm_1',
    url: 'https://www.openstreetmap.org/note/1234567',
    title: 'OSM Note: Potential waterfall near Sholayar',
    rawText: `Local knowledge suggests a small waterfall near Upper Sholayar Dam. Not marked on maps. Access via estate road.`,
    language: 'en',
    publishedAt: new Date('2024-02-28'),
    engagement: {},
    geoHint: {
      lat: 10.30,
      lon: 76.80,
      precision: 'APPROX' as const,
      nameVariants: ['Sholayar Waterfall', 'Upper Sholayar Falls'],
      nearestSettlement: 'Valparai',
      district: 'Coimbatore',
    },
  },
  // Tamil blog signal (mixed language)
  {
    source: 'TAMIL_BLOG' as const,
    sourceId: 'test_tamil_1',
    url: 'https://tamiltravelblog.com/siruvani-falls',
    title: 'சிறுவாணி அருவி - கோவை மāvட்டத்தின் ஒரு அழகிய அருவி',
    rawText: `சிறுவாணி அருவி கோவை மாவட்டத்தில் உள்ள ஒரு அழகிய அருவி. இங்கே நீர்தூற் நல்ல ஓட்டு கிடைக்கும். கோவையின் தொடர் பயணத்தினருக்கு ஒரு சிறந்த இடம். பெருமீன் பாக்கில் இருந்து 35 கிலோமீடர் தூரத்தில் உள்ளது.`,
    language: 'ta',
    publishedAt: new Date('2024-01-20'),
    engagement: { views: 3200, likes: 150, comments: 12 },
    geoHint: {
      lat: 10.95,
      lon: 76.70,
      precision: 'APPROX' as const,
      nameVariants: ['சிறுவாணி அருவி', 'Siruvani Falls'],
      nearestSettlement: 'Coimbatore',
      district: 'Coimbatore',
    },
  },
];

async function seedScout() {
  console.log('🌱 Seeding Scout pipeline with test signals...\n');
  
  // Clear existing test signals (optional)
  // await db.delete(signal).where(sql`${signal.sourceId} LIKE 'test_%'`);
  
  let inserted = 0;
  let skipped = 0;
  
  for (const sig of TEST_SIGNALS) {
    try {
      // Check if already exists
      const existing = await db
        .select({ id: signal.id })
        .from(signal)
        .where(sql`${signal.source} = ${sig.source} AND ${signal.sourceId} = ${sig.sourceId}`)
        .limit(1);
      
      if (existing.length > 0) {
        console.log(`⏭️  Skipping ${sig.source}:${sig.sourceId} (already exists)`);
        skipped++;
        continue;
      }
      
      await db.insert(signal).values({
        ...sig,
        status: 'RAW',
        qualityFlags: [],
      });
      
      console.log(`✅ Inserted ${sig.source}:${sig.sourceId} - ${sig.title}`);
      inserted++;
    } catch (error) {
      console.error(`❌ Failed to insert ${sig.source}:${sig.sourceId}:`, error);
    }
  }
  
  console.log(`\n📊 Summary: ${inserted} inserted, ${skipped} skipped`);
  
  // Run extraction
  console.log('\n🔍 Running extraction...');
  const { extractSignals } = await import('@/lib/scout/extract');
  const extractResult = await extractSignals(50);
  console.log(`Extraction: ${extractResult.processed} processed, ${extractResult.updated} updated`);
  
  // Run clustering
  console.log('\n🔗 Running clustering...');
  const { clusterSignals } = await import('@/lib/scout/cluster');
  const clusterResult = await clusterSignals();
  console.log(`Clustering: ${clusterResult.clustersCreated} clusters, ${clusterResult.signalsClustered} signals, ${clusterResult.duplicatesFound} duplicates`);
  
  // Run novelty
  console.log('\n🆕 Running novelty check...');
  const { checkNovelty } = await import('@/lib/scout/novelty');
  const noveltyResult = await checkNovelty(20);
  console.log(`Novelty: ${noveltyResult.processed} processed, ${noveltyResult.updated} updated`);
  
  // Run scoring
  console.log('\n📊 Running scoring...');
  const { scoreCandidates } = await import('@/lib/scout/score');
  const scoreResult = await scoreCandidates(20);
  console.log(`Scoring: ${scoreResult.processed} processed, ${scoreResult.updated} updated`);
  
  // Show triage queue
  console.log('\n📋 Triage Queue:');
  const { getTriageQueue } = await import('@/lib/scout/triage');
  const { candidates, total } = await getTriageQueue({ limit: 10 });
  
  for (const cand of candidates) {
    console.log(`  ${cand.id.slice(0,8)} | ${cand.nameVariants[0]?.text || 'Unknown'} | ${cand.novelty} | Score: ${cand.emergenceScore?.toFixed(3) || 'N/A'} | ${cand.signalCount} signals | ${cand.status}`);
  }
  
  console.log(`\nTotal candidates in queue: ${total}`);
  console.log('\n✅ Scout seeding complete!');
}

seedScout().catch(console.error);