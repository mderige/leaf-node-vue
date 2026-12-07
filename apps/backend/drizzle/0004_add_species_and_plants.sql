CREATE TYPE "public"."growth_habit" AS ENUM('upright', 'trailing', 'climbing', 'rosette', 'clumping');--> statement-breakpoint
CREATE TYPE "public"."growth_stage" AS ENUM('cutting', 'rooted-cutting', 'juvenile', 'mature');--> statement-breakpoint
CREATE TYPE "public"."variegation_level" AS ENUM('none', 'light', 'medium', 'heavy', 'unstable');--> statement-breakpoint
CREATE TABLE "cultivars" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"species_id" uuid NOT NULL,
	"name" text NOT NULL,
	"name_lower" text GENERATED ALWAYS AS (lower("cultivars"."name")) STORED NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cultivars_id_species_unique" UNIQUE("id","species_id")
);
--> statement-breakpoint
CREATE TABLE "plants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"profile_id" uuid NOT NULL,
	"species_id" uuid NOT NULL,
	"cultivar_id" uuid,
	"nickname" text,
	"growth_stage" "growth_stage",
	"node_count" integer,
	"variegation" "variegation_level",
	"variegation_note" text,
	"acquired_on" date,
	"acquisition_source" text,
	"price_paid_cents" integer,
	"estimated_value_cents" integer,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "plants_node_count_range" CHECK ("plants"."node_count" between 0 and 999),
	CONSTRAINT "plants_price_paid_range" CHECK ("plants"."price_paid_cents" between 0 and 10000000),
	CONSTRAINT "plants_estimated_value_range" CHECK ("plants"."estimated_value_cents" between 0 and 10000000)
);
--> statement-breakpoint
CREATE TABLE "species" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"genus" text NOT NULL,
	"species_name" text NOT NULL,
	"botanical_name" text GENERATED ALWAYS AS ("species"."genus" || ' ' || "species"."species_name") STORED NOT NULL,
	"botanical_name_lower" text GENERATED ALWAYS AS (lower("species"."genus" || ' ' || "species"."species_name")) STORED NOT NULL,
	"common_name" text NOT NULL,
	"growth_habit" "growth_habit" NOT NULL,
	"soil_moisture_min_pct" smallint NOT NULL,
	"soil_moisture_max_pct" smallint NOT NULL,
	"air_temperature_min_f" smallint NOT NULL,
	"air_temperature_max_f" smallint NOT NULL,
	"humidity_min_pct" smallint NOT NULL,
	"humidity_max_pct" smallint NOT NULL,
	"daily_light_min_mol" double precision NOT NULL,
	"daily_light_max_mol" double precision NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "cultivars" ADD CONSTRAINT "cultivars_species_id_species_id_fk" FOREIGN KEY ("species_id") REFERENCES "public"."species"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plants" ADD CONSTRAINT "plants_profile_id_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plants" ADD CONSTRAINT "plants_species_id_species_id_fk" FOREIGN KEY ("species_id") REFERENCES "public"."species"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plants" ADD CONSTRAINT "plants_cultivar_of_species_fk" FOREIGN KEY ("cultivar_id","species_id") REFERENCES "public"."cultivars"("id","species_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "cultivars_species_name_lower_unique" ON "cultivars" USING btree ("species_id","name_lower");--> statement-breakpoint
CREATE INDEX "plants_profile_id_idx" ON "plants" USING btree ("profile_id");--> statement-breakpoint
CREATE UNIQUE INDEX "species_botanical_name_lower_unique" ON "species" USING btree ("botanical_name_lower");--> statement-breakpoint
CREATE INDEX "species_common_name_trgm" ON "species" USING gin ("common_name" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "species_botanical_name_trgm" ON "species" USING gin ("botanical_name" gin_trgm_ops);