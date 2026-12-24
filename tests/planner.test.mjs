import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import "./workflow-clock.mjs";
import { gunzipSync } from "node:zlib";
import { singlePeriod } from "../agent/lib/period.ts";
import {
	chooseFxModel,
	chooseModel,
	defaultModel,
	lessonSchema,
	models,
} from "../agent/lib/planning.ts";
import draft from "../agent/tools/draft_lessons.ts";
import { minutes, states } from "../apps/web/src/planner/data.ts";
import {
	chatPath,
	sameWorkspaceContent,
} from "../apps/web/src/planner/navigation.ts";
import {
	initialStore,
	newCourse,
	preview,
} from "../apps/web/src/planner/preview.ts";

test("a model request must match an allowlisted gateway ID", () => {
	assert.equal(chooseModel("openai/gpt-5.4-mini"), "openai/gpt-5.4-mini");
	assert.equal(chooseModel("zai/glm-5.4"), "zai/glm-5.4");
	assert.equal(chooseModel("zai/glm-5.3"), "zai/glm-5.4");
	assert.equal(Object.hasOwn(models, "zai/glm-5.3"), false);
	assert.equal(chooseModel("zai/glm-5.3-flash"), "zai/glm-5.3-flash");
	assert.equal(
		chooseModel("deepseek/deepseek-v4.1-flash-1214"),
		"deepseek/deepseek-v4.1-flash-1214",
	);
	for (const value of [null, "", "unlisted", "constructor", "toString"]) {
		assert.equal(chooseModel(value), defaultModel);
	}
});

test("fx follows GLM 5.4 with native vision unless explicitly overridden", () => {
	const flash = "zai/glm-5.3-flash";
	const kimi = "moonshotai/kimi-k3.1-pro";
	assert.equal(chooseModel(kimi), kimi);
	assert.equal(chooseFxModel(flash, kimi), kimi);
	assert.equal(chooseFxModel(kimi, undefined), kimi);
	const deep = "deepseek/deepseek-v4.1-flash-1214";
	const glm = "zai/glm-5.4";
	assert.equal(chooseFxModel(glm, undefined), glm);
	assert.equal(chooseFxModel("zai/glm-5.3", undefined), glm);
	assert.equal(chooseFxModel(flash, "zai/glm-5.3"), glm);
	assert.equal(chooseFxModel(glm, flash), flash);
	assert.equal(chooseFxModel(deep, flash), flash);
	assert.equal(chooseFxModel(flash, deep), deep);
	for (const id of [undefined, "toString", "unlisted", defaultModel]) {
		assert.equal(chooseFxModel(flash, id), flash);
	}
});

test("standards files exist in every jurisdiction, with TN and GA lookup examples", () => {
	assert.equal(Object.keys(states).length, 51);
	for (const state of Object.keys(states)) {
		const file = new URL(
			`../apps/web/public/standards/${state}.json.gz`,
			import.meta.url,
		);
		const rows = JSON.parse(gunzipSync(readFileSync(file)));
		assert.ok(rows.length > 0);
		assert.equal(new Set(rows.map((row) => row.id)).size, rows.length);
		const code = { tn: "4.NF.A.1", ga: "4.NR.4.1" }[state];
		if (code)
			assert.ok(
				rows.some(
					(row) =>
						row.code === code &&
						row.grades.includes("4") &&
						row.subject === "Mathematics",
				),
			);
	}
});

test("new classrooms start with their own grade, state and empty chats", () => {
	const teacher = initialStore("Teacher", false);
	const course = newCourse("cls-science", "Science", "4", "ga");
	assert.deepEqual(teacher.courses[0].chats, []);
	const { plans } = preview(
		"Plan a week of 35-minute lessons on fractions",
		course,
		course.draft,
		"sample",
	);
	assert.equal(plans.length, 5);
	for (const day of plans) {
		assert.equal(day.grade, "4");
		assert.equal(day.state, "ga");
		assert.equal(minutes(lessonSchema.parse(day)), 35);
		assert.equal(day.approved, false);
	}
});

test("Eve coordinates parallel writers, a whole-sequence review and a targeted revision", async () => {
	const days = ["Model", "Explain", "Transfer"];
	const sent = [];
	const signal = new AbortController().signal;
	const ctx = {
		abortSignal: signal,
		session: { auth: { current: null } },
		agent(name) {
			const writer = sent.length;
			if (name === "teacher") sent.push([]);
			return {
				async send(message, options) {
					assert.equal(options.signal, signal);
					if (name === "reviewer") {
						assert.deepEqual(
							JSON.parse(message).drafts.map((item) => item.title),
							days,
						);
						return {
							result: async () => ({
								status: "completed",
								data: {
									corrections: [{ day: 2, feedback: "Add a worked example." }],
								},
							}),
						};
					}
					sent[writer].push(message);
					return {
						result: async () => {
							// All writers must have been started before the first result is consumed.
							assert.ok(sent.every((messages) => messages.length));
							return {
								status: "completed",
								data: {
									title:
										days[writer] + (sent[writer].length > 1 ? " revised" : ""),
								},
							};
						},
					};
				},
			};
		},
	};
	const run = draft.execute({ brief: "5th grade", days }, ctx);
	for (const stage of ["drafting", "reviewing", "revising"])
		assert.equal((await run.next()).value.stage, stage);
	const result = await run.next();
	assert.equal(result.done, true);
	assert.deepEqual(
		result.value.lessons.map((plan) => plan.title),
		["Model", "Explain revised", "Transfer"],
	);
	assert.deepEqual(
		sent.map((row) => row.length),
		[1, 2, 1],
	);
	assert.match(sent[1][1], /worked example/);
	assert.equal(
		draft.inputSchema.safeParse({
			brief: "Grade 5",
			days: Array(6).fill("Day"),
		}).success,
		false,
	);
});

test("one period with three steps produces one lesson, with pacing corrections returned to its writer", async () => {
	const period = singlePeriod(
		"Plan one short 15-minute lesson on 1/2 + 1/3 using paper strips. Be concise. Use 3 steps.",
	);
	assert.deepEqual(period, { minutes: 15, steps: 3 });
	assert.equal(singlePeriod("Plan a week with one lesson per day."), undefined);
	assert.equal(
		singlePeriod("Plan two 15-minute lessons with 3 steps each."),
		undefined,
	);
	let writers = 0;
	const requests = [];
	const ctx = {
		session: {
			auth: { current: { attributes: { period: JSON.stringify(period) } } },
		},
		agent(name) {
			if (name === "teacher") writers++;
			return {
				async send(message) {
					if (name === "teacher") requests.push(message);
					const steps = requests.length === 1 ? [10] : [5, 6, 4];
					return {
						result: async () => ({
							status: "completed",
							data:
								name === "teacher"
									? { steps: steps.map((minutes) => ({ minutes })) }
									: { corrections: [] },
						}),
					};
				},
			};
		},
	};
	const run = draft.execute(
		{ brief: "Adding fractions", days: ["Model", "Rename", "Check"] },
		ctx,
	);
	let out = await run.next();
	while (!out.done) out = await run.next();
	assert.equal(writers, 1);
	assert.equal(out.value.lessons.length, 1);
	assert.equal(minutes(out.value.lessons[0]), 15);
	assert.match(requests[1], /15 minutes/);
	assert.match(requests[1], /3 timed steps/);
});

test("viewing another class or chat is tab local, while edits and new lessons still save", () => {
	const saved = initialStore("Teacher", true);
	const original = saved.courses[0];
	const routed = {
		...saved,
		current: "cls-another",
		courses: [
			{ ...original, active: "different-chat" },
			...saved.courses.slice(1),
		],
	};
	assert(sameWorkspaceContent(saved, routed));
	assert(!sameWorkspaceContent(undefined, saved));
	for (const updates of [
		{ name: "New title" },
		{ grade: "2" },
		{ syllabus: { name: "New course" } },
		{ chats: [...original.chats] },
		{ draft: { ...original.draft, id: "new" } },
	]) {
		const changed = {
			...routed,
			courses: [
				{ ...routed.courses[0], ...updates },
				...routed.courses.slice(1),
			],
		};
		assert(!sameWorkspaceContent(saved, changed));
		assert(!sameWorkspaceContent(changed, saved));
	}
	assert(
		!sameWorkspaceContent(saved, {
			...routed,
			profile: { ...routed.profile, name: "Updated" },
		}),
	);
	assert(
		!sameWorkspaceContent(saved, {
			...routed,
			courses: [...routed.courses, newCourse("cls-new", "New", "3", "tn")],
		}),
	);
	assert.equal(
		chatPath("cls-main", "lesson&two#3"),
		"/?class=cls-main&chat=lesson%26two%233",
	);
	assert.equal(chatPath("cls-main"), "/?class=cls-main");
});
