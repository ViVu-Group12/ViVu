ALTER TABLE "activities" ADD COLUMN "lat" double precision;--> statement-breakpoint
ALTER TABLE "activities" ADD COLUMN "lng" double precision;--> statement-breakpoint
ALTER TABLE "activities" ADD CONSTRAINT "activities_coordinates_check" CHECK ((lat is null and lng is null) or (lat is not null and lng is not null and lat between -90 and 90 and lng between -180 and 180));