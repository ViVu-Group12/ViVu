CREATE TABLE "review_attachments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"review_id" uuid,
	"owner_user_id" uuid NOT NULL,
	"discovery_record_id" text NOT NULL,
	"kind" text NOT NULL,
	"private_storage_reference" text NOT NULL,
	"detected_format" text,
	"size_bytes" bigint NOT NULL,
	"upload_status" text DEFAULT 'UPLOADING' NOT NULL,
	"is_public" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "review_attachments_kind_check" CHECK (kind in ('RECEIPT','PHOTO')),
	CONSTRAINT "review_attachments_storage_check" CHECK (char_length(btrim(private_storage_reference)) > 0),
	CONSTRAINT "review_attachments_size_check" CHECK (size_bytes >= 0),
	CONSTRAINT "review_attachments_status_check" CHECK (upload_status in ('UPLOADING','COMPLETED','FAILED')),
	CONSTRAINT "review_attachments_public_photo_check" CHECK (not is_public or (kind = 'PHOTO' and detected_format is not null and detected_format in ('image/jpeg','image/png','image/webp')))
);
--> statement-breakpoint
CREATE TABLE "reviews" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"discovery_record_id" text NOT NULL,
	"author_user_id" uuid NOT NULL,
	"rating" integer NOT NULL,
	"content" text NOT NULL,
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"publication_state" text DEFAULT 'SUBMITTED' NOT NULL,
	"evidence_version" integer DEFAULT 0 NOT NULL,
	"submission_key" text,
	"payload_hash" text,
	CONSTRAINT "reviews_discovery_record_id_check" CHECK (char_length(btrim(discovery_record_id)) between 1 and 1024),
	CONSTRAINT "reviews_publication_state_check" CHECK (publication_state in ('PUBLISHED','SUBMITTED','HIDDEN','REJECTED','REMOVED')),
	CONSTRAINT "reviews_rating_check" CHECK (rating between 1 and 5),
	CONSTRAINT "reviews_content_check" CHECK (char_length(btrim(content)) > 0),
	CONSTRAINT "reviews_evidence_version_check" CHECK (evidence_version >= 0)
);
--> statement-breakpoint
ALTER TABLE "review_attachments" ADD CONSTRAINT "review_attachments_review_id_fkey" FOREIGN KEY ("review_id") REFERENCES "public"."reviews"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_attachments" ADD CONSTRAINT "review_attachments_owner_user_id_fkey" FOREIGN KEY ("owner_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_author_user_id_fkey" FOREIGN KEY ("author_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "review_attachments_owner_idx" ON "review_attachments" USING btree ("owner_user_id");--> statement-breakpoint
CREATE INDEX "review_attachments_discovery_record_idx" ON "review_attachments" USING btree ("discovery_record_id");--> statement-breakpoint
CREATE INDEX "review_attachments_review_idx" ON "review_attachments" USING btree ("review_id");--> statement-breakpoint
CREATE UNIQUE INDEX "reviews_author_submission_key_idx" ON "reviews" USING btree ("author_user_id","submission_key") WHERE "reviews"."submission_key" is not null;--> statement-breakpoint
CREATE INDEX "reviews_discovery_record_idx" ON "reviews" USING btree ("discovery_record_id");--> statement-breakpoint
CREATE INDEX "reviews_author_idx" ON "reviews" USING btree ("author_user_id");