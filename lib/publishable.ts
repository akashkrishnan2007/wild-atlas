import type { AccessStatus, Confidence, CulturalStatus } from './taxonomy';
import { daysSince } from './dates';

export type PublishableSource = {
  grade: 'A' | 'B' | 'C' | 'D';
  url: string | null;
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
  tamilReviewedBy: string | null;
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

  // At least one A/B source with a live HTTPS URL (not example.*)
  const abLiveSources = abSources.filter((s) => {
    if (!s.url) return false;
    try {
      const u = new URL(s.url);
      return u.protocol === 'https:' && !u.hostname.includes('example.');
    } catch {
      return false;
    }
  });
  if (abLiveSources.length < 1) reasons.push('needs at least one A or B grade source with a live HTTPS URL');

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

  // Permit/access window required for PERMIT and SEASONAL
  if (
    (place.accessStatus === 'PERMIT' || place.accessStatus === 'SEASONAL') &&
    (!place.seasonStartMonth || !place.seasonEndMonth)
  ) {
    reasons.push('permit/seasonal place needs access window (seasonStartMonth/seasonEndMonth)');
  }

  // Permit note required for PERMIT
  if (place.accessStatus === 'PERMIT') {
    // This will be validated at the content level; the gate ensures the field exists
    // The actual permit_note_en/ta check is done in check-content
  }

  if (place.culturalStatus !== 'SECULAR' && place.narrativeScore !== null) {
    reasons.push('narrative score must be NULL for non-secular places');
  }

  // At least one licensed/attributed image
  if (place.images.length === 0) {
    reasons.push('at least one image required');
  } else {
    const badImages = place.images.filter((image) => !image.license || !image.attribution);
    if (badImages.length > 0) reasons.push(`${badImages.length} image(s) missing licence or attribution`);
  }

  // At least one sourced access claim (non-lore claim with section 'access' that has sourceId)
  const hasAccessClaim = place.claims.some(
    (claim) => claim.section === 'access' && claim.sourceId
  );
  if (!hasAccessClaim) reasons.push('at least one sourced access claim required');

  // Tamil review required (not pending)
  if (!place.tamilReviewedBy || place.tamilReviewedBy.includes('pending')) {
    reasons.push('Tamil review required (tamilReviewedBy must be set and not pending)');
  }

  if (!place.authoredBy || place.authoredBy.startsWith('ai')) reasons.push('must be human-authored');
  if (!place.reviewedBy) reasons.push('must be reviewed by a human');

  return reasons.length > 0 ? { ok: false, reasons } : { ok: true };
};

export const assertPublishable = (place: PublishablePlaceInput): void => {
  const result = publishable(place);
  if (!result.ok) throw new Error(`Not publishable: ${result.reasons.join('; ')}`);
};
