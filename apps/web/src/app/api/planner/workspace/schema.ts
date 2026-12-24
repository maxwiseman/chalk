import { classKey, noteSchema } from "@lesson-planner/db/planner";
import { z } from "zod";
import {
	grades,
	lessonSchema,
	materialCounts,
	models,
	previousGlm,
	type Store,
	states,
	tokenPassModels,
} from "@/planner/data";

const id = z.string().min(1).max(512);
const state = z.string().refine((value) => Object.hasOwn(states, value));
const grade = z.enum(grades);
const standard = z.object({
	id,
	code: z.string(),
	text: z.string(),
	subject: z.string(),
	grades: z.array(z.string()),
	domain: z.string().optional(),
	source: z.string().refine((value) => /^https?:\/\//i.test(value)),
});
const syllabus = z.object({
	id,
	name: z.string(),
	text: z.string().max(60000),
	position: z.string().max(500),
});
const plan = lessonSchema.extend({
	counts: materialCounts.optional(),
	sequenceDay: z.number().int().min(1).max(5).optional(),
	id,
	state,
	grade,
	approved: z.boolean(),
	sample: z.boolean().optional(),
	preview: z.boolean().optional(),
});
const transcript = z.array(
	z.object({
		id,
		role: z.enum(["user", "assistant"]),
		text: z.string(),
		plans: z.array(id).optional(),
	}),
);
const savedModel = z
	.enum(Object.keys(models) as (keyof typeof models)[])
	.or(z.literal(previousGlm));
const chat = z.object({
	fxModel: z
		.enum(Object.keys(tokenPassModels) as (keyof typeof tokenPassModels)[])
		.or(z.literal(previousGlm))
		.optional(),
	id,
	model: savedModel.optional(),
	state,
	grade,
	title: z.string(),
	standards: z.array(standard),
	plans: z.array(plan),
	entries: transcript,
	transcript: transcript.optional(),
	sessionId: id.optional(),
	sample: z.boolean().optional(),
});
const course = z.object({
	id: classKey,
	name: z.string().min(1),
	grade,
	state,
	syllabus: syllabus.optional(),
	instructions: z.string(),
	duration: z.number().int().positive(),
	active: z.string(),
	draft: chat,
	chats: z.array(chat),
});
const workspace: z.ZodType<Store> = z
	.object({
		courses: z.array(course).min(1),
		current: classKey,
		profile: z.object({
			name: z.string(),
			notes: z.string(),
			model: savedModel,
		}),
		notes: z.record(z.string(), z.array(noteSchema)),
	})
	.refine(
		(s) =>
			s.courses.some((c) => c.id === s.current) &&
			new Set(s.courses.map((c) => c.id)).size === s.courses.length,
	);

export const saveSchema = z.object({
	version: z.number().int().nonnegative(),
	content: workspace,
});
