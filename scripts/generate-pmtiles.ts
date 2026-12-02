#!/usr/bin/env npx tsx
/**
 * Generate PMTiles for local development.
 * Run: npx tsx scripts/generate-pmtiles.ts
 * Requires: npx @protomaps/basemaps extract --bbox="75.8,10.2,77.8,11.8" --output=public/tiles/coimbatore.pmtiles
 */

import { execSync } from 'child_process';
import { existsSync, mkdirSync } from 'fs';
import { join } from 'path';

const OUTPUT_DIR = join(process.cwd(), 'public', 'tiles');
const OUTPUT_FILE = join(OUTPUT_DIR, 'coimbatore.pmtiles');
const BBOX = '75.8,10.2,77.8,11.8'; // Coimbatore district + 60km

function main() {
  console.log('🗺️  Generating PMTiles for Coimbatore region...');
  console.log(`   Bounding box: ${BBOX}`);
  console.log(`   Output: ${OUTPUT_FILE}`);

  if (!existsSync(OUTPUT_DIR)) {
    mkdirSync(OUTPUT_DIR, { recursive: true });
    console.log(`   Created directory: ${OUTPUT_DIR}`);
  }

  try {
    execSync(
      `npx @protomaps/basemaps extract --bbox="${BBOX}" --output="${OUTPUT_FILE}" --flavor=light`,
      { stdio: 'inherit' }
    );
    console.log('\n✅ PMTiles generated successfully!');
    console.log(`   File: ${OUTPUT_FILE}`);
    console.log('\n📝 Next steps:');
    console.log('   1. Start the dev server: npm run dev');
    console.log('   2. The map will load from http://localhost:3000/tiles/coimbatore.pmtiles');
  } catch (error) {
    console.error('\n❌ Failed to generate PMTiles:');
    console.error(error);
    process.exit(1);
  }
}

main();