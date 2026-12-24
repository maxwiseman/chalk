import assert from "node:assert/strict";
import test from "node:test";
import { neonConfig } from "@neondatabase/serverless";
import draft from "../agent/tools/draft_lessons.ts";
import {
	examplePlan,
	exampleResources,
} from "../apps/web/src/planner/example-resources.ts";
import { worksheetWarnings } from "../packages/db/src/practice.ts";
import { elapse, pending } from "./workflow-clock.mjs";

const example = exampleResources(examplePlan);
const form = {
	...examplePlan,
	date: null,
	recap: example.draft.recap,
	worksheet: example.draft.worksheet,
};
const brief = "Grade 5, introduce free fall.";
const days = ["Watch two balls.", "Compare falling sheets of paper."];
const reply = (data) => ({
	result: async () => ({ status: "completed", data }),
});

// Exercise the same workflow and SQL writes with in-memory transport, a
// deterministic clock, and a sandbox whose second deck fails to compile.
test("lesson and practice survive an fx failure and the coding brief excludes the key", async (t) => {
	elapse(3000);
	const prior = {
		db: process.env.DATABASE_URL,
		token: process.env.AI_GATEWAY_API_KEY,
		fetch: neonConfig.fetchFunction,
	};
	t.after(() => {
		if (prior.db === undefined) delete process.env.DATABASE_URL;
		else process.env.DATABASE_URL = prior.db;
		if (prior.token === undefined) delete process.env.AI_GATEWAY_API_KEY;
		else process.env.AI_GATEWAY_API_KEY = prior.token;
		neonConfig.fetchFunction = prior.fetch;
	});
	process.env.DATABASE_URL = "postgres://mock:mock@db.invalid/chalk";
	process.env.AI_GATEWAY_API_KEY = "mock-firewall-key";
	const writes = [];
	neonConfig.fetchFunction = async (_url, { body }) => {
		const { query, params } = JSON.parse(body);
		const workspace = {
			courses: [{ id: "cls-main", name: "Class", grade: "5" }],
		};
		const field = query.includes("planner_workspace")
			? "content"
			: query.includes("learner")
				? "learner"
				: "id";
		if (query.includes("INSERT INTO chalk_resource"))
			writes.push(JSON.parse(params[3]));
		return Response.json({
			fields: [{ name: field, dataTypeID: field === "content" ? 3802 : 25 }],
			rows: [[field === "content" ? JSON.stringify(workspace) : "fake"]],
		});
	};
	const paths = [];
	const jobs = [];
	const policies = [];
	const launches = [];
	const fake = {
		async run({ command }) {
			if (command.includes("mkdir -p"))
				paths.push(command.match(/projects\/[a-f0-9-]+/)[0]);
			if (command.includes("tools/build.mjs") && command.endsWith(paths[1]))
				return { exitCode: 1, stderr: "bad draw" };
			return { exitCode: 0 };
		},
		async setNetworkPolicy(policy, options) {
			policies.push([policy, options]);
		},
		async writeFiles({ files }) {
			for (const f of files)
				if (f.path.endsWith(".json"))
					jobs.push(JSON.parse(f.content.toString()));
		},
		async spawn({ command }) {
			launches.push({ command, saved: writes.length });
		},
		async readBinaryFile() {
			return Uint8Array.of(31, 139, 10);
		},
		async readTextFile({ path }) {
			if (path.endsWith("status.json"))
				return JSON.stringify({
					state: path.startsWith(paths[0]) ? "done" : "timeout",
					seconds: 45,
					builds: 1,
					errors: 0,
					renders: 1,
				});
			if (path.endsWith("report.json"))
				return JSON.stringify({
					sources: { "deck.blood": "private source" },
					...example.draft.stage,
				});
			return null;
		},
	};
	let review;
	const ctx = {
		session: {
			id: "qa",
			auth: {
				current: {
					attributes: {
						owner: "test",
						classId: "cls-main",
						model: "deepseek/deepseek-v4.1-flash-1214",
						fxModel: "zai/glm-5.3-flash",
					},
				},
			},
		},
		callId: "turn",
		getSandbox: async () => fake,
		agent(name) {
			return {
				send: async (message, options) => {
					if (name === "reviewer") {
						review = JSON.parse(message);
						return reply({
							corrections: [],
							stageFixes: [{ day: 2, feedback: "Retry timed-out deck." }],
						});
					}
					assert.match(message, /Design the presentation for fx/);
					const presentation = {
						audience: "Grade five, common misconception",
						experience: "Drop both together",
						scenes: [{ title: "One drop", action: "Predict, drop and reset" }],
						checks: "Same landing time",
					};
					return reply(options.outputSchema.parse({ ...form, presentation }));
				},
			};
		},
	};
	const flow = draft.execute(draft.inputSchema.parse({ brief, days }), ctx);
	const stages = [];
	let r = await flow.next();
	while (!r.done) {
		stages.push(r.value.stage);
		r = await flow.next();
	}
	assert.deepEqual(stages, [
		"drafting",
		"preparing",
		"coding",
		"checking",
		"reviewing",
		"saving",
	]);
	assert.equal(launches.length, 2);
	assert.equal(writes.length, 4);
	assert(
		writes
			.slice(0, 2)
			.every((d) => d._pending.provisional && d.worksheet && !d.stage),
	);
	assert(writes.slice(2).every((d) => !d._pending.provisional && d.worksheet));
	assert.equal(new Set(paths).size, 2);
	assert.equal(review.presentations[0].project, paths[0]);
	assert.match(review.presentations[1].issue, /bad draw/);
	assert.equal(jobs.length, 2);
	for (const [i, job] of jobs.entries()) {
		assert.equal(job.model, "zai/glm-5.3-flash");
		assert(job.brief.includes(paths[i]) && !job.brief.includes(paths[1 - i]));
		assert.match(job.brief, /Same landing time/);
		assert(!job.brief.includes(form.worksheet.questions[0].answer));
		assert(!job.brief.includes("mock-firewall-key"));
		assert.equal(launches[i].saved, 2);
	}
	assert.deepEqual(policies.at(-1), ["deny-all", { persist: false }]);
	assert.equal(r.value.lessons.length, 2);
	assert.equal(r.value.reviewed, false);
	assert(r.value.lessons[0].slides > 0);
	assert.equal(r.value.lessons[1].slides, 0);
	assert(r.value.lessons[1].questions > 0);
	assert(r.value.lessons[1].stageIssue);
	assert.equal(r.value.pendingReview[0].day, 2);
	assert.match(r.value.pendingReview[0].feedback, /stopped early/);
	assert(!("presentation" in r.value.lessons[0]));
});

test("a stalled correction returns the first draft and explains what still needs review", async () => {
	elapse(150000);
	let count = 0;
	const flow = draft.execute(
		{ brief, days: [days[0]], omit: "both" },
		{
			session: { auth: {} },
			agent(name) {
				return {
					send: async () => {
						if (name === "reviewer")
							return reply({
								corrections: [
									{ day: 1, feedback: "Clarify the release height." },
								],
							});
						if (count++) return { result: pending };
						return reply(form);
					},
				};
			},
		},
	);
	let result = await flow.next();
	while (!result.done) result = await flow.next();
	assert.equal(count, 2);
	assert.equal(result.value.reviewed, false);
	assert.equal(result.value.lessons.length, 1);
	assert.deepEqual(result.value.lessons[0], form);
	assert.equal(
		result.value.pendingReview[0].feedback,
		"Clarify the release height.",
	);
});

test("a stalled lesson writer returns a missing day before fx starts", async () => {
	elapse(420000);
	const flow = draft.execute(
		{ brief, days: [days[0]], omit: "neither" },
		{
			session: { auth: { current: { attributes: { owner: "test" } } } },
			getSandbox: async () => ({ run: async () => ({ exitCode: 0 }) }),
			agent: () => ({ send: async () => ({ result: pending }) }),
		},
	);
	let result = await flow.next();
	while (!result.done) result = await flow.next();
	assert.deepEqual(result.value.missingDays, [1]);
	assert.equal(result.value.reviewed, false);
	assert.deepEqual(result.value.lessons, []);
});

test("a failed day leaves the rest of the sequence available in order", async () => {
	let day = 0;
	const flow = draft.execute(
		{ brief, days, omit: "both" },
		{
			session: { auth: {} },
			agent(name) {
				return {
					send: async () => {
						if (name === "reviewer") return reply({ corrections: [] });
						if (!day++) return { result: async () => ({ status: "failed" }) };
						return reply(form);
					},
				};
			},
		},
	);
	let result = await flow.next();
	while (!result.done) result = await flow.next();
	assert.deepEqual(result.value.missingDays, [1]);
	assert.deepEqual(result.value.lessons, [form]);
});

test("a teacher can explicitly opt out of both materials without opening the sandbox", async () => {
	let called = false;
	const flow = draft.execute(
		{ brief, days: [days[0]], omit: "both" },
		{
			session: { auth: { current: { attributes: { owner: "test" } } } },
			getSandbox: async () => {
				throw Error("unnecessary sandbox");
			},
			agent(name) {
				return {
					send: async (message, options) => {
						if (name === "reviewer") return reply({ corrections: [] });
						assert.match(message, /No Stage deck/);
						assert.match(message, /Return no worksheet/);
						called = true;
						return reply(
							options.outputSchema.parse({ ...form, worksheet: null }),
						);
					},
				};
			},
		},
	);
	for await (const event of flow) if (event.stage === "saving") break;
	assert(called);
});

test("the print review catches invalid missing numbers and absent diagrams", () => {
	const warnings = worksheetWarnings({
		questions: [
			{ prompt: "Fill in the missing number: 4/8 = ___/2", answer: "2" },
			{ prompt: "2 / ___ = 3 / 6.", answer: "4" },
			{ prompt: "Draw a tick on the number line from 0 to 1 shown below." },
			{ prompt: "Shade 2/4 = 1/2. How many halves?", answer: "1" },
			{ prompt: "1/3 = 2/___", answer: "5." },
			{ prompt: "1/2 = ___/4", answer: "2" },
			{ prompt: "1 1/2 = ___/4", answer: "6" },
		],
	});
	assert.equal(warnings.length, 3);
	assert.match(warnings[0], /Question 1.*fractions equal/);
	assert.match(warnings[1], /Question 3.*visual/);
	assert.match(warnings[2], /Question 5.*fractions equal/);
});

test("a passing model review still sends broken worksheet items back to their writer", async () => {
	const questions = [
		{ prompt: "Q1. Shade the [bar cut into 3 parts].", answer: "One third." },
		{ prompt: "2. Shade the [bar cut into 3 parts].", answer: "Two thirds." },
	];
	assert.deepEqual(
		worksheetWarnings({
			questions: [
				{ prompt: "Draw a bar and divide it into thirds." },
				{ prompt: "Calculate [3 + 4] × 2." },
			],
		}),
		[],
	);
	const incomplete = { ...form, worksheet: { ...form.worksheet, questions } };
	let count = 0;
	const flow = draft.execute(
		{ brief, days: [days[0]], omit: "stage" },
		{
			session: {
				auth: {
					current: { attributes: { owner: "teacher", classId: "cls-room" } },
				},
			},
			agent(name) {
				return {
					send: async (message) => {
						if (name === "reviewer") return reply({ corrections: [] });
						if (count++) {
							assert.match(message, /Question 2 repeats question 1/);
							assert.match(message, /image in brackets/);
							return reply(form);
						}
						return reply(incomplete);
					},
				};
			},
		},
	);
	const stages = [];
	for (;;) {
		const step = await flow.next();
		assert(!step.done);
		stages.push(step.value.stage);
		if (step.value.stage === "saving") break;
	}
	await flow.return();
	assert(stages.includes("revising"));
	assert.equal(count, 2);
});
