import { defineWorkflowTool, type WorkflowStepToolContext } from "eve/tools";
import { sleep } from "eve/workflow";
import { z } from "zod";
import { type Draft, worksheetSchema } from "../../packages/db/src/materials";
import { worksheetWarnings } from "../../packages/db/src/practice";
import { classroom } from "../lib/classroom";
import { type Direction, direction, runFx } from "../lib/fx";
import { lessonSchema } from "../lib/planning";
import { bundle, checkpoint, compile, project, readSource } from "../lib/stage";

const reviewSchema = z.object({
	stageFixes: z
		.array(z.object({ day: z.number().int().positive(), feedback: z.string() }))
		.default([]),
	corrections: z.array(
		z.object({
			day: z.number().int().positive(),
			feedback: z.string(),
		}),
	),
});
const fullLesson = lessonSchema.extend({
	recap: z
		.string()
		.trim()
		.min(1)
		.max(1500)
		.describe(
			"Student-facing summary without private directions or solutions.",
		),
	date: z.iso
		.date()
		.nullable()
		.describe(
			"Use YYYY-MM-DD only for a date requested by the teacher. Otherwise null.",
		),
	worksheet: worksheetSchema
		.nullable()
		.describe(
			"Companion worksheet with a private answer for every problem. Null only when explicitly omitted.",
		),
});
const withPractice = fullLesson.extend({
	worksheet: worksheetSchema.describe(
		"Complete matching student worksheet. Put all solutions in the private answer fields.",
	),
});
type Written = z.infer<typeof fullLesson> & { presentation?: Direction };

async function prepare(ctx: WorkflowStepToolContext, count: number) {
	"use step";
	const sandbox = await ctx.getSandbox();
	return Promise.all(Array.from({ length: count }, () => project(sandbox)));
}

async function preserve(ctx: WorkflowStepToolContext, path: string) {
	"use step";
	return checkpoint(await ctx.getSandbox(), path);
}

async function inspect(ctx: WorkflowStepToolContext, path: string) {
	"use step";
	try {
		const { slides, features } = await compile(await ctx.getSandbox(), path);
		return { project: path, slides, features, issue: "" };
	} catch (error) {
		return {
			slides: [],
			features: [],
			issue:
				error instanceof Error
					? error.message.slice(0, 2400)
					: "Stage build failed.",
		};
	}
}

async function save(
	ctx: WorkflowStepToolContext,
	index: number,
	path: string | undefined,
	draft: Written,
	provisional = false,
	missingStage = false,
) {
	"use step";
	const { key, db } = classroom(ctx.session.auth.current?.attributes);
	const { worksheet, date, recap, presentation: _brief, ...plan } = draft;
	const materials: Draft = { recap };
	if (missingStage)
		materials.stageIssue =
			"The presentation workspace was unavailable. The lesson and practice are saved.";
	if (date) materials.date = date;
	if (worksheet) materials.worksheet = worksheet;
	let ref: string | undefined;
	let unverifiedSlides: number[] = [];
	if (path) {
		try {
			const sandbox = await ctx.getSandbox();
			const built = await bundle(sandbox, path, await compile(sandbox, path));
			Object.assign(materials, built.patch);
			ref = built.ref;
			unverifiedSlides = built.unverifiedSlides;
		} catch {
			materials.stageIssue =
				"Stage couldn’t finish this deck. Ask Chalk to repair it in this conversation.";
			// Preserve draft source even when fx uses a multi-file project.
			try {
				materials.program = await readSource(await ctx.getSandbox(), path);
			} catch {
				/* Saving the plan takes priority. */
			}
		}
	}
	const lessonId = ctx.callId + "-" + index;
	await db.attach(key, lessonId, materials, ref, {
		session: ctx.session.id,
		provisional,
		plan: { ...plan, id: lessonId },
	});
	return {
		...plan,
		lessonId,
		slides: materials.stage?.slides.length ?? 0,
		questions: worksheet?.questions.length ?? 0,
		stageIssue: materials.stageIssue,
		unverifiedSlides,
	};
}

export default defineWorkflowTool({
	description:
		"Create complete lessons with coordinated interactive Stage presentations AND printable worksheets in one pass. Each day is one lesson even when it has many activities.",
	inputSchema: z.object({
		brief: z
			.string()
			.min(1)
			.describe(
				"Audience, time, dates if requested, step count, constraints, ideas for visual explanations, practice and checks.",
			),
		days: z
			.array(z.string().min(1))
			.min(1)
			.max(5)
			.describe(
				"One goal and duration per class meeting. Use one entry for one lesson.",
			),
		omit: z
			.enum(["neither", "stage", "worksheet", "both"])
			.default("neither")
			.describe(
				"Default neither. Only omit a resource at the teacher's explicit request.",
			),
	}),
	async *execute({ brief, days: requestedDays, omit }, ctx) {
		"use workflow";
		const attr = ctx.session.auth.current?.attributes;
		const constraint = attr?.period;
		const period: { minutes: number; steps: number } | undefined =
			typeof constraint === "string" ? JSON.parse(constraint) : undefined;
		const days = period ? [requestedDays.join(" then ")] : requestedDays;
		if (period) {
			brief += "\nThese activities belong in ONE class meeting.";
			if (period.minutes)
				brief += " Total time: " + period.minutes + " minutes.";
			if (period.steps)
				brief +=
					" Exactly " + period.steps + " timed steps, including assessment.";
		}
		const signedIn = typeof attr?.owner === "string";
		const stage = signedIn && omit !== "stage" && omit !== "both";
		const sheet = signedIn && omit !== "worksheet" && omit !== "both";
		const writers = days.map(() =>
			ctx.agent("teacher", days.length > 1 ? { reasoning: "medium" } : {}),
		);
		const sequence = JSON.stringify({ brief, days });
		// Durable timers release the completed days even if a provider stalls.
		// Eve closes any outstanding child turns when the workflow finishes.
		async function bounded<T>(work: Promise<T>, seconds: number) {
			try {
				return await Promise.race([work, sleep(seconds * 1000)]);
			} catch {
				ctx.abortSignal?.throwIfAborted();
				return undefined;
			}
		}
		async function write(index: number, message: string, revision = false) {
			const writer = writers[index];
			if (!writer) throw Error("Missing lesson writer");
			const stageBrief = !stage
				? "\nNo Stage deck for this request."
				: revision
					? "\nPreserve the planned slide titles and align the lesson to the existing presentation. Do not write code."
					: "\nDesign the presentation for fx in the presentation field. Specify the exact scene titles referenced in the timed steps. Include audience, a visual teaching sequence, worked values, interactions, reset behavior, transfer and acceptance checks. Preserve the teacher’s creative direction. Exclude private context and answer keys. No code or tools.";
			const schema = sheet ? withPractice : fullLesson;
			const request = await writer.send(
				message +
					stageBrief +
					(sheet
						? "\nInclude the complete worksheet and answer key in the worksheet field. Reference question numbers in the plan."
						: "\nReturn no worksheet."),
				{
					outputSchema:
						stage && !revision
							? schema.extend({ presentation: direction })
							: schema,
					signal: ctx.abortSignal,
				},
			);
			const response = await request.result();
			if (response.status !== "completed" || !response.data)
				throw Error("Lesson drafting did not complete.");
			return response.data;
		}
		yield { stage: "drafting", count: days.length };
		const attempts = await Promise.all(
			days.map((_, i) =>
				bounded(
					write(
						i,
						sequence +
							(days.length === 1
								? "\nWrite the entire single lesson."
								: "\nWrite only day " + (i + 1)),
					),
					420,
				),
			),
		);
		const available = attempts.flatMap((draft, index) =>
			draft ? [{ draft, index }] : [],
		);
		const missingDays = attempts.flatMap((draft, i) => (draft ? [] : [i + 1]));
		const count = available.length;
		if (!count)
			return {
				stage: "complete",
				count,
				lessons: [],
				reviewed: false,
				missingDays,
			};
		const drafts = available.map(({ draft }) => draft);
		// Persist the complete lesson and practice before opening the coding VM.
		let paths: string[] = [];
		let coding: Awaited<ReturnType<typeof runFx>> = [];
		const assignment = (draft: Written, path: string, fix?: string) => ({
			project: path,
			spec: JSON.stringify({
				title: draft.title,
				objective: draft.objective,
				minutes: draft.steps.map((s) => s.minutes),
				direction: draft.presentation,
				practice: draft.worksheet?.questions.map((q) => q.prompt),
				revision: fix,
			}),
		});
		if (stage) {
			await Promise.all(
				drafts.map((draft, i) => save(ctx, i, undefined, draft, true)),
			);
			yield { stage: "preparing", count };
			try {
				paths = await prepare(ctx, count);
				yield { stage: "coding", count };
				coding = await runFx(
					ctx,
					paths.map((path, i) => assignment(drafts[i]!, path)),
				);
			} catch {
				ctx.abortSignal?.throwIfAborted();
			}
			yield { stage: "checking", count };
		}
		const presentations = await Promise.all(
			paths.map((path) => inspect(ctx, path)),
		);
		yield { stage: "reviewing", count };
		const result = await bounded(
			ctx
				.agent("reviewer")
				.send(
					JSON.stringify({
						brief,
						days: available.map(({ index }) => days[index]),
						drafts,
						presentations,
						worksheetRequested: sheet,
					}),
					{ outputSchema: reviewSchema, signal: ctx.abortSignal },
				)
				.then((review) => review.result()),
			120,
		);
		const stageFixes =
			result?.status === "completed" ? (result.data?.stageFixes ?? []) : [];
		const corrections =
			result?.status === "completed" && result.data
				? result.data.corrections.filter((c) => c.day <= count)
				: [];
		const first = drafts[0];
		if (period && first) {
			const total = first.steps.reduce((sum, step) => sum + step.minutes, 0);
			if (period.minutes && total !== period.minutes)
				corrections.push({
					day: 1,
					feedback: "The steps must total " + period.minutes + " minutes.",
				});
			if (period.steps && first.steps.length !== period.steps)
				corrections.push({
					day: 1,
					feedback: "Use exactly " + period.steps + " timed steps.",
				});
		}
		for (let i = 0; i < drafts.length; i++) {
			const issue = presentations[i]?.issue;
			if (issue && coding[i]?.state === "done")
				stageFixes.push({ day: i + 1, feedback: issue });
			const practice = drafts[i]?.worksheet;
			if (sheet && practice) {
				const issues = worksheetWarnings(practice);
				if (issues.length)
					corrections.push({
						day: i + 1,
						feedback:
							issues.join(" ") +
							" Use distinct, self-contained questions and matching keys. Replace visual placeholders with precise drawing instructions.",
					});
			}
			if (sheet && !practice)
				corrections.push({
					day: i + 1,
					feedback: "Add the missing student worksheet and answer key.",
				});
		}
		if (corrections.length)
			yield {
				stage: "revising",
				count: new Set(corrections.map((c) => c.day)).size,
			};
		const notes = drafts.map((_, i) =>
			corrections
				.filter((c) => c.day === i + 1)
				.map((c) => c.feedback)
				.join("\n"),
		);
		const revised = await Promise.all(
			available.map(({ draft, index }, i) => {
				if (!notes[i]) return draft;
				return bounded(
					write(
						index,
						"Make only the requested corrections. Return the full revised lesson with its matching worksheet. Preserve everything else.\n" +
							notes[i],
						true,
					),
					150,
				);
			}),
		);
		// Only fx edits Blood. Keep the last good project if a correction fails.
		const unresolved: { day: number; feedback: string }[] = [];
		const repairs = paths.flatMap((path, i) => {
			// Avoid a second coding pass when the first one never finished.
			if (coding[i]?.state !== "done") {
				unresolved.push({
					day: available[i]!.index + 1,
					feedback:
						"Stage authoring stopped early. Check for an incomplete presentation before teaching.",
				});
				return [];
			}
			const feedback = stageFixes
				.filter((c) => c.day === i + 1)
				.map((c) => c.feedback)
				.join("\n");
			return feedback ? [{ path, i, feedback }] : [];
		});
		if (repairs.length) {
			let backups: string[] = [];
			yield { stage: "repairing", count: repairs.length };
			try {
				backups = await Promise.all(
					repairs.map(({ path }) => preserve(ctx, path)),
				);
				const fixes = await runFx(
					ctx,
					repairs.map(({ path, i, feedback }) =>
						assignment({ ...drafts[i]!, ...revised[i] }, path, feedback),
					),
				);
				for (const [j, { path, i, feedback }] of repairs.entries()) {
					if (fixes[j]?.state !== "done" || (await inspect(ctx, path)).issue) {
						paths[i] = backups[j]!;
						unresolved.push({ day: available[i]!.index + 1, feedback });
					}
				}
			} catch {
				ctx.abortSignal?.throwIfAborted();
				for (const [j, { i, feedback }] of repairs.entries()) {
					if (backups[j]) paths[i] = backups[j]!;
					unresolved.push({ day: available[i]!.index + 1, feedback });
				}
			}
		}
		const pendingReview = available.flatMap(({ index }, i) => {
			const updated = revised[i];
			const feedback = updated
				? sheet && updated.worksheet
					? worksheetWarnings(updated.worksheet).join(" ")
					: ""
				: notes[i];
			return feedback ? [{ day: index + 1, feedback }] : [];
		});
		pendingReview.push(...unresolved);
		if (signedIn) yield { stage: "saving", count };
		const lessons = signedIn
			? await Promise.all(
					available.map(async ({ draft: original, index }, i) => {
						const draft = revised[i] || original;
						const saved = await save(
							ctx,
							i,
							paths[i],
							{
								...draft,
								worksheet: sheet ? draft.worksheet : null,
							},
							false,
							stage && !paths[i],
						);
						return missingDays.length
							? { ...saved, sequenceDay: index + 1 }
							: saved;
					}),
				)
			: drafts.map((draft, i) => revised[i] || draft);
		return {
			stage: "complete",
			count: lessons.length,
			coding,
			lessons,
			reviewed:
				result?.status === "completed" &&
				!pendingReview.length &&
				(!stage ||
					lessons.every((lesson) => "slides" in lesson && lesson.slides > 0)) &&
				lessons.every(
					(lesson) =>
						!("unverifiedSlides" in lesson) || !lesson.unverifiedSlides.length,
				),
			pendingReview,
			missingDays,
		};
	},
});
