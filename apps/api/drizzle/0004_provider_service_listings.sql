CREATE TABLE "provider_profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_user_id" uuid NOT NULL,
	"business_name" text NOT NULL,
	"address" text NOT NULL,
	"contact_email" text NOT NULL,
	"website_url" text,
	"phone" text,
	"photo_urls" text[] DEFAULT ARRAY[]::text[] NOT NULL,
	"status" text DEFAULT 'DRAFT' NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"last_decision_reason" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "provider_profiles_owner_user_id_unique" UNIQUE("owner_user_id"),
	CONSTRAINT "provider_profiles_status_check" CHECK ("provider_profiles"."status" in ('DRAFT', 'PENDING', 'APPROVED', 'REJECTED')),
	CONSTRAINT "provider_profiles_version_check" CHECK ("provider_profiles"."version" >= 1)
);
--> statement-breakpoint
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
	CONSTRAINT "service_listings_discovery_record_id_unique" UNIQUE("discovery_record_id"),
	CONSTRAINT "service_listings_kind_check" CHECK ("service_listings"."kind" in ('RESTAURANT', 'HOTEL')),
	CONSTRAINT "service_listings_status_check" CHECK ("service_listings"."status" in ('DRAFT', 'PENDING', 'APPROVED', 'REJECTED', 'ARCHIVED')),
	CONSTRAINT "service_listings_visibility_check" CHECK ("service_listings"."visibility" in ('VISIBLE', 'HIDDEN')),
	CONSTRAINT "service_listings_version_check" CHECK ("service_listings"."version" >= 1),
	CONSTRAINT "service_listings_price_check" CHECK ("service_listings"."indicative_nightly_price_vnd" is null or "service_listings"."indicative_nightly_price_vnd" >= 0),
	CONSTRAINT "service_listings_goong_choice_check" CHECK (("service_listings"."goong_match_choice" = 'LINK_GOONG' and "service_listings"."linked_goong_place_id" is not null and length(btrim("service_listings"."linked_goong_place_id")) > 0) or ("service_listings"."goong_match_choice" in ('UNDECIDED', 'NEW_PLACE') and "service_listings"."linked_goong_place_id" is null))
);
--> statement-breakpoint
ALTER TABLE "provider_profiles" ADD CONSTRAINT "provider_profiles_owner_user_id_users_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_listings" ADD CONSTRAINT "service_listings_provider_profile_id_provider_profiles_id_fk" FOREIGN KEY ("provider_profile_id") REFERENCES "public"."provider_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_listings" ADD CONSTRAINT "service_listings_discovery_record_id_discovery_records_id_fk" FOREIGN KEY ("discovery_record_id") REFERENCES "public"."discovery_records"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "service_listings_profile_idx" ON "service_listings" USING btree ("provider_profile_id");--> statement-breakpoint
CREATE INDEX "service_listings_status_idx" ON "service_listings" USING btree ("status","visibility");