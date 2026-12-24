CREATE TABLE "planner_usage" (
	"owner" text PRIMARY KEY,
	"started" timestamp with time zone DEFAULT now() NOT NULL,
	"messages" integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE "planner_usage" ADD CONSTRAINT "planner_usage_owner_user_id_fkey" FOREIGN KEY ("owner") REFERENCES "user"("id") ON DELETE CASCADE;