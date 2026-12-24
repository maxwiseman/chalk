import {
	index,
	integer,
	jsonb,
	pgTable,
	primaryKey,
	text,
	unique,
} from "drizzle-orm/pg-core";
import { user } from "./auth";

const account = (name: string) =>
	text(name)
		.notNull()
		.references(() => user.id, { onDelete: "cascade" });

export const classroom = pgTable(
	"chalk_class",
	{
		id: text("id").primaryKey(),
		owner: account("owner"),
		course: text("course").notNull(),
		code: text("code").notNull().unique(),
		name: text("name").notNull(),
		grade: text("grade").notNull(),
	},
	(t) => [unique().on(t.owner, t.course)],
);

const room = () =>
	text("room")
		.notNull()
		.references(() => classroom.id, { onDelete: "cascade" });
export const enrollment = pgTable(
	"chalk_enrollment",
	{
		room: room(),
		student: account("student"),
	},
	(t) => [
		primaryKey({ columns: [t.room, t.student] }),
		index("chalk_by_student").on(t.student),
	],
);

export const resource = pgTable(
	"chalk_resource",
	{
		id: text("id").primaryKey(),
		room: room(),
		lesson: text("lesson").notNull(),
		draft: jsonb("draft").notNull().default({}),
		version: integer("version").notNull().default(1),
		published: jsonb("published"),
		wasm: text("wasm"),
		liveWasm: text("live_wasm"),
	},
	(t) => [unique().on(t.room, t.lesson)],
);

export const checkin = pgTable(
	"chalk_checkin",
	{
		resource: text("resource")
			.notNull()
			.references(() => resource.id, { onDelete: "cascade" }),
		student: account("student"),
		response: text("response").notNull(),
	},
	(t) => [primaryKey({ columns: [t.resource, t.student] })],
);
