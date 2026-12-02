CREATE TABLE "candidate" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name_variants" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"centroid" geography(Point,4326),
	"centroid_precision" varchar(16) DEFAULT 'UNKNOWN' NOT NULL,
	"centroid_source" text,
	"nearest_settlement" text,
	"district" text,
	"emergence_score" numeric(6, 3),
	"velocity" numeric(6, 3),
	"documentation" numeric(6, 3),
	"signal_count" integer DEFAULT 0 NOT NULL,
	"distinct_sources" integer DEFAULT 0 NOT NULL,
	"signal_date_range" jsonb,
	"sample_urls" text[] DEFAULT '{}'::text[],
	"novelty" varchar(32) DEFAULT 'KNOWN' NOT NULL,
	"documentation_check" jsonb,
	"proposed_facets" text[] DEFAULT '{}'::text[],
	"nearest_base_town" jsonb DEFAULT 'null'::jsonb,
	"access_status" jsonb DEFAULT 'null'::jsonb,
	"safety_flags" text[] DEFAULT '{}'::text[],
	"cultural_flags" text[] DEFAULT '{}'::text[],
	"open_questions" text[] DEFAULT '{}'::text[],
	"why_surfaced" text,
	"recommended_action" varchar(16) DEFAULT 'PENDING' NOT NULL,
	"rejection_reason" varchar(32),
	"status" varchar(16) DEFAULT 'NEW' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"triaged_at" timestamp with time zone,
	"triaged_by" text,
	"verified_at" timestamp with time zone,
	"verified_by" text,
	"published_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "candidate_signal" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"candidate_id" uuid NOT NULL,
	"signal_id" uuid NOT NULL,
	"weight" numeric(3, 2) DEFAULT '1.00' NOT NULL,
	"linked_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "discovery_event" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"place_id" uuid,
	"candidate_id" uuid,
	"event_type" varchar(32) NOT NULL,
	"evidence" jsonb,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "entity_link" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"candidate_id" uuid NOT NULL,
	"place_id" uuid NOT NULL,
	"link_type" varchar(16) NOT NULL,
	"evidence" jsonb,
	"status" varchar(16) DEFAULT 'PENDING' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "signal" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source" varchar(32) NOT NULL,
	"source_id" varchar(256) NOT NULL,
	"url" text NOT NULL,
	"title" text,
	"raw_text" text NOT NULL,
	"language" varchar(8) DEFAULT 'en' NOT NULL,
	"captured_at" timestamp with time zone DEFAULT now() NOT NULL,
	"published_at" timestamp with time zone,
	"geo_hint" jsonb DEFAULT '{}'::jsonb,
	"engagement" jsonb DEFAULT '{}'::jsonb,
	"status" varchar(16) DEFAULT 'RAW' NOT NULL,
	"candidate_id" uuid,
	"place_id" uuid,
	"is_duplicate" boolean DEFAULT false NOT NULL,
	"duplicate_of" uuid,
	"quality_flags" text[] DEFAULT '{}'::text[]
);
--> statement-breakpoint
CREATE TABLE "verification_task" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"candidate_id" uuid NOT NULL,
	"assignee" text,
	"checklist" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"evidence_urls" text[] DEFAULT '{}'::text[],
	"outcome" varchar(16),
	"completed_at" timestamp with time zone,
	CONSTRAINT "verification_task_candidate_id_unique" UNIQUE("candidate_id")
);
--> statement-breakpoint
ALTER TABLE "candidate_signal" ADD CONSTRAINT "candidate_signal_candidate_id_candidate_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "public"."candidate"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "candidate_signal" ADD CONSTRAINT "candidate_signal_signal_id_signal_id_fk" FOREIGN KEY ("signal_id") REFERENCES "public"."signal"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "discovery_event" ADD CONSTRAINT "discovery_event_candidate_id_candidate_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "public"."candidate"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entity_link" ADD CONSTRAINT "entity_link_candidate_id_candidate_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "public"."candidate"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "verification_task" ADD CONSTRAINT "verification_task_candidate_id_candidate_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "public"."candidate"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "candidate_status_idx" ON "candidate" USING btree ("status");--> statement-breakpoint
CREATE INDEX "candidate_emergence_idx" ON "candidate" USING btree ("emergence_score");--> statement-breakpoint
CREATE INDEX "candidate_centroid_gix" ON "candidate" USING gist ("centroid");--> statement-breakpoint
CREATE INDEX "candidate_novelty_idx" ON "candidate" USING btree ("novelty");--> statement-breakpoint
CREATE INDEX "candidate_signal_candidate_idx" ON "candidate_signal" USING btree ("candidate_id");--> statement-breakpoint
CREATE INDEX "candidate_signal_signal_idx" ON "candidate_signal" USING btree ("signal_id");--> statement-breakpoint
CREATE INDEX "discovery_event_place_idx" ON "discovery_event" USING btree ("place_id");--> statement-breakpoint
CREATE INDEX "discovery_event_candidate_idx" ON "discovery_event" USING btree ("candidate_id");--> statement-breakpoint
CREATE INDEX "discovery_event_type_idx" ON "discovery_event" USING btree ("event_type");--> statement-breakpoint
CREATE INDEX "discovery_event_occurred_idx" ON "discovery_event" USING btree ("occurred_at");--> statement-breakpoint
CREATE INDEX "entity_link_candidate_idx" ON "entity_link" USING btree ("candidate_id");--> statement-breakpoint
CREATE INDEX "entity_link_place_idx" ON "entity_link" USING btree ("place_id");--> statement-breakpoint
CREATE INDEX "signal_source_idx" ON "signal" USING btree ("source");--> statement-breakpoint
CREATE INDEX "signal_captured_idx" ON "signal" USING btree ("captured_at");--> statement-breakpoint
CREATE INDEX "signal_candidate_idx" ON "signal" USING btree ("candidate_id");--> statement-breakpoint
CREATE INDEX "signal_place_idx" ON "signal" USING btree ("place_id");--> statement-breakpoint
CREATE INDEX "signal_status_idx" ON "signal" USING btree ("status");--> statement-breakpoint
CREATE INDEX "signal_source_id_idx" ON "signal" USING btree ("source","source_id");--> statement-breakpoint
CREATE INDEX "verification_task_assignee_idx" ON "verification_task" USING btree ("assignee");--> statement-breakpoint
CREATE INDEX "verification_task_outcome_idx" ON "verification_task" USING btree ("outcome");