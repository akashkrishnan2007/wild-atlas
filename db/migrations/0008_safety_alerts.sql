-- Safety alerts, multilingual alert videos, delivery ledger, and plan entitlement.
-- RED alerts are never gated by plan_tier; the column exists for the paid breadth
-- (AMBER/GREEN, video, wider monitoring radius).

ALTER TABLE "device" ADD COLUMN "plan_tier" text NOT NULL DEFAULT 'FREE';--> statement-breakpoint
ALTER TABLE "device" ADD COLUMN "plan_updated_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "device" ADD CONSTRAINT "device_plan_tier_ck" CHECK ("plan_tier" IN ('FREE','PRO'));--> statement-breakpoint

ALTER TABLE "preference" ADD COLUMN "safety_alerts_enabled" boolean NOT NULL DEFAULT true;--> statement-breakpoint
ALTER TABLE "preference" ADD COLUMN "safety_radius_m" integer NOT NULL DEFAULT 15000;--> statement-breakpoint
ALTER TABLE "preference" ADD COLUMN "safety_video_language" text NOT NULL DEFAULT 'auto';--> statement-breakpoint
ALTER TABLE "preference" ADD CONSTRAINT "preference_safety_radius_ck" CHECK ("safety_radius_m" IN (5000,10000,15000,25000));--> statement-breakpoint
ALTER TABLE "preference" ADD CONSTRAINT "preference_safety_video_language_ck" CHECK ("safety_video_language" IN ('auto','en','ta','hi'));--> statement-breakpoint

CREATE TABLE "alert_source" (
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
);--> statement-breakpoint
CREATE INDEX "alert_source_kind_idx" ON "alert_source" USING btree ("kind");--> statement-breakpoint

CREATE TABLE "safety_alert" (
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
);--> statement-breakpoint
CREATE INDEX "safety_alert_active_idx" ON "safety_alert" USING btree ("ends_at","severity");--> statement-breakpoint
CREATE INDEX "safety_alert_geohash_idx" ON "safety_alert" USING btree ("geohash5");--> statement-breakpoint
CREATE INDEX "safety_alert_source_idx" ON "safety_alert" USING btree ("source_key");--> statement-breakpoint
CREATE INDEX "safety_alert_point_idx" ON "safety_alert" USING btree ("lat","lon");--> statement-breakpoint

CREATE TABLE "alert_video" (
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
);--> statement-breakpoint
ALTER TABLE "alert_video" ADD CONSTRAINT "alert_video_alert_id_safety_alert_id_fk" FOREIGN KEY ("alert_id") REFERENCES "public"."safety_alert"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "alert_video_alert_language_uq" ON "alert_video" USING btree ("alert_id","language");--> statement-breakpoint
CREATE INDEX "alert_video_expiry_idx" ON "alert_video" USING btree ("expires_at");--> statement-breakpoint

CREATE TABLE "alert_delivery" (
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
);--> statement-breakpoint
ALTER TABLE "alert_delivery" ADD CONSTRAINT "alert_delivery_alert_id_safety_alert_id_fk" FOREIGN KEY ("alert_id") REFERENCES "public"."safety_alert"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "alert_delivery" ADD CONSTRAINT "alert_delivery_device_id_device_id_fk" FOREIGN KEY ("device_id") REFERENCES "public"."device"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "alert_delivery_unique_uq" ON "alert_delivery" USING btree ("alert_id","device_id","channel");--> statement-breakpoint
CREATE INDEX "alert_delivery_device_idx" ON "alert_delivery" USING btree ("device_id","sent_at");--> statement-breakpoint

INSERT INTO "alert_source" ("key","kind","name","url","language") VALUES
  ('open-meteo','WEATHER','Open-Meteo forecast','https://open-meteo.com/','en'),
  ('the-hindu-tn','NEWS','The Hindu · Tamil Nadu','https://www.thehindu.com/news/national/tamil-nadu/feeder/default.rss','en'),
  ('news18-tamilnadu','NEWS','News18 Tamil Nadu','https://tamil.news18.com/rss/tamil-nadu.xml','ta'),
  ('dinamalar-tn','NEWS','Dinamalar · Tamil Nadu','https://www.dinamalar.com/rss/news/1/','ta'),
  ('imd','OFFICIAL','India Meteorological Department','https://mausam.imd.gov.in/','en'),
  ('tn-sdma','OFFICIAL','Tamil Nadu State Disaster Management Authority','https://sdma.tn.gov.in/','en'),
  ('relief-tn','OFFICIAL','Tamil Nadu Revenue & Disaster Management','https://relief.tn.gov.in/','en')
ON CONFLICT ("key") DO NOTHING;
