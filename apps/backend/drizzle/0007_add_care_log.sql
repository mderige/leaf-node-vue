CREATE TYPE "public"."care_type" AS ENUM('watering', 'feeding', 'repotting', 'pruning', 'pest-treatment', 'other');--> statement-breakpoint
CREATE TABLE "care_log_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"plant_id" uuid NOT NULL,
	"type" "care_type" NOT NULL,
	"occurred_on" date NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "care_log_entries_other_has_note" CHECK ("care_log_entries"."type" <> 'other' or "care_log_entries"."note" is not null)
);
--> statement-breakpoint
ALTER TABLE "care_log_entries" ADD CONSTRAINT "care_log_entries_plant_id_plants_id_fk" FOREIGN KEY ("plant_id") REFERENCES "public"."plants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "care_log_entries_plant_id_idx" ON "care_log_entries" USING btree ("plant_id");