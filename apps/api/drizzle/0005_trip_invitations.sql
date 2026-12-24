CREATE TABLE "trip_invitations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trip_id" uuid NOT NULL,
	"email" text NOT NULL,
	"role" text NOT NULL,
	"code_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"consumed_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	CONSTRAINT "trip_invitations_code_hash_unique" UNIQUE("code_hash"),
	CONSTRAINT "trip_invitations_role" CHECK (role in ('EDITOR','VIEWER')),
	CONSTRAINT "trip_invitations_email" CHECK (email=lower(btrim(email)) and length(email) between 1 and 254),
	CONSTRAINT "trip_invitations_state" CHECK (consumed_at is null or revoked_at is null)
);
--> statement-breakpoint
ALTER TABLE "trip_invitations" ADD CONSTRAINT "trip_invitations_trip_id_trips_id_fk" FOREIGN KEY ("trip_id") REFERENCES "public"."trips"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "trip_invitations_trip_email" ON "trip_invitations" USING btree ("trip_id","email");