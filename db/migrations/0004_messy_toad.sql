CREATE TABLE "geocode_cache" (
	"cache_key" text PRIMARY KEY NOT NULL,
	"label" text NOT NULL,
	"lat" numeric(9, 6) NOT NULL,
	"lon" numeric(9, 6) NOT NULL,
	"display_name" text,
	"provider" text DEFAULT 'nominatim' NOT NULL,
	"confidence" numeric(4, 3) DEFAULT '0.500' NOT NULL,
	"raw" jsonb,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "integration_credential" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"provider" varchar(24) NOT NULL,
	"account_id" text DEFAULT '' NOT NULL,
	"account_name" text,
	"access_token" text NOT NULL,
	"token_type" text,
	"scopes" text[] DEFAULT '{}'::text[] NOT NULL,
	"expires_at" timestamp with time zone,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "media_asset" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"platform" varchar(16) NOT NULL,
	"platform_id" varchar(512) NOT NULL,
	"media_type" varchar(16) DEFAULT 'PHOTO' NOT NULL,
	"url" text NOT NULL,
	"thumbnail_url" text,
	"caption" text,
	"author_handle" text,
	"author_url" text,
	"location_label" text,
	"location_platform_id" text,
	"location_source" varchar(24) DEFAULT 'SEARCH_QUERY' NOT NULL,
	"point" geography(Point,4326),
	"geo_precision" varchar(16) DEFAULT 'UNKNOWN' NOT NULL,
	"engagement" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"posted_at" timestamp with time zone,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL,
	"discovery_query" text,
	"discovery_radius_m" integer,
	"raw" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "media_asset_platform_ck" CHECK ("media_asset"."platform" IN ('INSTAGRAM','FACEBOOK','YOUTUBE','TIKTOK')),
	CONSTRAINT "media_asset_type_ck" CHECK ("media_asset"."media_type" IN ('PHOTO','VIDEO','REEL','CAROUSEL','TEXT')),
	CONSTRAINT "media_asset_location_source_ck" CHECK ("media_asset"."location_source" IN ('PLATFORM_TAG','CAPTION_MENTION','HASHTAG','SEARCH_QUERY','GEO_ESTIMATE','MANUAL')),
	CONSTRAINT "media_asset_geo_precision_ck" CHECK ("media_asset"."geo_precision" IN ('EXACT','APPROX','UNKNOWN'))
);
--> statement-breakpoint
CREATE TABLE "media_discovery_run" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"center" geography(Point,4326) NOT NULL,
	"radius_m" integer NOT NULL,
	"query" text,
	"query_hash" text NOT NULL,
	"geohash" text NOT NULL,
	"platforms" text[] DEFAULT '{}'::text[] NOT NULL,
	"status" varchar(16) DEFAULT 'RUNNING' NOT NULL,
	"provider_modes" jsonb,
	"media_found" integer DEFAULT 0 NOT NULL,
	"media_new" integer DEFAULT 0 NOT NULL,
	"spots_found" integer DEFAULT 0 NOT NULL,
	"errors" text[] DEFAULT '{}'::text[] NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	"duration_ms" integer
);
--> statement-breakpoint
CREATE TABLE "media_spot" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"name_ta" text,
	"normalized_name" text NOT NULL,
	"name_variants" text[] DEFAULT '{}'::text[] NOT NULL,
	"point" geography(Point,4326) NOT NULL,
	"geo_precision" varchar(16) DEFAULT 'APPROX' NOT NULL,
	"radius_m" integer DEFAULT 1500 NOT NULL,
	"nearest_settlement" text,
	"district" text,
	"place_id" uuid,
	"candidate_id" uuid,
	"status" varchar(24) DEFAULT 'SOCIAL_ONLY' NOT NULL,
	"ownership" varchar(16) DEFAULT 'UNKNOWN' NOT NULL,
	"access_hint" text,
	"media_count" integer DEFAULT 0 NOT NULL,
	"platform_counts" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"cover_image_url" text,
	"cover_source_url" text,
	"cover_attribution" text,
	"score" numeric(8, 3) DEFAULT '0' NOT NULL,
	"first_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "media_spot_slug_unique" UNIQUE("slug"),
	CONSTRAINT "media_spot_status_ck" CHECK ("media_spot"."status" IN ('SOCIAL_ONLY','PLACE_LINKED','CANDIDATE_LINKED')),
	CONSTRAINT "media_spot_ownership_ck" CHECK ("media_spot"."ownership" IN ('GOVERNMENT','PRIVATE','COMMUNITY','UNKNOWN')),
	CONSTRAINT "media_spot_geo_precision_ck" CHECK ("media_spot"."geo_precision" IN ('EXACT','APPROX','UNKNOWN'))
);
--> statement-breakpoint
CREATE TABLE "media_spot_link" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"spot_id" uuid NOT NULL,
	"media_id" uuid NOT NULL,
	"distance_m" numeric(8, 1),
	"match_method" varchar(24) DEFAULT 'CAPTION_MENTION' NOT NULL,
	"confidence" numeric(4, 3) DEFAULT '0.500' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "media_spot" ADD CONSTRAINT "media_spot_place_id_place_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."place"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "media_spot" ADD CONSTRAINT "media_spot_candidate_id_candidate_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "public"."candidate"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "media_spot_link" ADD CONSTRAINT "media_spot_link_spot_id_media_spot_id_fk" FOREIGN KEY ("spot_id") REFERENCES "public"."media_spot"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "media_spot_link" ADD CONSTRAINT "media_spot_link_media_id_media_asset_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media_asset"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "integration_credential_provider_account_uq" ON "integration_credential" USING btree ("provider","account_id");--> statement-breakpoint
CREATE INDEX "integration_credential_provider_idx" ON "integration_credential" USING btree ("provider");--> statement-breakpoint
CREATE UNIQUE INDEX "media_asset_platform_external_uq" ON "media_asset" USING btree ("platform","platform_id");--> statement-breakpoint
CREATE INDEX "media_asset_platform_idx" ON "media_asset" USING btree ("platform");--> statement-breakpoint
CREATE INDEX "media_asset_posted_idx" ON "media_asset" USING btree ("posted_at");--> statement-breakpoint
CREATE INDEX "media_asset_location_label_idx" ON "media_asset" USING btree ("location_label");--> statement-breakpoint
CREATE INDEX "media_asset_point_gix" ON "media_asset" USING gist ("point");--> statement-breakpoint
CREATE INDEX "media_discovery_run_geohash_idx" ON "media_discovery_run" USING btree ("geohash","started_at");--> statement-breakpoint
CREATE INDEX "media_discovery_run_status_idx" ON "media_discovery_run" USING btree ("status");--> statement-breakpoint
CREATE INDEX "media_discovery_run_started_idx" ON "media_discovery_run" USING btree ("started_at");--> statement-breakpoint
CREATE INDEX "media_spot_normalized_idx" ON "media_spot" USING btree ("normalized_name");--> statement-breakpoint
CREATE INDEX "media_spot_status_idx" ON "media_spot" USING btree ("status");--> statement-breakpoint
CREATE INDEX "media_spot_place_idx" ON "media_spot" USING btree ("place_id");--> statement-breakpoint
CREATE INDEX "media_spot_candidate_idx" ON "media_spot" USING btree ("candidate_id");--> statement-breakpoint
CREATE INDEX "media_spot_score_idx" ON "media_spot" USING btree ("score");--> statement-breakpoint
CREATE INDEX "media_spot_point_gix" ON "media_spot" USING gist ("point");--> statement-breakpoint
CREATE UNIQUE INDEX "media_spot_link_uq" ON "media_spot_link" USING btree ("spot_id","media_id");--> statement-breakpoint
CREATE INDEX "media_spot_link_spot_idx" ON "media_spot_link" USING btree ("spot_id");--> statement-breakpoint
CREATE INDEX "media_spot_link_media_idx" ON "media_spot_link" USING btree ("media_id");