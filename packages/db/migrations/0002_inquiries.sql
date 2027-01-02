CREATE TYPE "public"."inquiry_status" AS ENUM('new', 'answered');--> statement-breakpoint
ALTER TYPE "public"."email_kind" ADD VALUE 'inquiry_notification';--> statement-breakpoint
CREATE TABLE "inquiries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"site" "site" NOT NULL,
	"status" "inquiry_status" DEFAULT 'new' NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"phone" text,
	"message" text NOT NULL,
	"idempotency_key" uuid NOT NULL,
	"payload_hash" text NOT NULL,
	"answered_by_id" uuid,
	"answered_at" timestamp (3) with time zone,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "inquiries_idempotencyKey_unique" UNIQUE("idempotency_key"),
	CONSTRAINT "inquiries_consistent_status" CHECK (("inquiries"."status" = 'answered') = ("inquiries"."answered_at" is not null)
                and ("inquiries"."answered_at" is null) = ("inquiries"."answered_by_id" is null))
);
--> statement-breakpoint
ALTER TABLE "inquiries" ADD CONSTRAINT "inquiries_answered_by_id_users_id_fk" FOREIGN KEY ("answered_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "inquiries_status_created_at_index" ON "inquiries" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "inquiries_created_at_index" ON "inquiries" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "inquiries_answered_by_id_index" ON "inquiries" USING btree ("answered_by_id");