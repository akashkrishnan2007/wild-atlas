import { eligibleTowns, towns } from '../content/towns';
import { daysSince } from '../lib/dates';

const reasonsFor = (town: (typeof towns)[number]): string[] => {
  const reasons: string[] = [];
  if (town.stayCount < 3) reasons.push(`stayCount ${town.stayCount} < 3`);
  if (!town.services.includes('FUEL')) reasons.push('no FUEL service');
  if (town.roadIn !== 'PAVED' && town.roadIn !== 'GHAT') {
    reasons.push(`roadIn ${town.roadIn} is not PAVED or GHAT`);
  }
  const age = daysSince(town.lastVerifiedAt);
  if (age > 180) reasons.push(`verified ${age} days ago (> 180)`);
  return reasons;
};

const main = (): void => {
  const eligible = new Set(eligibleTowns().map((town) => town.slug));
  let ineligible = 0;

  for (const town of towns) {
    const reasons = reasonsFor(town);
    if (reasons.length === 0) {
      console.log(`✓ ${town.slug} (${town.stayCount} stays, ${town.roadIn})`);
    } else {
      ineligible += 1;
      console.log(`✗ ${town.slug}: ${reasons.join('; ')}`);
    }
  }

  console.log(
    `\n${eligible.size} eligible base town(s), ${ineligible} ineligible, ` +
      `${towns.length} in the registry.`,
  );

  if (eligible.size === 0) process.exitCode = 1;
};

main();
