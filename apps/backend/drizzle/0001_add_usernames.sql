CREATE TYPE "public"."temperature_unit" AS ENUM('fahrenheit', 'celsius');--> statement-breakpoint
CREATE TABLE "retired_usernames" (
	"username_lower" text PRIMARY KEY NOT NULL
);
--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "username" text;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "username_lower" text GENERATED ALWAYS AS (lower("profiles"."username")) STORED;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "temperature_unit" "temperature_unit";--> statement-breakpoint
CREATE UNIQUE INDEX "profiles_username_lower_unique" ON "profiles" USING btree ("username_lower");