import { defineTool } from "eve/tools";
import { z } from "zod";
import { classroom } from "../lib/classroom";
import { project } from "../lib/stage";

export default defineTool({
	description:
		"Load a saved lesson and its current materials. Set editStage to true to restore the editable Blood project, including its assets, for a presentation change.",
	inputSchema: z.object({
		lessonId: z.string().min(1).max(512),
		editStage: z.boolean(),
	}),
	async execute({ lessonId, editStage }, ctx) {
		const { db, key } = classroom(ctx.session.auth.current?.attributes);
		const {
			plan,
			draft: { program, ...draft },
			id,
			version,
		} = await db.forAgent(key, lessonId, ctx.session.id);
		const dir = editStage
			? await project(
					await ctx.getSandbox(),
					program,
					program ? (await db.access(id, true, true)).bytes : null,
				)
			: null;
		return { plan, draft, project: dir, version };
	},
});
