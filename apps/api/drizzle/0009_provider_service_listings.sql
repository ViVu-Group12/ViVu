CREATE TABLE "service_listings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"provider_profile_id" uuid NOT NULL,
	"discovery_record_id" uuid,
	"name" text NOT NULL,
	"kind" text NOT NULL,
	"region" text NOT NULL,
	"address" text NOT NULL,
	"description" text NOT NULL,
	"website_url" text,
	"phone" text,
	"menu_items" jsonb,
	"indicative_nightly_price_vnd" integer,
	"photo_urls" text[] DEFAULT ARRAY[]::text[] NOT NULL,
	"status" text DEFAULT 'DRAFT' NOT NULL,
	"visibility" text DEFAULT 'VISIBLE' NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"last_decision_reason" text,
	"goong_match_choice" text DEFAULT 'UNDECIDED' NOT NULL,
	"linked_goong_place_id" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "service_listings_kind_check" CHECK ("service_listings"."kind" in ('RESTAURANT', 'HOTEL')),
	CONSTRAINT "service_listings_status_check" CHECK ("service_listings"."status" in ('DRAFT', 'PENDING', 'APPROVED', 'REJECTED', 'ARCHIVED')),
	CONSTRAINT "service_listings_visibility_check" CHECK ("service_listings"."visibility" in ('VISIBLE', 'HIDDEN')),
	CONSTRAINT "service_listings_version_check" CHECK ("service_listings"."version" >= 1),
	CONSTRAINT "service_listings_price_check" CHECK ("service_listings"."indicative_nightly_price_vnd" is null or "service_listings"."indicative_nightly_price_vnd" >= 0),
	CONSTRAINT "service_listings_goong_choice_check" CHECK (("service_listings"."goong_match_choice" = 'LINK_GOONG' and "service_listings"."linked_goong_place_id" is not null and length(btrim("service_listings"."linked_goong_place_id")) > 0) or ("service_listings"."goong_match_choice" in ('UNDECIDED', 'NEW_PLACE') and "service_listings"."linked_goong_place_id" is null))
);
--> statement-breakpoint
ALTER TABLE "service_listings" ADD CONSTRAINT "service_listings_provider_profile_id_provider_profiles_id_fk" FOREIGN KEY ("provider_profile_id") REFERENCES "public"."provider_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_listings" ADD CONSTRAINT "service_listings_discovery_record_id_discovery_records_id_fk" FOREIGN KEY ("discovery_record_id") REFERENCES "public"."discovery_records"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "service_listings_active_discovery_record_idx" ON "service_listings" USING btree ("discovery_record_id") WHERE "service_listings"."discovery_record_id" is not null and "service_listings"."status" <> 'ARCHIVED';--> statement-breakpoint
CREATE INDEX "service_listings_profile_idx" ON "service_listings" USING btree ("provider_profile_id");--> statement-breakpoint
CREATE INDEX "service_listings_status_idx" ON "service_listings" USING btree ("status","visibility");