import { defineWorkflowTool, type WorkflowStepToolContext } from "eve/tools";
import { z } from "zod";
import { direction, runFx } from "../lib/fx";
import { compile, projectPath } from "../lib/stage";

async function check(ctx: WorkflowStepToolContext, path: string) {
	"use step";
	const { slides, features } = await compile(await ctx.getSandbox(), path);
	return { slides, features };
}
export default defineWorkflowTool({
	description:
		"Ask fx to edit the Blood project restored by read_materials. Provide the teaching intent, exact desired changes and existing scene titles. Inspect the result with preview_stage before calling write_materials.",
	inputSchema: z.object({
		project: projectPath,
		brief: direction,
		change: z.string().trim().min(1).max(3000),
	}),
	async execute({ project, brief, change }, ctx) {
		"use workflow";
		const [coding] = await runFx(ctx, [
			{ project, spec: JSON.stringify({ direction: brief, revision: change }) },
		]);
		if (coding?.state !== "done") return { coding, ready: false };
		return { coding, project, ready: true, ...(await check(ctx, project)) };
	},
});
