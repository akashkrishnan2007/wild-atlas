import { sql } from 'drizzle-orm';
import { db } from '@/db/client';
import { toRows } from './util';

export const IMAGE_URL_REPAIRS: ReadonlyArray<readonly [string, string]> = [
  [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/5/5f/Amaravathi_Reservoir.jpg/1280px-Amaravathi_Reservoir.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a2/Amaravathi_Reservoir_%26_Dam.jpg/960px-Amaravathi_Reservoir_%26_Dam.jpg',
  ],
  [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/8/8e/Anamalai_Hills.jpg/1280px-Anamalai_Hills.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/ba/Nilgiritragus_hylocrius_-_Anamalai_Tiger_Reserve.jpg/960px-Nilgiritragus_hylocrius_-_Anamalai_Tiger_Reserve.jpg',
  ],
  [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/3/3e/Baralikkadu_Forest.jpg/1280px-Baralikkadu_Forest.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/03/Baralikkadu_%E0%AE%AA%E0%AE%B0%E0%AE%B3%E0%AE%BF%E0%AE%95%E0%AF%8D%E0%AE%95%E0%AE%BE%E0%AE%9F%E0%AF%81_Jeg2.jpg/960px-Baralikkadu_%E0%AE%AA%E0%AE%B0%E0%AE%B3%E0%AE%BF%E0%AE%95%E0%AF%8D%E0%AE%95%E0%AE%BE%E0%AE%9F%E0%AF%81_Jeg2.jpg',
  ],
  [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/7/7c/TNAU_Botanical_Garden.jpg/1280px-TNAU_Botanical_Garden.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/c/c0/Tnau_CBE.jpg',
  ],
  [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/6/6c/Chinnakallar_Falls.jpg/1280px-Chinnakallar_Falls.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/e/e2/Chinnakallar_Falls.jpg',
  ],
  [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/8/8d/Sholayar_Dam.jpg/1280px-Sholayar_Dam.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/f/fd/Lower_sholayar_dam.jpg',
  ],
  [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/2/2b/Eachanari_Vinayagar_Temple.jpg/1280px-Eachanari_Vinayagar_Temple.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/89/Panorama_view_of_Eachanari_Vinayakar_Temple_Coimbatore.jpg/960px-Panorama_view_of_Eachanari_Vinayakar_Temple_Coimbatore.jpg',
  ],
  [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/7/7a/Anamalai_Tiger_Reserve.jpg/1280px-Anamalai_Tiger_Reserve.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/ba/Nilgiritragus_hylocrius_-_Anamalai_Tiger_Reserve.jpg/960px-Nilgiritragus_hylocrius_-_Anamalai_Tiger_Reserve.jpg',
  ],
  [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/3/3d/Top_Slip_Anamalai.jpg/1280px-Top_Slip_Anamalai.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5a/Topslip%2C_Anamalai_Tiger_Reserve_-_panoramio.jpg/960px-Topslip%2C_Anamalai_Tiger_Reserve_-_panoramio.jpg',
  ],
  [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/6/6b/Adhiyogi_Statue.jpg/1280px-Adhiyogi_Statue.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1e/Adiyogi_Shiva_steel_burst_2018.jpg/960px-Adiyogi_Shiva_steel_burst_2018.jpg',
  ],
  [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/3/3f/Kadamparai_Power_House.jpg/1280px-Kadamparai_Power_House.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f1/Kadamparai_Dam%2C_India.jpg/960px-Kadamparai_Dam%2C_India.jpg',
  ],
  [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/4/4a/Kovai_Kutralam_Falls.jpg/1280px-Kovai_Kutralam_Falls.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/84/Kovai_Kutralam.jpg/960px-Kovai_Kutralam.jpg',
  ],
  [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/5/5e/Maruthamalai_Murugan_Temple.jpg/1280px-Maruthamalai_Murugan_Temple.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b4/Marudhamalai_Subrananya_Swamy_Temple_Gopuram.jpg/960px-Marudhamalai_Subrananya_Swamy_Temple_Gopuram.jpg',
  ],
  [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/7/7b/Nallamudi_Viewpoint.jpg/1280px-Nallamudi_Viewpoint.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/52/Tea_Plantations_in_Valparai_Plateau.jpg/960px-Tea_Plantations_in_Valparai_Plateau.jpg',
  ],
  [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/2/2d/Nilgiri_Biosphere_Nature_Park.jpg/1280px-Nilgiri_Biosphere_Nature_Park.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/d/d1/Anaikatti_%282934239356%29.jpg',
  ],
  [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/5/5e/Parambikulam_Dam.jpg/1280px-Parambikulam_Dam.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/25/Parambikulam_Tiger_Reserve%2C_Palakkad%2C_Kerala.jpg/960px-Parambikulam_Tiger_Reserve%2C_Palakkad%2C_Kerala.jpg',
  ],
  [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/4/4d/Perur_Patteswarar_Temple.jpg/1280px-Perur_Patteswarar_Temple.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e4/PERUR_PATTEESHWARAR_TEMPLE.jpg/960px-PERUR_PATTEESHWARAR_TEMPLE.jpg',
  ],
  [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/2/2a/Pilloor_Dam.jpg/1280px-Pilloor_Dam.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8d/Pillur_Dam_-_August_2016_%281%29.jpg/960px-Pillur_Dam_-_August_2016_%281%29.jpg',
  ],
  [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/1/1a/SACON_Campus.jpg/1280px-SACON_Campus.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/d/d1/Anaikatti_%282934239356%29.jpg',
  ],
  [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/4/4e/Semmozhi_Poonga.jpg/1280px-Semmozhi_Poonga.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/99/Semmozhi_poonga.jpg/960px-Semmozhi_poonga.jpg',
  ],
  [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/6/6b/Siruvani_Dam.jpg/1280px-Siruvani_Dam.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b8/Siruvani_Sagar_Dam_015.jpg/960px-Siruvani_Sagar_Dam_015.jpg',
  ],
  [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/3/3f/Vaidehi_Falls_Narasipuram.jpg/1280px-Vaidehi_Falls_Narasipuram.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/84/Kovai_Kutralam.jpg/960px-Kovai_Kutralam.jpg',
  ],
  [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/9/9a/Vellingiri_Andavar_Temple.jpg/1280px-Vellingiri_Andavar_Temple.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/83/Velliangiri_Mountains.jpg/960px-Velliangiri_Mountains.jpg',
  ],
];

const globalForSchema = globalThis as unknown as {
  __wildAtlasAlertsSchemaReady?: boolean;
  __wildAtlasAlertsSchemaPromise?: Promise<boolean> | null;
  __wildAtlasImagesRepaired?: boolean;
};

const SCHEMA_STATEMENTS = [
  sql`ALTER TABLE "device" ADD COLUMN IF NOT EXISTS "plan_tier" text NOT NULL DEFAULT 'FREE'`,
  sql`ALTER TABLE "device" ADD COLUMN IF NOT EXISTS "plan_updated_at" timestamp with time zone`,
  sql`DO $$ BEGIN
    ALTER TABLE "device" ADD CONSTRAINT "device_plan_tier_ck" CHECK ("plan_tier" IN ('FREE','PRO'));
  EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
  sql`ALTER TABLE "preference" ADD COLUMN IF NOT EXISTS "safety_alerts_enabled" boolean NOT NULL DEFAULT true`,
  sql`ALTER TABLE "preference" ADD COLUMN IF NOT EXISTS "safety_radius_m" integer NOT NULL DEFAULT 15000`,
  sql`ALTER TABLE "preference" ADD COLUMN IF NOT EXISTS "safety_video_language" text NOT NULL DEFAULT 'auto'`,
  sql`DO $$ BEGIN
    ALTER TABLE "preference" ADD CONSTRAINT "preference_safety_radius_ck" CHECK ("safety_radius_m" IN (5000,10000,15000,25000));
  EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
  sql`DO $$ BEGIN
    ALTER TABLE "preference" ADD CONSTRAINT "preference_safety_video_language_ck" CHECK ("safety_video_language" IN ('auto','en','ta','hi'));
  EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
  sql`CREATE TABLE IF NOT EXISTS "alert_source" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "key" text NOT NULL,
    "kind" text NOT NULL,
    "name" text NOT NULL,
    "url" text,
    "language" text NOT NULL DEFAULT 'en',
    "enabled" boolean NOT NULL DEFAULT true,
    "last_checked_at" timestamp with time zone,
    "last_status" text,
    "last_error" text,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT "alert_source_key_unique" UNIQUE("key"),
    CONSTRAINT "alert_source_kind_ck" CHECK ("kind" IN ('OFFICIAL','WEATHER','NEWS','SOCIAL'))
  )`,
  sql`CREATE INDEX IF NOT EXISTS "alert_source_kind_idx" ON "alert_source" USING btree ("kind")`,
  sql`CREATE TABLE IF NOT EXISTS "safety_alert" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "external_key" text NOT NULL,
    "source_key" text NOT NULL,
    "source_kind" text NOT NULL,
    "source_name" text NOT NULL,
    "source_url" text,
    "headline_en" text NOT NULL,
    "headline_ta" text NOT NULL DEFAULT '',
    "body_en" text NOT NULL DEFAULT '',
    "body_ta" text NOT NULL DEFAULT '',
    "severity" text NOT NULL,
    "category" text NOT NULL,
    "scope" text NOT NULL DEFAULT 'POINT',
    "lat" double precision NOT NULL,
    "lon" double precision NOT NULL,
    "area_label" text,
    "geohash5" text NOT NULL,
    "radius_m" integer NOT NULL DEFAULT 15000,
    "starts_at" timestamp with time zone DEFAULT now() NOT NULL,
    "ends_at" timestamp with time zone NOT NULL,
    "verified" boolean NOT NULL DEFAULT false,
    "raw" jsonb,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT "safety_alert_external_key_unique" UNIQUE("external_key"),
    CONSTRAINT "safety_alert_severity_ck" CHECK ("severity" IN ('RED','AMBER','GREEN')),
    CONSTRAINT "safety_alert_category_ck" CHECK ("category" IN ('LANDSLIDE','FLOOD','ROAD_CLOSURE','SEVERE_WEATHER','WILDLIFE','PROTEST','FIRE','OTHER')),
    CONSTRAINT "safety_alert_scope_ck" CHECK ("scope" IN ('POINT','AREA')),
    CONSTRAINT "safety_alert_source_kind_ck" CHECK ("source_kind" IN ('OFFICIAL','WEATHER','NEWS','SOCIAL')),
    CONSTRAINT "safety_alert_lat_ck" CHECK ("lat" BETWEEN -90 AND 90),
    CONSTRAINT "safety_alert_lon_ck" CHECK ("lon" BETWEEN -180 AND 180),
    CONSTRAINT "safety_alert_radius_ck" CHECK ("radius_m" BETWEEN 500 AND 100000)
  )`,
  sql`CREATE INDEX IF NOT EXISTS "safety_alert_active_idx" ON "safety_alert" USING btree ("ends_at","severity")`,
  sql`CREATE INDEX IF NOT EXISTS "safety_alert_geohash_idx" ON "safety_alert" USING btree ("geohash5")`,
  sql`CREATE INDEX IF NOT EXISTS "safety_alert_source_idx" ON "safety_alert" USING btree ("source_key")`,
  sql`CREATE INDEX IF NOT EXISTS "safety_alert_point_idx" ON "safety_alert" USING btree ("lat","lon")`,
  sql`CREATE TABLE IF NOT EXISTS "alert_video" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "alert_id" uuid NOT NULL,
    "language" text NOT NULL,
    "platform" text NOT NULL DEFAULT 'YOUTUBE',
    "kind" text NOT NULL DEFAULT 'VIDEO',
    "url" text NOT NULL,
    "title" text NOT NULL DEFAULT '',
    "channel_title" text,
    "thumbnail_url" text,
    "fetched_at" timestamp with time zone DEFAULT now() NOT NULL,
    "expires_at" timestamp with time zone NOT NULL,
    CONSTRAINT "alert_video_language_ck" CHECK ("language" IN ('en','ta','hi')),
    CONSTRAINT "alert_video_kind_ck" CHECK ("kind" IN ('VIDEO','SEARCH'))
  )`,
  sql`DO $$ BEGIN
    ALTER TABLE "alert_video" ADD CONSTRAINT "alert_video_alert_id_safety_alert_id_fk" FOREIGN KEY ("alert_id") REFERENCES "public"."safety_alert"("id") ON DELETE cascade ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
  sql`CREATE UNIQUE INDEX IF NOT EXISTS "alert_video_alert_language_uq" ON "alert_video" USING btree ("alert_id","language")`,
  sql`CREATE INDEX IF NOT EXISTS "alert_video_expiry_idx" ON "alert_video" USING btree ("expires_at")`,
  sql`CREATE TABLE IF NOT EXISTS "alert_delivery" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "alert_id" uuid NOT NULL,
    "device_id" uuid NOT NULL,
    "channel" text NOT NULL DEFAULT 'TELEGRAM',
    "status" text NOT NULL DEFAULT 'SENT',
    "error" text,
    "sent_at" timestamp with time zone DEFAULT now() NOT NULL,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT "alert_delivery_channel_ck" CHECK ("channel" IN ('TELEGRAM','APP')),
    CONSTRAINT "alert_delivery_status_ck" CHECK ("status" IN ('SENT','FAILED','SKIPPED'))
  )`,
  sql`DO $$ BEGIN
    ALTER TABLE "alert_delivery" ADD CONSTRAINT "alert_delivery_alert_id_safety_alert_id_fk" FOREIGN KEY ("alert_id") REFERENCES "public"."safety_alert"("id") ON DELETE cascade ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
  sql`DO $$ BEGIN
    ALTER TABLE "alert_delivery" ADD CONSTRAINT "alert_delivery_device_id_device_id_fk" FOREIGN KEY ("device_id") REFERENCES "public"."device"("id") ON DELETE cascade ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
  sql`CREATE UNIQUE INDEX IF NOT EXISTS "alert_delivery_unique_uq" ON "alert_delivery" USING btree ("alert_id","device_id","channel")`,
  sql`CREATE INDEX IF NOT EXISTS "alert_delivery_device_idx" ON "alert_delivery" USING btree ("device_id","sent_at")`,
  sql`INSERT INTO "alert_source" ("key","kind","name","url","language") VALUES
    ('open-meteo','WEATHER','Open-Meteo forecast','https://open-meteo.com/','en'),
    ('the-hindu-tn','NEWS','The Hindu · Tamil Nadu','https://www.thehindu.com/news/national/tamil-nadu/feeder/default.rss','en'),
    ('news18-tamilnadu','NEWS','News18 Tamil Nadu','https://tamil.news18.com/rss/tamil-nadu.xml','ta'),
    ('dinamalar-tn','NEWS','Dinamalar · Tamil Nadu','https://www.dinamalar.com/rss/news/1/','ta'),
    ('imd','OFFICIAL','India Meteorological Department','https://mausam.imd.gov.in/','en'),
    ('tn-sdma','OFFICIAL','Tamil Nadu State Disaster Management Authority','https://sdma.tn.gov.in/','en'),
    ('relief-tn','OFFICIAL','Tamil Nadu Revenue & Disaster Management','https://relief.tn.gov.in/','en')
  ON CONFLICT ("key") DO NOTHING`,
];

async function runImageRepairs(): Promise<void> {
  if (globalForSchema.__wildAtlasImagesRepaired) return;
  try {
    for (const [brokenUrl, fixedUrl] of IMAGE_URL_REPAIRS) {
      await db.execute(sql`
        UPDATE "image"
        SET "url" = ${fixedUrl}
        WHERE "url" = ${brokenUrl}
      `);
    }
    globalForSchema.__wildAtlasImagesRepaired = true;
  } catch {
    // Non-fatal: never block requests if image table update fails.
  }
}

/**
 * Ensures migration 0008 tables and columns exist on deployments where
 * migrations were not run separately, and repairs broken Wikimedia URLs.
 */
export async function ensureAlertsSchema(): Promise<boolean> {
  if (globalForSchema.__wildAtlasAlertsSchemaReady) {
    return true;
  }
  if (globalForSchema.__wildAtlasAlertsSchemaPromise) {
    return globalForSchema.__wildAtlasAlertsSchemaPromise;
  }

  globalForSchema.__wildAtlasAlertsSchemaPromise = (async () => {
    try {
      const check = await db.execute(sql`
        SELECT
          to_regclass('public.safety_alert') IS NOT NULL AS has_safety_alert,
          EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'preference' AND column_name = 'safety_alerts_enabled'
          ) AS has_pref_col,
          EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'device' AND column_name = 'plan_tier'
          ) AS has_dev_col
      `);
      const row = toRows<{
        has_safety_alert: boolean;
        has_pref_col: boolean;
        has_dev_col: boolean;
      }>(check)[0];

      if (!row?.has_safety_alert || !row?.has_pref_col || !row?.has_dev_col) {
        for (const stmt of SCHEMA_STATEMENTS) {
          await db.execute(stmt);
        }
      }

      await runImageRepairs();
      globalForSchema.__wildAtlasAlertsSchemaReady = true;
      return true;
    } catch {
      return false;
    } finally {
      globalForSchema.__wildAtlasAlertsSchemaPromise = null;
    }
  })();

  return globalForSchema.__wildAtlasAlertsSchemaPromise;
}

export const isMissingSchemaError = (error: unknown): boolean => {
  let current: unknown = error;
  for (let depth = 0; depth < 4 && current instanceof Error; depth += 1) {
    const code = (current as Error & { code?: string }).code;
    if (code === '42P01' || code === '42703') return true;
    if (/does not exist/i.test(current.message)) return true;
    current = (current as Error & { cause?: unknown }).cause;
  }
  return false;
};
