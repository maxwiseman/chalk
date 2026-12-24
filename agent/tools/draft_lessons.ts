import { defineWorkflowTool } from "eve/tools";
import { z } from "zod";
import { lessonSchema } from "../lib/planning";

const reviewSchema = z.object({
	corrections: z.array(
		z.object({ day: z.number().int().positive(), feedback: z.string() }),
	),
});

export default defineWorkflowTool({
	description:
		"Create or revise complete lesson plans. Each days entry produces a separate lesson card. For ONE lesson supply ONE entry, even when it has many steps.",
	inputSchema: z.object({
		brief: z
			.string()
			.min(1)
			.describe(
				"Include audience, time per class, any requested step count and all within-lesson activities.",
			),
		days: z
			.array(z.string().min(1))
			.min(1)
			.max(5)
			.describe(
				"One goal and full duration per separate class meeting. Use one item for a single lesson. Use five for a five-day week.",
			),
	}),
	async *execute({ brief, days: requestedDays }, ctx) {
		"use workflow";
		const constraint = ctx.session.auth.current?.attributes.period;
		const period: { minutes: number; steps: number } | undefined =
			typeof constraint === "string" ? JSON.parse(constraint) : undefined;
		// Coalesce activities before starting any writers, even if the model
		// accidentally split one lesson into several mini-lessons.
		const days = period ? [requestedDays.join(" then ")] : requestedDays;
		if (period) {
			brief += "\nThese activities belong in ONE class meeting.";
			if (period.minutes)
				brief += " Total time: " + period.minutes + " minutes.";
			if (period.steps)
				brief +=
					" Exactly " + period.steps + " timed steps, including assessment.";
		}
		const writers = days.map(() => ctx.agent("teacher"));
		const sequence = JSON.stringify({ brief, days });
		async function write(index: number, message: string) {
			const writer = writers[index];
			if (!writer) throw new Error("Missing lesson writer");
			const request = await writer.send(message, {
				outputSchema: lessonSchema,
				signal: ctx.abortSignal,
			});
			const response = await request.result();
			if (response.status !== "completed" || !response.data)
				throw new Error("Lesson drafting did not complete.");
			return response.data;
		}

		yield { stage: "drafting", count: days.length };
		const drafts = await Promise.all(
			days.map((_, i) =>
				write(
					i,
					sequence +
						(days.length === 1
							? "\nWrite the entire single lesson."
							: "\nWrite only day " + (i + 1)),
				),
			),
		);
		yield { stage: "reviewing", count: days.length };
		const review = await ctx
			.agent("reviewer")
			.send(JSON.stringify({ brief, days, drafts }), {
				outputSchema: reviewSchema,
				signal: ctx.abortSignal,
			});
		const result = await review.result();
		if (result.status !== "completed" || !result.data)
			throw new Error("The lesson review did not complete.");
		const corrections = [...result.data.corrections];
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
		if (corrections.length > 0)
			yield {
				stage: "revising",
				count: new Set(corrections.map((c) => c.day)).size,
			};
		const lessons = await Promise.all(
			drafts.map((draft, i) => {
				const notes = corrections
					.filter((c) => c.day === i + 1)
					.map((c) => c.feedback);
				return notes.length
					? write(
							i,
							"Revise your draft to address the review. " + notes.join("\n"),
						)
					: draft;
			}),
		);
		return { stage: "complete", count: lessons.length, lessons };
	},
});
