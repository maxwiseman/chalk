import { z } from "zod";

export const models = {
	"openai/gpt-6.2-sol": "GPT-6.2 Sol",
	"openai/gpt-6.2-astra": "GPT-6.2 Astra",
	"openai/gpt-5.4-mini": "GPT-5.4 mini",
} as const;
export type Model = keyof typeof models;
export const defaultModel: Model = "openai/gpt-6.2-sol";

export function chooseModel(id: unknown): Model {
	return typeof id === "string" && Object.hasOwn(models, id)
		? (id as Model)
		: defaultModel;
}

export const lessonSchema = z.object({
	title: z.string().min(1),
	objective: z
		.string()
		.describe(
			"A single observable student performance with a success criterion",
		),
	prior: z
		.string()
		.describe(
			"What students likely know, a quick diagnostic, and what to do if missing",
		),
	approach: z
		.string()
		.describe("Why this representation and sequence make sense at this age"),
	materials: z.array(z.string()),
	steps: z
		.array(
			z.object({
				title: z.string(),
				minutes: z.number().int().positive(),
				detail: z
					.string()
					.describe(
						"Specific teacher moves, prompts, worked examples, expected student responses and checks",
					),
			}),
		)
		.min(1),
	support: z
		.string()
		.describe("A scaffold tied to a likely misconception and an extension"),
	assessment: z
		.string()
		.describe(
			"Exact exit question, expected answer or rubric, next step if missed",
		),
	standards: z
		.array(z.string())
		.describe(
			"Only relevant codes from the provided standards, otherwise empty",
		),
});
export type Lesson = z.infer<typeof lessonSchema>;
