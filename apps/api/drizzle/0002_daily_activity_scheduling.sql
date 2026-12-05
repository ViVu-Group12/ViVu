ALTER TABLE "activities" ADD COLUMN "note" text;--> statement-breakpoint
ALTER TABLE "activities" ADD COLUMN "version" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "activities" ADD CONSTRAINT "activities_title_check" CHECK (length(btrim(title)) > 0);--> statement-breakpoint
ALTER TABLE "activities" ADD CONSTRAINT "activities_position_check" CHECK (position >= 0);--> statement-breakpoint
ALTER TABLE "activities" ADD CONSTRAINT "activities_version_check" CHECK (version >= 0);--> statement-breakpoint
ALTER TABLE "trip_days" ADD CONSTRAINT "trip_days_itinerary_version_check" CHECK (itinerary_version >= 0);