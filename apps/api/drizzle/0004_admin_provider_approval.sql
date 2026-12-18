CREATE TABLE "decision_audit" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"actor_user_id" uuid NOT NULL,
	"target_type" text NOT NULL,
	"target_id" text NOT NULL,
	"target_version" integer NOT NULL,
	"action" text NOT NULL,
	"reason" text,
	"decided_at" timestamp with time zone DEFAULT now() NOT NULL,
	"previous_state" text NOT NULL,
	"resulting_state" text NOT NULL,
	CONSTRAINT "decision_audit_target_version_key" UNIQUE("target_type","target_id","target_version"),
	CONSTRAINT "decision_audit_version_positive" CHECK ("decision_audit"."target_version" > 0),
	CONSTRAINT "decision_audit_action_matches_target" CHECK (("decision_audit"."target_type" in ('PROFILE','LISTING') and "decision_audit"."action" in ('APPROVE','REJECT'))
        or ("decision_audit"."target_type" in ('LISTING','REVIEW') and "decision_audit"."action" in ('HIDE','RESTORE'))),
	CONSTRAINT "decision_audit_reason_required" CHECK ("decision_audit"."action" = 'APPROVE' or ("decision_audit"."reason" is not null and length(btrim("decision_audit"."reason")) > 0))
);
--> statement-breakpoint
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
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "service_listings_discovery_record_id_unique" UNIQUE("discovery_record_id"),
	CONSTRAINT "service_listings_kind_check" CHECK ("service_listings"."kind" in ('RESTAURANT', 'HOTEL')),
	CONSTRAINT "service_listings_status_check" CHECK ("service_listings"."status" in ('DRAFT', 'PENDING', 'APPROVED', 'REJECTED', 'ARCHIVED')),
	CONSTRAINT "service_listings_visibility_check" CHECK ("service_listings"."visibility" in ('VISIBLE', 'HIDDEN')),
	CONSTRAINT "service_listings_version_check" CHECK ("service_listings"."version" >= 1),
	CONSTRAINT "service_listings_price_check" CHECK ("service_listings"."indicative_nightly_price_vnd" is null or "service_listings"."indicative_nightly_price_vnd" >= 0)
);
--> statement-breakpoint
ALTER TABLE "users" DROP CONSTRAINT "users_role_check";--> statement-breakpoint
ALTER TABLE "provider_profiles" ADD CONSTRAINT "provider_profiles_owner_user_id_users_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_listings" ADD CONSTRAINT "service_listings_provider_profile_id_provider_profiles_id_fk" FOREIGN KEY ("provider_profile_id") REFERENCES "public"."provider_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_listings" ADD CONSTRAINT "service_listings_discovery_record_id_discovery_records_id_fk" FOREIGN KEY ("discovery_record_id") REFERENCES "public"."discovery_records"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "service_listings_profile_idx" ON "service_listings" USING btree ("provider_profile_id");--> statement-breakpoint
CREATE INDEX "service_listings_status_idx" ON "service_listings" USING btree ("status","visibility");--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_role_check" CHECK (role = ANY (ARRAY['TRAVELER'::text, 'PROVIDER'::text, 'ADMIN'::text]));