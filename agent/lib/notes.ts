import { defineMemory, defineMemoryProvider } from "eve/memory";
import { defineTool } from "eve/tools";
import { noteSchema, plannerDb } from "../../packages/db/src/planner";

function notes(value: string | readonly string[]) {
	if (
		typeof value === "string" ||
		!value[0] ||
		!value[1] ||
		!process.env.DATABASE_URL
	)
		throw new Error("Memory scope unavailable");
	return plannerDb(process.env.DATABASE_URL, value[0]).notes(value[1]);
}

export function noteSlot(level: "profile" | "classroom", description: string) {
	return defineMemory({
		description,
		scope({ session }) {
			const caller = session.auth.current;
			const owner = caller?.attributes.owner;
			const scope =
				level === "profile" ? "profile" : caller?.attributes.classId;
			return caller?.authenticator === "chalk" &&
				typeof owner === "string" &&
				typeof scope === "string"
				? [owner, scope]
				: null;
		},
		provider: defineMemoryProvider({
			recall: {
				async "turn.started"(ctx) {
					const rows = await notes(ctx.memory.scope.value).list();
					return {
						messages: rows.map((row) => ({
							id: row.name,
							content: row.name + " — " + row.note,
						})),
					};
				},
			},
			async tools(ctx) {
				const store = notes(ctx.memory.scope.value);
				return {
					remember: defineTool({
						description:
							"Save one stable teaching preference. Reuse an existing name to correct that fact.",
						inputSchema: noteSchema,
						async execute(note) {
							await store.put(note);
							return note;
						},
					}),
					forget: defineTool({
						description:
							"Remove one memory by its exact name only if the teacher asks to forget it.",
						inputSchema: noteSchema.pick({ name: true }),
						async execute({ name }) {
							await store.remove(name);
							return { name };
						},
					}),
				};
			},
		}),
	});
}
