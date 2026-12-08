CREATE TABLE "greenhouse_slots" (
	"greenhouse_id" uuid NOT NULL,
	"slot_number" smallint NOT NULL,
	"plant_id" uuid NOT NULL,
	"rotation_step" smallint DEFAULT 0 NOT NULL,
	CONSTRAINT "greenhouse_slots_greenhouse_id_slot_number_pk" PRIMARY KEY("greenhouse_id","slot_number"),
	CONSTRAINT "greenhouse_slots_plant_id_unique" UNIQUE("plant_id"),
	CONSTRAINT "greenhouse_slots_slot_number_range" CHECK ("greenhouse_slots"."slot_number" between 1 and 12),
	CONSTRAINT "greenhouse_slots_rotation_step_range" CHECK ("greenhouse_slots"."rotation_step" between 0 and 7)
);
--> statement-breakpoint
CREATE TABLE "greenhouses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"profile_id" uuid NOT NULL,
	"is_public" boolean DEFAULT false NOT NULL,
	"layout_version" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "greenhouses_profile_id_unique" UNIQUE("profile_id"),
	CONSTRAINT "greenhouses_layout_version_min" CHECK ("greenhouses"."layout_version" >= 0)
);
--> statement-breakpoint
ALTER TABLE "greenhouse_slots" ADD CONSTRAINT "greenhouse_slots_greenhouse_id_greenhouses_id_fk" FOREIGN KEY ("greenhouse_id") REFERENCES "public"."greenhouses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "greenhouse_slots" ADD CONSTRAINT "greenhouse_slots_plant_id_plants_id_fk" FOREIGN KEY ("plant_id") REFERENCES "public"."plants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "greenhouses" ADD CONSTRAINT "greenhouses_profile_id_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;