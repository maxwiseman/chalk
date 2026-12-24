import {
	integer,
	jsonb,
	pgTable,
	primaryKey,
	text,
	timestamp,
} from "drizzle-orm/pg-core";
import { user } from "./auth";

export const workspace = pgTable("planner_workspace", {
	owner: text("owner")
		.primaryKey()
		.references(() => user.id, { onDelete: "cascade" }),
	version: integer("version").notNull(),
	content: jsonb("content").notNull(),
});

export const memory = pgTable(
	"planner_memory",
	{
		owner: text("owner")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		scope: text("scope").notNull(),
		name: text("name").notNull(),
		note: text("note").notNull(),
		updated: timestamp("updated").notNull().defaultNow(),
	},
	(table) => [primaryKey({ columns: [table.owner, table.scope, table.name] })],
);

// A single fixed-window counter per account, shared by every class and session.
export const plannerUsage = pgTable("planner_usage", {
	owner: text("owner")
		.primaryKey()
		.references(() => user.id, { onDelete: "cascade" }),
	started: timestamp("started", { withTimezone: true }).notNull().defaultNow(),
	messages: integer("messages").notNull(),
});
