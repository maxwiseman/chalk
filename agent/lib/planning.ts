import { z } from "zod";

export const openAIModels = {
	"openai/gpt-6.2-sol": "GPT-6.2 Sol",
	"openai/gpt-6.2-astra": "GPT-6.2 Astra",
	"openai/gpt-5.4-mini": "GPT-5.4 mini",
} as const;
// Eligibility does not imply that this deployment has a subscription or
// remaining allowance. Gateway handles provider selection and billing.
export const tokenPassModels = {
	"moonshotai/kimi-k3.1-pro": "Kimi K3.1 Pro",
	"zai/glm-5.4": "GLM 5.4",
	"zai/glm-5.3-flash": "GLM 5.3 Flash",
	"deepseek/deepseek-v4.1-flash-1214": "DeepSeek V4.1 Flash",
} as const;
export const models = { ...openAIModels, ...tokenPassModels };
export type Model = keyof typeof models;
export const defaultModel: Model = "openai/gpt-6.2-sol";

// Retain historical attribution in saved comparisons, but route new turns
// from old workspaces and clients to the current model, never the default.
export const previousGlm = "zai/glm-5.3";
export function chooseModel(id: unknown): Model {
	if (id === previousGlm) return "zai/glm-5.4";
	return typeof id === "string" && Object.hasOwn(models, id)
		? (id as Model)
		: defaultModel;
}

export function tokenPassSelection(id: unknown) {
	if (id === previousGlm) return "zai/glm-5.4" as const;
	return typeof id === "string" && Object.hasOwn(tokenPassModels, id)
		? (id as keyof typeof tokenPassModels)
		: undefined;
}

export function chooseFxModel(planner: unknown, override: unknown): Model {
	return tokenPassSelection(override) ?? chooseModel(planner);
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

export const materialCounts = z.object({
	slides: z.number().int().min(0).max(64),
	questions: z.number().int().min(0).max(16),
	version: z.number().int().positive(),
});
export type MaterialCounts = z.infer<typeof materialCounts>;
