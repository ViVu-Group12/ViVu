CREATE TABLE "discovery_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"provider_id" text NOT NULL,
	"name" text NOT NULL,
	"kind" text NOT NULL,
	"region" text NOT NULL,
	"address" text NOT NULL,
	"lat" double precision NOT NULL,
	"lng" double precision NOT NULL,
	"categories" text[] NOT NULL,
	"indicative_price" bigint,
	"website_url" text,
	"phone" text,
	"source_url" text NOT NULL,
	"fetched_at" timestamp with time zone NOT NULL,
	"source_updated_at" timestamp with time zone,
	"eligible" boolean DEFAULT true NOT NULL,
	"search_text" text NOT NULL,
	CONSTRAINT "discovery_records_provider_id_unique" UNIQUE("provider_id"),
	CONSTRAINT "discovery_kind_check" CHECK (kind in ('DESTINATION','FOOD','RESTAURANT','HOTEL')),
	CONSTRAINT "discovery_coordinates_check" CHECK (lat between 8 and 24 and lng between 102 and 118),
	CONSTRAINT "discovery_price_check" CHECK (indicative_price is null or indicative_price >= 0),
	CONSTRAINT "discovery_name_check" CHECK (char_length(btrim(name)) between 1 and 500),
	CONSTRAINT "discovery_region_check" CHECK (char_length(btrim(region)) > 0),
	CONSTRAINT "discovery_provider_id_check" CHECK (char_length(btrim(provider_id)) > 0),
	CONSTRAINT "discovery_source_url_check" CHECK (source_url ~* '^https?://[^[:space:][:cntrl:]]+$')
);
--> statement-breakpoint
CREATE INDEX "discovery_region_kind_idx" ON "discovery_records" USING btree ("region","kind");