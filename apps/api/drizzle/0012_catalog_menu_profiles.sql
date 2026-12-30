CREATE TABLE "catalog_menu_profiles" (
	"import_key" text PRIMARY KEY NOT NULL,
	"provider_id" text,
	"source_url" text NOT NULL,
	"checked_at" date NOT NULL,
	"menu" jsonb NOT NULL,
	"profile" jsonb NOT NULL,
	CONSTRAINT "catalog_menu_profiles_provider_id_unique" UNIQUE("provider_id"),
	CONSTRAINT "menu_array_check" CHECK (jsonb_typeof(menu) = 'array'),
	CONSTRAINT "menu_profile_check" CHECK (jsonb_typeof(profile) = 'object' and profile ? 'ingredientKnowledge' and profile->>'ingredientKnowledge' in ('PARTIAL','UNKNOWN') and profile->>'crossContactKnowledge' is not distinct from 'UNKNOWN' and jsonb_typeof(profile->'evidence') is not distinct from 'array')
);
