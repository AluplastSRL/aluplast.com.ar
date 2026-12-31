ALTER TABLE "finishes" ADD COLUMN "sites" "site"[] DEFAULT '{"institutional","design"}' NOT NULL;--> statement-breakpoint
ALTER TABLE "lines" ADD COLUMN "sites" "site"[] DEFAULT '{"institutional","design"}' NOT NULL;--> statement-breakpoint
ALTER TABLE "finishes" ADD CONSTRAINT "finishes_some_site" CHECK (cardinality("finishes"."sites") > 0);--> statement-breakpoint
ALTER TABLE "lines" ADD CONSTRAINT "lines_some_site" CHECK (cardinality("lines"."sites") > 0);