CREATE EXTENSION IF NOT EXISTS postgis;--> statement-breakpoint
CREATE EXTENSION IF NOT EXISTS pg_trgm;--> statement-breakpoint
CREATE TABLE "claim" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"place_id" uuid NOT NULL,
	"source_id" uuid,
	"section" text NOT NULL,
	"statement_en" text NOT NULL,
	"statement_ta" text NOT NULL,
	"is_folklore" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "claim_section_ck" CHECK ("claim"."section" IN ('documented','lore','practical','access')),
	CONSTRAINT "claim_lore_source_ck" CHECK (NOT "claim"."is_folklore" OR "claim"."section" = 'lore')
);
--> statement-breakpoint
CREATE TABLE "image" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"place_id" uuid NOT NULL,
	"url" text NOT NULL,
	"width" integer,
	"height" integer,
	"license" text,
	"attribution" text,
	"source_url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "source" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"place_id" uuid NOT NULL,
	"key" text,
	"grade" text NOT NULL,
	"kind" text NOT NULL,
	"title" text NOT NULL,
	"url" text,
	"retrieved_at" date NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "source_grade_ck" CHECK ("source"."grade" IN ('A','B','C','D'))
);
--> statement-breakpoint
CREATE TABLE "verification_event" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"place_id" uuid NOT NULL,
	"outcome" text NOT NULL,
	"verified_at" timestamp with time zone DEFAULT now() NOT NULL,
	"verified_by" text,
	"note" text,
	CONSTRAINT "verification_event_outcome_ck" CHECK ("verification_event"."outcome" IN ('CONFIRMED','RETIRED','FLAGGED'))
);
--> statement-breakpoint
CREATE TABLE "place_town" (
	"place_id" uuid NOT NULL,
	"town_id" uuid NOT NULL,
	"road_km" numeric(6, 1) NOT NULL,
	"drive_minutes" integer NOT NULL,
	"route_note_en" text,
	"route_note_ta" text,
	"engine" text NOT NULL,
	"computed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "place_town_place_id_town_id_pk" PRIMARY KEY("place_id","town_id")
);
--> statement-breakpoint
CREATE TABLE "town" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name_en" text NOT NULL,
	"name_ta" text NOT NULL,
	"location" geography(Point,4326) NOT NULL,
	"population" integer,
	"elevation_m" integer,
	"stay_count" integer DEFAULT 0 NOT NULL,
	"character_en" text,
	"character_ta" text,
	"services" text[] DEFAULT '{}'::text[] NOT NULL,
	"road_in" text,
	"seasonal_risk" text,
	"is_gateway" boolean DEFAULT false NOT NULL,
	"state" text DEFAULT 'TN' NOT NULL,
	"carrying_capacity_note_en" text,
	"carrying_capacity_note_ta" text,
	"last_verified_at" date,
	CONSTRAINT "town_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "correction" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"place_id" uuid,
	"device_id" uuid,
	"field" text NOT NULL,
	"message" text NOT NULL,
	"channel" text DEFAULT 'WEB' NOT NULL,
	"status" text DEFAULT 'OPEN' NOT NULL,
	"reviewed_at" timestamp with time zone,
	"reviewed_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "correction_field_ck" CHECK ("correction"."field" IN ('accessWindow','location','lastMile','sources','other')),
	CONSTRAINT "correction_channel_ck" CHECK ("correction"."channel" IN ('WEB','TELEGRAM')),
	CONSTRAINT "correction_status_ck" CHECK ("correction"."status" IN ('OPEN','REVIEWED','ACCEPTED','REJECTED')),
	CONSTRAINT "correction_message_len_ck" CHECK (char_length("correction"."message") BETWEEN 10 AND 2000)
);
--> statement-breakpoint
CREATE TABLE "device" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"home_geohash5" text,
	"language" text DEFAULT 'ta' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "preference" (
	"device_id" uuid PRIMARY KEY NOT NULL,
	"radius_m" integer DEFAULT 10000 NOT NULL,
	"facets" text[] DEFAULT '{}'::text[] NOT NULL,
	"language" text DEFAULT 'ta' NOT NULL,
	"quiet_start" time,
	"quiet_end" time,
	"timezone" text DEFAULT 'Asia/Kolkata' NOT NULL,
	"notifications_enabled" boolean DEFAULT false NOT NULL,
	"digest_mode" boolean DEFAULT true NOT NULL,
	"paused_until" timestamp with time zone,
	"last_digest_at" timestamp with time zone,
	"last_digest_geohash5" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "preference_radius_ck" CHECK ("preference"."radius_m" IN (5000,10000,15000,25000))
);
--> statement-breakpoint
CREATE TABLE "link_token" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"device_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"code" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"used_at" timestamp with time zone,
	"invalidated_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "location_session" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"device_id" uuid NOT NULL,
	"source" text DEFAULT 'TELEGRAM_LIVE' NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_location_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"status" text DEFAULT 'ACTIVE' NOT NULL,
	CONSTRAINT "location_session_status_ck" CHECK ("location_session"."status" IN ('ACTIVE','EXPIRED'))
);
--> statement-breakpoint
CREATE TABLE "notification" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"device_id" uuid NOT NULL,
	"place_id" uuid,
	"kind" text DEFAULT 'DIGEST' NOT NULL,
	"batch_id" uuid,
	"distance_band" text,
	"score_terms" jsonb,
	"status" text DEFAULT 'PENDING' NOT NULL,
	"error" text,
	"sent_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "notification_status_ck" CHECK ("notification"."status" IN ('PENDING','SENT','FAILED','SUPPRESSED'))
);
--> statement-breakpoint
CREATE TABLE "route_cache" (
	"geohash7" text NOT NULL,
	"place_id" uuid NOT NULL,
	"road_km" numeric(6, 1) NOT NULL,
	"drive_minutes" integer NOT NULL,
	"engine" text NOT NULL,
	"computed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "route_cache_geohash7_place_id_pk" PRIMARY KEY("geohash7","place_id")
);
--> statement-breakpoint
CREATE TABLE "telegram_conn" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"device_id" uuid NOT NULL,
	"chat_id" text NOT NULL,
	"is_active" boolean DEFAULT false NOT NULL,
	"linked_at" timestamp with time zone,
	"disconnected_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "telegram_update" (
	"update_id" bigint PRIMARY KEY NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	"processed_at" timestamp with time zone,
	"attempts" integer DEFAULT 0 NOT NULL,
	"last_error" text,
	"kind" text
);
--> statement-breakpoint
CREATE TABLE "trip" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"device_id" uuid NOT NULL,
	"corridor" text NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"status" text DEFAULT 'PLANNED' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "trip_status_ck" CHECK ("trip"."status" IN ('PLANNED','CANCELLED','COMPLETED')),
	CONSTRAINT "trip_dates_ck" CHECK ("trip"."ends_at" > "trip"."starts_at")
);
--> statement-breakpoint
CREATE TABLE "trip_stop" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trip_id" uuid NOT NULL,
	"place_id" uuid NOT NULL,
	"stop_order" integer NOT NULL,
	"drive_minutes" integer,
	"notified_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "job_run" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"job" text NOT NULL,
	"status" text DEFAULT 'RUNNING' NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	"duration_ms" integer,
	"stats" jsonb,
	"error" text,
	CONSTRAINT "job_run_status_ck" CHECK ("job_run"."status" IN ('RUNNING','OK','FAILED'))
);
--> statement-breakpoint
CREATE TABLE "rate_limit" (
	"key" text NOT NULL,
	"window_start" timestamp with time zone NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "rate_limit_key_window_start_pk" PRIMARY KEY("key","window_start")
);
--> statement-breakpoint
CREATE TABLE "signal_daily" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"place_id" uuid,
	"day" date NOT NULL,
	"source" varchar(32) NOT NULL,
	"value" numeric(8, 3) NOT NULL,
	"meta" jsonb
);
--> statement-breakpoint
ALTER TABLE "place" ADD COLUMN "content_hash" text;--> statement-breakpoint
ALTER TABLE "claim" ADD CONSTRAINT "claim_place_id_place_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."place"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "claim" ADD CONSTRAINT "claim_source_id_source_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."source"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "image" ADD CONSTRAINT "image_place_id_place_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."place"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "source" ADD CONSTRAINT "source_place_id_place_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."place"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "verification_event" ADD CONSTRAINT "verification_event_place_id_place_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."place"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "place_town" ADD CONSTRAINT "place_town_place_id_place_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."place"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "place_town" ADD CONSTRAINT "place_town_town_id_town_id_fk" FOREIGN KEY ("town_id") REFERENCES "public"."town"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "correction" ADD CONSTRAINT "correction_place_id_place_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."place"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "correction" ADD CONSTRAINT "correction_device_id_device_id_fk" FOREIGN KEY ("device_id") REFERENCES "public"."device"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "preference" ADD CONSTRAINT "preference_device_id_device_id_fk" FOREIGN KEY ("device_id") REFERENCES "public"."device"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "link_token" ADD CONSTRAINT "link_token_device_id_device_id_fk" FOREIGN KEY ("device_id") REFERENCES "public"."device"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "location_session" ADD CONSTRAINT "location_session_device_id_device_id_fk" FOREIGN KEY ("device_id") REFERENCES "public"."device"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification" ADD CONSTRAINT "notification_device_id_device_id_fk" FOREIGN KEY ("device_id") REFERENCES "public"."device"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification" ADD CONSTRAINT "notification_place_id_place_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."place"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "route_cache" ADD CONSTRAINT "route_cache_place_id_place_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."place"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "telegram_conn" ADD CONSTRAINT "telegram_conn_device_id_device_id_fk" FOREIGN KEY ("device_id") REFERENCES "public"."device"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trip" ADD CONSTRAINT "trip_device_id_device_id_fk" FOREIGN KEY ("device_id") REFERENCES "public"."device"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trip_stop" ADD CONSTRAINT "trip_stop_trip_id_trip_id_fk" FOREIGN KEY ("trip_id") REFERENCES "public"."trip"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trip_stop" ADD CONSTRAINT "trip_stop_place_id_place_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."place"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "signal_daily" ADD CONSTRAINT "signal_daily_place_id_place_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."place"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "claim_place_idx" ON "claim" USING btree ("place_id");--> statement-breakpoint
CREATE INDEX "claim_source_idx" ON "claim" USING btree ("source_id");--> statement-breakpoint
CREATE INDEX "image_place_idx" ON "image" USING btree ("place_id");--> statement-breakpoint
CREATE INDEX "image_licensed_idx" ON "image" USING btree ("place_id","license","attribution");--> statement-breakpoint
CREATE INDEX "source_place_idx" ON "source" USING btree ("place_id");--> statement-breakpoint
CREATE INDEX "source_grade_idx" ON "source" USING btree ("place_id","grade");--> statement-breakpoint
CREATE UNIQUE INDEX "source_place_key_uq" ON "source" USING btree ("place_id","key");--> statement-breakpoint
CREATE INDEX "verification_event_place_idx" ON "verification_event" USING btree ("place_id","verified_at");--> statement-breakpoint
CREATE INDEX "verification_event_outcome_idx" ON "verification_event" USING btree ("outcome");--> statement-breakpoint
CREATE INDEX "place_town_reach_idx" ON "place_town" USING btree ("town_id","drive_minutes");--> statement-breakpoint
CREATE INDEX "place_town_place_idx" ON "place_town" USING btree ("place_id");--> statement-breakpoint
CREATE INDEX "town_location_gix" ON "town" USING gist ("location");--> statement-breakpoint
CREATE INDEX "town_name_trgm_idx" ON "town" USING gin ("name_en" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "correction_place_idx" ON "correction" USING btree ("place_id","created_at");--> statement-breakpoint
CREATE INDEX "correction_status_idx" ON "correction" USING btree ("status");--> statement-breakpoint
CREATE INDEX "device_last_seen_idx" ON "device" USING btree ("last_seen_at");--> statement-breakpoint
CREATE UNIQUE INDEX "link_token_hash_uq" ON "link_token" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "link_token_device_idx" ON "link_token" USING btree ("device_id","expires_at");--> statement-breakpoint
CREATE INDEX "link_token_expiry_idx" ON "link_token" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "location_session_device_idx" ON "location_session" USING btree ("device_id","status");--> statement-breakpoint
CREATE INDEX "location_session_expiry_idx" ON "location_session" USING btree ("status","last_location_at");--> statement-breakpoint
CREATE INDEX "notification_device_sent_idx" ON "notification" USING btree ("device_id","sent_at");--> statement-breakpoint
CREATE INDEX "notification_batch_idx" ON "notification" USING btree ("batch_id");--> statement-breakpoint
CREATE INDEX "notification_place_idx" ON "notification" USING btree ("place_id","sent_at");--> statement-breakpoint
CREATE INDEX "notification_status_idx" ON "notification" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "route_cache_expiry_idx" ON "route_cache" USING btree ("expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "telegram_conn_chat_uq" ON "telegram_conn" USING btree ("chat_id");--> statement-breakpoint
CREATE UNIQUE INDEX "telegram_conn_device_active_uq" ON "telegram_conn" USING btree ("device_id") WHERE "telegram_conn"."is_active";--> statement-breakpoint
CREATE INDEX "telegram_conn_device_idx" ON "telegram_conn" USING btree ("device_id");--> statement-breakpoint
CREATE INDEX "telegram_update_processed_idx" ON "telegram_update" USING btree ("processed_at","received_at");--> statement-breakpoint
CREATE UNIQUE INDEX "trip_device_corridor_planned_uq" ON "trip" USING btree ("device_id","corridor") WHERE "trip"."status" = 'PLANNED';--> statement-breakpoint
CREATE INDEX "trip_device_idx" ON "trip" USING btree ("device_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "trip_stop_trip_place_uq" ON "trip_stop" USING btree ("trip_id","place_id");--> statement-breakpoint
CREATE INDEX "trip_stop_trip_order_idx" ON "trip_stop" USING btree ("trip_id","stop_order");--> statement-breakpoint
CREATE INDEX "job_run_job_idx" ON "job_run" USING btree ("job","started_at");--> statement-breakpoint
CREATE INDEX "rate_limit_expiry_idx" ON "rate_limit" USING btree ("expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "signal_daily_place_day_source_uq" ON "signal_daily" USING btree ("place_id","day","source");--> statement-breakpoint
CREATE INDEX "signal_daily_day_idx" ON "signal_daily" USING btree ("day");