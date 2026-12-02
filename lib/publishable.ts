import type { AccessStatus, Confidence, CulturalStatus } from './taxonomy';
import { daysSince } from './dates';

export type PublishableSource = {
  grade: 'A' | 'B' | 'C' | 'D';
};

export type PublishableClaim = {
  section: 'documented' | 'lore' | 'practical' | 'access';
  sourceId: string | null;
};

export type PublishableImage = {
  license: string | null;
  attribution: string | null;
};

export type PublishablePlaceInput = {
  nameEn: string | null;
  nameTa: string | null;
  summaryEn: string | null;
  summaryTa: string | null;
  bodyEn: { documented?: string | null } | null;
  bodyTa: { documented?: string | null } | null;
  accessPoint: unknown;
  accessStatus: AccessStatus | null;
  confidence: Confidence | null;
  seasonStartMonth: number | null;
  seasonEndMonth: number | null;
  culturalStatus: CulturalStatus;
  narrativeScore: number | string | null;
  lastVerifiedAt: string | null;
  publishSiteCoordinates: boolean;
  authoredBy: string | null;
  reviewedBy: string | null;
  sources: PublishableSource[];
  claims: PublishableClaim[];
  images: PublishableImage[];
};

export type PublishCheck = { ok: true } | { ok: false; reasons: string[] };

/**
 * TypeScript mirror of the `publishable_place` view. Keep this function and
 * the SQL in db/migrations in lockstep; the parity test is the contract.
 */
export const publishable = (place: PublishablePlaceInput): PublishCheck => {
  const reasons: string[] = [];

  const abSources = place.sources.filter((source) => source.grade === 'A' || source.grade === 'B');
  if (abSources.length < 1) reasons.push('needs at least one A or B grade source');
  if (place.sources.length < 2) reasons.push('needs at least two sources');
  if (place.confidence !== 'SOURCED') reasons.push('confidence must be SOURCED');

  const undocumented = place.claims.filter(
    (claim) => claim.section !== 'lore' && !claim.sourceId,
  );
  if (undocumented.length > 0) reasons.push(`${undocumented.length} claim(s) missing a source`);

  if (!place.nameEn || !place.nameTa) reasons.push('bilingual name required');
  if (!place.summaryEn || !place.summaryTa) reasons.push('bilingual summary required');
  if (!place.bodyEn?.documented || !place.bodyTa?.documented) {
    reasons.push('documented section required in both languages');
  }

  if (!place.accessPoint) reasons.push('access point required');
  if (!place.accessStatus) reasons.push('access status required');
  if (!place.lastVerifiedAt) reasons.push('verification date required');

  if (place.lastVerifiedAt) {
    const age = daysSince(place.lastVerifiedAt);
    if (age > 180) reasons.push(`stale: verified ${age} days ago`);
  }

  if (place.accessStatus === 'RESTRICTED' && place.publishSiteCoordinates) {
    reasons.push('restricted place must not publish site coordinates');
  }

  if (
    place.accessStatus === 'SEASONAL' &&
    (!place.seasonStartMonth || !place.seasonEndMonth)
  ) {
    reasons.push('seasonal place needs a season window');
  }

  if (place.culturalStatus !== 'SECULAR' && place.narrativeScore !== null) {
    reasons.push('narrative score must be NULL for non-secular places');
  }

  const badImages = place.images.filter((image) => !image.license || !image.attribution);
  if (badImages.length > 0) reasons.push(`${badImages.length} image(s) missing licence or attribution`);

  if (!place.authoredBy || place.authoredBy.startsWith('ai')) reasons.push('must be human-authored');
  if (!place.reviewedBy) reasons.push('must be reviewed by a human');

  return reasons.length > 0 ? { ok: false, reasons } : { ok: true };
};

export const assertPublishable = (place: PublishablePlaceInput): void => {
  const result = publishable(place);
  if (!result.ok) throw new Error(`Not publishable: ${result.reasons.join('; ')}`);
};
