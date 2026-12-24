CREATE TABLE "chalk_checkin" (
	"resource" text,
	"student" text,
	"response" text NOT NULL,
	CONSTRAINT "chalk_checkin_pkey" PRIMARY KEY("resource","student")
);
--> statement-breakpoint
CREATE TABLE "chalk_class" (
	"id" text PRIMARY KEY,
	"owner" text NOT NULL,
	"course" text NOT NULL,
	"code" text NOT NULL UNIQUE,
	"name" text NOT NULL,
	"grade" text NOT NULL,
	CONSTRAINT "chalk_class_owner_course_unique" UNIQUE("owner","course")
);
--> statement-breakpoint
CREATE TABLE "chalk_enrollment" (
	"room" text,
	"student" text,
	CONSTRAINT "chalk_enrollment_pkey" PRIMARY KEY("room","student")
);
--> statement-breakpoint
CREATE TABLE "chalk_resource" (
	"id" text PRIMARY KEY,
	"room" text NOT NULL,
	"lesson" text NOT NULL,
	"draft" jsonb DEFAULT '{}' NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"published" jsonb,
	"wasm" text,
	"live_wasm" text,
	CONSTRAINT "chalk_resource_room_lesson_unique" UNIQUE("room","lesson")
);
--> statement-breakpoint
CREATE INDEX "chalk_by_student" ON "chalk_enrollment" ("student");--> statement-breakpoint
ALTER TABLE "chalk_checkin" ADD CONSTRAINT "chalk_checkin_resource_chalk_resource_id_fkey" FOREIGN KEY ("resource") REFERENCES "chalk_resource"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "chalk_checkin" ADD CONSTRAINT "chalk_checkin_student_user_id_fkey" FOREIGN KEY ("student") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "chalk_class" ADD CONSTRAINT "chalk_class_owner_user_id_fkey" FOREIGN KEY ("owner") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "chalk_enrollment" ADD CONSTRAINT "chalk_enrollment_room_chalk_class_id_fkey" FOREIGN KEY ("room") REFERENCES "chalk_class"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "chalk_enrollment" ADD CONSTRAINT "chalk_enrollment_student_user_id_fkey" FOREIGN KEY ("student") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "chalk_resource" ADD CONSTRAINT "chalk_resource_room_chalk_class_id_fkey" FOREIGN KEY ("room") REFERENCES "chalk_class"("id") ON DELETE CASCADE;