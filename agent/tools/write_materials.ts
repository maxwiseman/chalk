import { defineTool } from "eve/tools";
import { z } from "zod";
import { type Draft, worksheetSchema } from "../../packages/db/src/materials";
import { worksheetWarnings } from "../../packages/db/src/practice";
import { classroom } from "../lib/classroom";
import { bundle, compile, projectPath } from "../lib/stage";

export default defineTool({
	description:
		"Revise existing lesson materials after read_materials. Set unchanged fields to null. For a deck, pass the project folder after writing working Blood in the sandbox. This never publishes.",
	inputSchema: z.object({
		lessonId: z.string().min(1).max(512),
		version: z
			.number()
			.int()
			.positive()
			.describe(
				"Copy the exact current version returned by read_materials. Never increment it yourself.",
			),
		date: z.iso.date().nullable(),
		recap: z.string().trim().min(1).max(1500).nullable(),
		project: projectPath.nullable(),
		worksheet: worksheetSchema.nullable(),
	}),
	async execute({ lessonId, version, date, recap, project, worksheet }, ctx) {
		const { db, key } = classroom(ctx.session.auth.current?.attributes);
		const current = await db.forAgent(key, lessonId, ctx.session.id);
		if (current.version !== version)
			throw Error(
				`Version mismatch. You supplied ${version}, but the current draft is version ${current.version}. Re-read the lesson and send that exact version unchanged. The server increments it. If this recurs, stop and tell the teacher.`,
			);
		const patch: Draft = {};
		if (date) patch.date = date;
		if (recap) patch.recap = recap;
		if (worksheet) patch.worksheet = worksheet;
		let ref: string | undefined;
		let unverifiedSlides: number[] = [];
		if (project) {
			const sandbox = await ctx.getSandbox();
			const result = await bundle(
				sandbox,
				project,
				await compile(sandbox, project),
			);
			Object.assign(patch, result.patch);
			ref = result.ref;
			unverifiedSlides = result.unverifiedSlides;
		}
		if (!Object.keys(patch).length) throw Error("Include a change.");
		await db.write(current.id, version, patch, ref);
		return {
			lessonId,
			counts: {
				slides:
					patch.stage?.slides.length ??
					current.draft.stage?.slides.length ??
					current.draft.slides?.length ??
					0,
				questions:
					patch.worksheet?.questions.length ??
					current.draft.worksheet?.questions.length ??
					0,
				version: version + 1,
			},
			saved: Object.keys(patch).filter((k) => k !== "program"),
			version: version + 1,
			published: false,
			unverifiedSlides,
			worksheetWarnings: worksheet ? worksheetWarnings(worksheet) : [],
		};
	},
});
