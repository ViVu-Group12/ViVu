-- Data preflight and normalization are custom; all schema DDL below is Drizzle-generated.
-- Add account credentials without rewriting the Trip CRUD migration or deleting its data.
do $$ begin
  if exists(select 1 from users group by lower(btrim(email)) having count(*) > 1) then
    raise exception 'Normalized email collision requires owner review before upgrade';
  end if;
end $$;
update users set email=lower(btrim(email));

--> statement-breakpoint
CREATE TABLE "auth_rate_limits" (
	"key_hash" text PRIMARY KEY NOT NULL,
	"window_start" bigint NOT NULL,
	"hits" integer NOT NULL,
	CONSTRAINT "auth_rate_limits_hits_check" CHECK ("auth_rate_limits"."hits" > 0)
);
--> statement-breakpoint
CREATE TABLE "google_auth_flows" (
	"state_hash" text PRIMARY KEY NOT NULL,
	"binding_hash" text NOT NULL,
	"verifier_encrypted" text NOT NULL,
	"nonce" text NOT NULL,
	"remember_me" boolean NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"consumed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "google_identities" (
	"subject" text PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	CONSTRAINT "google_identities_user_id_key" UNIQUE("user_id"),
	CONSTRAINT "google_identities_subject_check" CHECK (char_length("google_identities"."subject") between 1 and 255)
);
--> statement-breakpoint
CREATE TABLE "signup_dispatches" (
	"challenge_id" uuid PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"reserved_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "signup_proofs" (
	"token_hash" text PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone DEFAULT now()+interval '10 minutes' NOT NULL,
	"consumed_at" timestamp with time zone,
	CONSTRAINT "signup_proofs_token_hash_check" CHECK ("signup_proofs"."token_hash" ~ '^[a-f0-9]{64}$')
);
--> statement-breakpoint
CREATE TABLE "signup_states" (
	"email" text PRIMARY KEY NOT NULL,
	"version" integer DEFAULT 0 NOT NULL,
	"challenge_id" uuid,
	"code_hash" text,
	"expires_at" timestamp with time zone,
	"attempts" integer DEFAULT 0 NOT NULL,
	"delivery_status" text DEFAULT 'unused' NOT NULL,
	"reserved_at" timestamp with time zone,
	CONSTRAINT "signup_states_email_check" CHECK ("signup_states"."email"=lower(btrim("signup_states"."email")) and length("signup_states"."email")<=254),
	CONSTRAINT "signup_states_attempts_check" CHECK ("signup_states"."attempts" between 0 and 5),
	CONSTRAINT "signup_states_delivery_status_check" CHECK ("signup_states"."delivery_status" in ('unused','pending','sent','failed','consumed'))
);
--> statement-breakpoint
ALTER TABLE "sessions" ADD COLUMN "created_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "display_name" text DEFAULT 'Traveler' NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "password_hash" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "email_verified_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "auth_method" text DEFAULT 'legacy' NOT NULL;--> statement-breakpoint
ALTER TABLE "google_identities" ADD CONSTRAINT "google_identities_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "signup_dispatches" ADD CONSTRAINT "signup_dispatches_email_fkey" FOREIGN KEY ("email") REFERENCES "public"."signup_states"("email") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "signup_proofs" ADD CONSTRAINT "signup_proofs_email_fkey" FOREIGN KEY ("email") REFERENCES "public"."signup_states"("email") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "auth_rate_window_idx" ON "auth_rate_limits" USING btree ("window_start");--> statement-breakpoint
CREATE INDEX "google_flows_expiry_idx" ON "google_auth_flows" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "signup_dispatches_email_time" ON "signup_dispatches" USING btree ("email","reserved_at");--> statement-breakpoint
CREATE INDEX "signup_proofs_email" ON "signup_proofs" USING btree ("email");--> statement-breakpoint
CREATE INDEX "sessions_user_idx" ON "sessions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "sessions_expiry_idx" ON "sessions" USING btree ("expires_at");--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_email_normalized" CHECK (email=lower(btrim(email)) and char_length(email)<=254);--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_display_name_length" CHECK (char_length(btrim(display_name)) between 3 and 30);--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_credential_kind" CHECK ((auth_method='password' and password_hash is not null) or (auth_method in ('google','legacy') and password_hash is null));
--> statement-breakpoint
-- Prior sessions have no credential proof; run only for a genuinely new account upgrade.
update sessions set revoked_at=now() where revoked_at is null;

-- Cross-table identity invariant is deferred so User and identity can be inserted atomically.
create function assert_account_identity(account_id uuid) returns void language plpgsql as $$
declare kind text;
begin
  select auth_method into kind from users where id=account_id;
  if not found then return; end if;
  if (kind='google') <> exists(select 1 from google_identities where user_id=account_id) then
    raise exception 'Account identity does not match credential kind' using errcode='23514';
  end if;
end $$;
create function check_account_identity() returns trigger language plpgsql as $$
begin
  if tg_table_name='users' then
    if tg_op <> 'DELETE' then perform assert_account_identity(new.id); end if;
  else
    if tg_op <> 'INSERT' then perform assert_account_identity(old.user_id); end if;
    if tg_op <> 'DELETE' then perform assert_account_identity(new.user_id); end if;
  end if;
  return null;
end $$;
create constraint trigger users_identity_check after insert or update on users
  deferrable initially deferred for each row execute function check_account_identity();
create constraint trigger google_identity_check after insert or update or delete on google_identities
  deferrable initially deferred for each row execute function check_account_identity();
