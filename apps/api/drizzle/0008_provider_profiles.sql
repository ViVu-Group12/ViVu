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
ALTER TABLE "provider_profiles" ADD CONSTRAINT "provider_profiles_owner_user_id_users_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;