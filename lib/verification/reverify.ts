import { sql } from 'drizzle-orm';
import { db } from '@/db/client';

export interface ReverifyResult {
  checked: number;
  warned: number;
  unpublished: number;
  details: Array<{
    slug: string;
    daysSinceVerified: number;
    action: 'ok' | 'warned' | 'unpublished';
  }>;
}

/**
 * Re-verification cron job.
 * - Warns at 150 days (logs warning, could send notification)
 * - Unpublishes at 180 days (removes from publishable_place by virtue of stale gate)
 * - Records verification_event for each place checked
 * 
 * Allowed outcomes per constraint: CONFIRMED, RETIRED, FLAGGED
 */
export async function reverifyPlaces(): Promise<ReverifyResult> {
  const selectStmt = sql`
    SELECT id, slug, last_verified_at::text AS last_verified_at
    FROM place
    WHERE last_verified_at IS NOT NULL
    ORDER BY last_verified_at ASC
  `;
  const places = await db.execute(selectStmt);

  const rows = places as unknown as Array<{
    id: string;
    slug: string;
    last_verified_at: string;
  }>;

  const now = new Date();
  let checked = 0;
  let warned = 0;
  let unpublished = 0;
  const details: ReverifyResult['details'] = [];

  for (const place of rows) {
    checked++;
    const lastVerified = new Date(place.last_verified_at);
    const daysSinceVerified = Math.floor((now.getTime() - lastVerified.getTime()) / (1000 * 60 * 60 * 24));

    let action: 'ok' | 'warned' | 'unpublished' = 'ok';

    if (daysSinceVerified >= 180) {
      // Stale - will be excluded from publishable_place by the 180-day gate
      // Record verification event - FLAGGED for stale
      const insertStmt = sql`
        INSERT INTO verification_event (place_id, outcome, note, verified_at, verified_by)
        VALUES (${place.id}::uuid, 'FLAGGED', ${JSON.stringify({ daysSinceVerified, reason: 'stale' })}, now(), 'system:reverify-cron')
      `;
      await db.execute(insertStmt);
      action = 'unpublished';
      unpublished++;
    } else if (daysSinceVerified >= 150) {
      // Warning threshold - FLAGGED for warning
      const insertStmt = sql`
        INSERT INTO verification_event (place_id, outcome, note, verified_at, verified_by)
        VALUES (${place.id}::uuid, 'FLAGGED', ${JSON.stringify({ daysSinceVerified, reason: 'stale_warning' })}, now(), 'system:reverify-cron')
      `;
      await db.execute(insertStmt);
      action = 'warned';
      warned++;
    } else {
      // OK - record periodic check - CONFIRMED
      const insertStmt = sql`
        INSERT INTO verification_event (place_id, outcome, note, verified_at, verified_by)
        VALUES (${place.id}::uuid, 'CONFIRMED', ${JSON.stringify({ daysSinceVerified, reason: 'reverified' })}, now(), 'system:reverify-cron')
      `;
      await db.execute(insertStmt);
    }

    details.push({ slug: place.slug, daysSinceVerified, action });
  }

  return { checked, warned, unpublished, details };
}