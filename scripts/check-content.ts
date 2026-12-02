import { daysSince } from '../lib/dates';
import { BANNED_UI_STRINGS } from '../lib/taxonomy';
import { places } from '../content/places';
import { findBannedInText } from './banned';

const production =
  process.env.NODE_ENV === 'production' || process.argv.includes('--production');

const englishWords = (text: string): number =>
  text.trim().split(/\s+/).filter(Boolean).length;

const textFields = (place: (typeof places)[number]): string[] => {
  const values: Array<string | null | undefined> = [
    place.name.en,
    place.name.ta,
    place.summary.en,
    place.summary.ta,
    place.story.en,
    place.story.ta,
    place.body.documented.en,
    place.body.documented.ta,
    place.body.lore?.en,
    place.body.lore?.ta,
    place.body.gettingThere?.en,
    place.body.gettingThere?.ta,
    place.body.practical?.en,
    place.body.practical?.ta,
    place.accessPointLabel.en,
    place.accessPointLabel.ta,
    place.permitNote?.en,
    place.permitNote?.ta,
    place.carryingCapacityNote?.en,
    place.carryingCapacityNote?.ta,
    place.lastMile.note?.en,
    place.lastMile.note?.ta,
  ];

  for (const source of place.sources) {
    values.push(source.title, source.notes);
  }
  for (const claim of place.claims) {
    values.push(claim.en, claim.ta);
  }
  for (const image of place.images) {
    values.push(image.attribution);
  }

  return values.filter((value): value is string => typeof value === 'string' && value.length > 0);
};

const main = (): void => {
  const seen = new Set<string>();
  const failures: Array<{ slug: string; reasons: string[] }> = [];

  for (const place of places) {
    const reasons: string[] = [];

    if (seen.has(place.slug)) reasons.push('duplicate slug');
    seen.add(place.slug);

    if (place.sources.length < 2) reasons.push('needs at least two sources');
    if (!place.sources.some((source) => source.grade === 'A' || source.grade === 'B')) {
      reasons.push('needs at least one A or B grade source');
    }

    for (const claim of place.claims) {
      if (!claim.isFolklore && !claim.sourceKey) {
        reasons.push(`claim "${claim.en.slice(0, 40)}" has no source`);
      }
      if (claim.isFolklore && claim.section !== 'lore') {
        reasons.push(`folklore claim "${claim.en.slice(0, 40)}" is not in the lore section`);
      }
    }

    if (!place.tamilReviewedBy) {
      reasons.push('tamilReviewedBy is required');
    } else if (production && place.tamilReviewedBy === 'human:pending-tamil-review') {
      reasons.push('Tamil review is still pending (human:pending-tamil-review)');
    }

    if (!place.lastMile) reasons.push('last-mile block is required');
    if (!place.accessPointLabel.en || !place.accessPointLabel.ta) {
      reasons.push('access point label is required in both languages');
    }

    if (place.accessStatus === 'RESTRICTED' && place.publishSiteCoordinates) {
      reasons.push('a RESTRICTED place must not publish site coordinates');
    }
    if (place.culturalStatus !== 'SECULAR' && place.narrativeScore != null) {
      reasons.push('narrativeScore must be null for a non-SECULAR place');
    }

    if (place.confidence !== 'SOURCED') {
      reasons.push('confidence must be SOURCED to enter public_place');
    }

    const age = daysSince(place.lastVerifiedAt);
    if (age > 180) {
      reasons.push(`verification is ${age} days old (limit 180)`);
    }

    if (englishWords(place.story.en) > 150) {
      reasons.push('story exceeds 150 English words');
    }

    for (const image of place.images) {
      if (!image.license || !image.attribution) {
        reasons.push('every image needs a licence and attribution');
      }
    }

    for (const value of textFields(place)) {
      const banned = findBannedInText(value);
      if (banned.length > 0) {
        reasons.push(`banned string(s): ${banned.join(', ')}`);
      }
    }

    if (reasons.length > 0) {
      failures.push({ slug: place.slug, reasons: [...new Set(reasons)] });
      console.error(`FAIL ${place.slug}`);
      for (const reason of [...new Set(reasons)]) console.error(`  - ${reason}`);
    } else {
      const pending =
        place.tamilReviewedBy === 'human:pending-tamil-review'
          ? ' (Tamil review pending; production check will fail)'
          : '';
      console.log(`✓ ${place.slug}${pending}`);
    }
  }

  if (failures.length > 0) {
    console.error(
      `\n${failures.length} of ${places.length} place(s) failed content checks` +
        `${production ? ' in production mode' : ''}.`,
    );
    console.error(`Banned strings: ${BANNED_UI_STRINGS.join(', ')}.`);
    process.exitCode = 1;
    return;
  }

  console.log(`\n${places.length} place(s) passed content checks${production ? ' (production)' : ''}.`);
};

main();
