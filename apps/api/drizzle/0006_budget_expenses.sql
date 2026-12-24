CREATE TABLE "expense_shares" (
	"trip_id" uuid NOT NULL,
	"expense_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"amount_vnd" bigint NOT NULL,
	CONSTRAINT "expense_shares_pkey" PRIMARY KEY("expense_id","member_id"),
	CONSTRAINT "expense_shares_amount_vnd_check" CHECK (amount_vnd >= 0)
);
--> statement-breakpoint
CREATE TABLE "expenses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trip_id" uuid NOT NULL,
	"payer_member_id" uuid NOT NULL,
	"amount_vnd" bigint NOT NULL,
	"description" text NOT NULL,
	"incurred_on" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "expenses_trip_id_id_key" UNIQUE("trip_id","id"),
	CONSTRAINT "expenses_amount_vnd_check" CHECK (amount_vnd > 0),
	CONSTRAINT "expenses_description_check" CHECK (length(btrim(description)) > 0)
);
--> statement-breakpoint
ALTER TABLE "trips" ADD COLUMN "budget_vnd" bigint;--> statement-breakpoint
ALTER TABLE "trip_members" ADD CONSTRAINT "trip_members_trip_id_id_key" UNIQUE("trip_id","id");--> statement-breakpoint
ALTER TABLE "expense_shares" ADD CONSTRAINT "expense_shares_trip_expense_fkey" FOREIGN KEY ("trip_id","expense_id") REFERENCES "public"."expenses"("trip_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expense_shares" ADD CONSTRAINT "expense_shares_trip_member_fkey" FOREIGN KEY ("trip_id","member_id") REFERENCES "public"."trip_members"("trip_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_trip_id_fkey" FOREIGN KEY ("trip_id") REFERENCES "public"."trips"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_trip_payer_member_fkey" FOREIGN KEY ("trip_id","payer_member_id") REFERENCES "public"."trip_members"("trip_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "expense_shares_member_idx" ON "expense_shares" USING btree ("member_id");--> statement-breakpoint
CREATE INDEX "expense_shares_trip_member_idx" ON "expense_shares" USING btree ("trip_id","member_id");--> statement-breakpoint
CREATE INDEX "expenses_trip_order_idx" ON "expenses" USING btree ("trip_id","incurred_on","created_at","id");--> statement-breakpoint
ALTER TABLE "trips" ADD CONSTRAINT "trips_budget_vnd_check" CHECK (budget_vnd is null or budget_vnd >= 0);
