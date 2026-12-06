import { z } from 'zod';
import {
  ACCESS_STATUS, CONFIDENCE, CULTURAL_STATUS, FACETS, LAST_MILE_SURFACE,
  SAFETY_CLASS, SOURCE_GRADE,
} from '@/lib/taxonomy';

const localized = z.object({
  en: z.string().trim().min(1),
  ta: z.string().trim().min(1),
});

const geoPoint = z.object({
  lon: z.number().min(-180).max(180),
  lat: z.number().min(-90).max(90),
});

const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM');

export const placeSeedSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  name: localized,
  nameVariants: z.array(z.string().min(1)).default([]),
  summary: localized,
  story: localized,
  body: z.object({
    documented: localized,
    lore: localized.nullable().optional(),
    gettingThere: localized.nullable().optional(),
    practical: localized.nullable().optional(),
  }),
  facets: z.array(z.enum(FACETS)).min(1).max(3),
  accessStatus: z.enum(ACCESS_STATUS),
  seasonStartMonth: z.number().int().min(1).max(12).nullable().optional(),
  seasonEndMonth: z.number().int().min(1).max(12).nullable().optional(),
  accessOpens: hhmm.nullable().optional(),
  accessCloses: hhmm.nullable().optional(),
  closedDays: z.string().nullable().optional(),
  permitRequired: z.boolean().default(false),
  permitNote: localized.nullable().optional(),
  nightDrivingBanned: z.boolean().default(false),
  safetyClass: z.enum(SAFETY_CLASS),
  culturalStatus: z.enum(CULTURAL_STATUS),
  carryingCapacityNote: localized.nullable().optional(),
  /** Internal site coordinate. Never mapped into a public DTO. */
  location: geoPoint,
  /** Public access point. This is the only coordinate the API may return. */
  accessPoint: geoPoint,
  accessPointLabel: localized,
  lastMile: z.object({
    surface: z.enum(LAST_MILE_SURFACE),
    km: z.number().min(0),
    minutes: z.number().int().min(0),
    note: localized.nullable().optional(),
  }),
  sources: z.array(z.object({
    key: z.string().min(1),
    grade: z.enum(SOURCE_GRADE),
    kind: z.string().min(1),
    title: z.string().min(1),
    url: z.string().url().nullable().optional(),
    retrievedAt: dateOnly,
    notes: z.string().nullable().optional(),
  })).min(2),
  claims: z.array(z.object({
    section: z.enum(['documented', 'lore', 'practical', 'access']),
    en: z.string().min(1),
    ta: z.string().min(1),
    sourceKey: z.string().nullable().optional(),
    isFolklore: z.boolean().default(false),
  })).min(1),
  images: z.array(z.object({
    url: z.string().url(),
    width: z.number().int().positive().nullable().optional(),
    height: z.number().int().positive().nullable().optional(),
    license: z.string().min(1),
    attribution: z.string().min(1),
    sourceUrl: z.string().url().nullable().optional(),
  })).default([]),
  confidence: z.enum(CONFIDENCE),
  narrativeScore: z.number().min(0).max(1).nullable().optional(),
  obscurityScore: z.number().min(0).max(1).nullable().optional(),
  risingScore: z.number().min(0).max(1).nullable().optional(),
  publishSiteCoordinates: z.boolean().default(true),
  /** `ai:` is allowed so unreviewed drafts can be stored honestly; the
   *  publishable gate still rejects them until a human takes authorship. */
  authoredBy: z.string().regex(/^(human|ai):/),
  reviewedBy: z.string().regex(/^human:/).nullable(),
  tamilReviewedBy: z.string().regex(/^human:/).nullable(),
  lastVerifiedAt: dateOnly,
});

export type PlaceSeed = z.infer<typeof placeSeedSchema>;
export type PlaceSourceSeed = PlaceSeed['sources'][number];
export type PlaceClaimSeed = PlaceSeed['claims'][number];
export type PlaceImageSeed = PlaceSeed['images'][number];

const englishWordCount = (text: string): number =>
  text.trim().split(/\s+/).filter(Boolean).length;

/**
 * Parses and validates one dossier at build time. Every rule here mirrors a
 * rule in `publishable_place`; the difference is that this throws with a
 * human-readable reason before the seed ever touches the database.
 */
export const definePlace = (input: unknown): PlaceSeed => {
  const place = placeSeedSchema.parse(input);

  if (place.accessStatus === 'RESTRICTED' && place.publishSiteCoordinates) {
    throw new Error(`${place.slug}: a RESTRICTED place must not publish site coordinates`);
  }

  if (place.culturalStatus !== 'SECULAR' && place.narrativeScore != null) {
    throw new Error(`${place.slug}: narrativeScore must be null for non-SECULAR places`);
  }

  if (
    place.accessStatus === 'SEASONAL' &&
    (place.seasonStartMonth == null || place.seasonEndMonth == null)
  ) {
    throw new Error(`${place.slug}: a SEASONAL place needs both season months`);
  }

  const sourceKeys = new Set(place.sources.map((source) => source.key));
  if (sourceKeys.size !== place.sources.length) {
    throw new Error(`${place.slug}: duplicate source keys`);
  }

  const abSources = place.sources.filter((source) => source.grade === 'A' || source.grade === 'B');
  if (abSources.length < 1) {
    throw new Error(`${place.slug}: at least one A or B grade source is required`);
  }

  for (const claim of place.claims) {
    if (claim.isFolklore && claim.section !== 'lore') {
      throw new Error(`${place.slug}: folklore claims must use the lore section`);
    }
    if (!claim.isFolklore && !claim.sourceKey) {
      throw new Error(`${place.slug}: non-lore claim "${claim.en.slice(0, 40)}" has no source`);
    }
    if (claim.sourceKey && !sourceKeys.has(claim.sourceKey)) {
      throw new Error(`${place.slug}: claim source "${claim.sourceKey}" does not resolve`);
    }
  }

  if (englishWordCount(place.story.en) > 150) {
    throw new Error(`${place.slug}: story exceeds 150 English words`);
  }

  if (place.lastMile.surface === 'JEEP' && place.lastMile.km < 0.1) {
    throw new Error(`${place.slug}: jeep last mile must have a positive distance`);
  }

  return place;
};

export const definePlaces = (inputs: unknown[]): PlaceSeed[] => {
  const places = inputs.map(definePlace);
  const slugs = new Set<string>();
  for (const place of places) {
    if (slugs.has(place.slug)) throw new Error(`duplicate slug: ${place.slug}`);
    slugs.add(place.slug);
  }
  return places;
};
