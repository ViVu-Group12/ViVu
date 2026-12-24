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
CREATE TABLE "review_set_versions" (
	"record_id" text PRIMARY KEY NOT NULL,
	"version" bigint DEFAULT 1 NOT NULL,
	CONSTRAINT "review_set_versions_positive" CHECK ("review_set_versions"."version" > 0)
);
--> statement-breakpoint
ALTER TABLE "decision_audit" ADD CONSTRAINT "decision_audit_actor_user_id_users_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;