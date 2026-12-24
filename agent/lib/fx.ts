import { randomUUID } from "node:crypto";
import { getVercelOidcToken } from "@vercel/oidc";
import type { WorkflowStepToolContext } from "eve/tools";
import { sleep } from "eve/workflow";
import { z } from "zod";
import { environment } from "../sandbox/sandbox";
import { instructions } from "./fx-prompt";
import { chooseFxModel } from "./planning";
import { projectPath } from "./stage";

export const direction = z.object({
	audience: z
		.string()
		.trim()
		.min(1)
		.max(800)
		.describe(
			"Grade, prior knowledge, misconception and accessibility needs. No names.",
		),
	experience: z
		.string()
		.trim()
		.min(1)
		.max(1800)
		.describe(
			"Concrete visual story, teacher's requested style, and what learners will notice or manipulate.",
		),
	scenes: z
		.array(
			z.object({
				title: z
					.string()
					.trim()
					.min(1)
					.max(200)
					.describe("Exact slide title used in the plan."),
				action: z
					.string()
					.trim()
					.min(1)
					.max(1100)
					.describe(
						"Student prediction, visual change or control, worked values, timing and corresponding practice prompt.",
					),
			}),
		)
		.min(1)
		.max(64),
	checks: z
		.string()
		.trim()
		.min(1)
		.max(1400)
		.describe(
			"Observable acceptance criteria, reset behavior and factual or mathematical invariants.",
		),
});
export type Direction = z.infer<typeof direction>;
export type Assignment = { project: string; spec: string };
type Job = { project: string; id: string };
const progress = z.object({
	state: z.enum(["running", "stopping", "done", "timeout", "failed", "auth"]),
	seconds: z.number().nonnegative(),
	builds: z.number().nonnegative(),
	errors: z.number().nonnegative(),
	renders: z.number().nonnegative(),
	steps: z.number().optional(),
	reads: z.number().optional(),
	images: z.number().optional(),
});
type Report = z.infer<typeof progress>;

async function setup(ctx: WorkflowStepToolContext, assignments: Assignment[]) {
	"use step";
	const sandbox = await ctx.getSandbox(environment);
	const jobs = assignments.map((a) => ({
		project: projectPath.parse(a.project),
		id: randomUUID(),
	}));
	const attrs = ctx.session.auth.current?.attributes;
	const model = chooseFxModel(attrs?.model, attrs?.fxModel);
	await sandbox.writeFiles({
		files: jobs.map(({ project, id }, i) => ({
			path: `${project}/fx-${id}.json`,
			content: Buffer.from(
				JSON.stringify({ model, brief: instructions(assignments[i]!) }),
			),
		})),
	});
	return { jobs, model };
}

// A single lease covers all parallel projects in this sandbox. Never pass
// credentials to processes, prompts, step outputs or persisted VM settings.
async function launch(ctx: WorkflowStepToolContext, jobs: Job[]) {
	"use step";
	const sandbox = await ctx.getSandbox(environment);
	const token = process.env.AI_GATEWAY_API_KEY || (await getVercelOidcToken());
	await sandbox.setNetworkPolicy(
		{
			allow: {
				"ai-gateway.vercel.sh": [
					{ transform: [{ headers: { authorization: `Bearer ${token}` } }] },
				],
			},
		},
		{ persist: false },
	);
	await Promise.all(
		jobs.map(async ({ project, id }) => {
			await sandbox.spawn({
				command: `node tools/fx.mjs ${project} ${id} </dev/null >/dev/null 2>&1`,
			});
		}),
	);
}
async function poll(ctx: WorkflowStepToolContext, jobs: Job[]) {
	"use step";
	const sandbox = await ctx.getSandbox();
	return Promise.all(
		jobs.map(async ({ project, id }) => {
			const raw = await sandbox.readTextFile({
				path: `${project}/fx-${id}/status.json`,
			});
			return raw ? progress.parse(JSON.parse(raw)) : null;
		}),
	);
}
async function finish(ctx: WorkflowStepToolContext, jobs: Job[]) {
	"use step";
	const sandbox = await ctx.getSandbox(environment);
	await sandbox.setNetworkPolicy("deny-all", { persist: false });
	await sandbox.writeFiles({
		files: jobs.map(({ project, id }) => ({
			path: `${project}/fx-${id}/stop`,
			content: Buffer.from("stop"),
		})),
	});
}
export async function runFx(
	ctx: WorkflowStepToolContext,
	assignments: Assignment[],
) {
	if (!assignments.length) return [];
	let jobs: Job[] = [];
	let model: string | undefined;
	let reports: (Report | null)[] = [];
	try {
		({ jobs, model } = await setup(ctx, assignments));
		await launch(ctx, jobs);
		for (let i = 0; i < 62; i++) {
			await sleep(i === 0 ? 3000 : 12000);
			reports = await poll(ctx, jobs);
			if (
				reports.every((r) =>
					r ? r.state !== "running" && r.state !== "stopping" : i > 2,
				)
			)
				break;
		}
	} catch {
		ctx.abortSignal?.throwIfAborted();
	} finally {
		if (jobs.length) await finish(ctx, jobs);
	}
	return assignments.map((_, i) => ({
		model,
		...(reports[i] ?? { state: "unavailable" as const }),
	}));
}
