import { neon } from "@neondatabase/serverless";
import { z } from "zod";

export const classKey = z.string().regex(/^cls-[a-z0-9-]{1,50}$/);
export const noteSchema = z.object({
	name: z.string().trim().min(1).max(70),
	note: z.string().trim().min(1).max(500),
});
export type Note = z.infer<typeof noteSchema>;
export function plannerDb(url: string, owner: string) {
	const sql = neon(url);
	return {
		// Accounts already managing a classroom keep their teacher workspace.
		async learnerOnly() {
			const [row] =
				await sql`SELECT EXISTS (SELECT FROM chalk_enrollment WHERE student=${owner}) AND NOT EXISTS (SELECT FROM chalk_class WHERE owner=${owner}) AS learner`;
			return row?.learner === true;
		},
		async allowMessage() {
			// Count accepted teacher messages, never reconnects, child agents or controls.
			// One atomic UPSERT keeps concurrent requests on different instances in sync.
			const rows =
				await sql`INSERT INTO planner_usage AS current_usage (owner, messages)
        VALUES (${owner}, 1)
        ON CONFLICT (owner) DO UPDATE SET
          started = CASE WHEN current_usage.started <= now() - interval '5 minutes'
            THEN now() ELSE current_usage.started END,
          messages = CASE WHEN current_usage.started <= now() - interval '5 minutes'
            THEN 1 ELSE current_usage.messages + 1 END
        WHERE current_usage.messages < 15 OR current_usage.started <= now() - interval '5 minutes'
        RETURNING messages`;
			return rows.length > 0;
		},
		async load() {
			const [row] =
				await sql`SELECT content, version FROM planner_workspace WHERE owner=${owner}`;
			return row as { content: unknown; version: number } | undefined;
		},
		async save(content: unknown, version: number) {
			const data = JSON.stringify(content);
			const rows =
				version === 0
					? await sql`INSERT INTO planner_workspace(owner, version, content) VALUES(${owner}, 1, ${data}::jsonb) ON CONFLICT DO NOTHING RETURNING version`
					: await sql`UPDATE planner_workspace SET version=version+1, content=${data}::jsonb WHERE owner=${owner} AND version=${version} RETURNING version`;
			return rows[0]?.version as number | undefined;
		},
		notes(scope: string) {
			return {
				async list() {
					return (await sql`SELECT name,note FROM planner_memory WHERE owner=${owner} AND scope=${scope} ORDER BY updated DESC LIMIT 100`) as Note[];
				},
				async put({ name, note }: Note) {
					await sql`INSERT INTO planner_memory(owner,scope,name,note) VALUES (${owner},${scope},${name},${note}) ON CONFLICT(owner,scope,name) DO UPDATE SET note=excluded.note,updated=now()`;
				},
				async remove(name: string) {
					await sql`DELETE FROM planner_memory WHERE owner=${owner} AND scope=${scope} AND name=${name}`;
				},
			};
		},
	};
}
