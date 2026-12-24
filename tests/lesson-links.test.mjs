import assert from "node:assert/strict";
import test from "node:test";
import {
	examplePlan,
	exampleResources,
} from "../apps/web/src/planner/example-resources.ts";
import { lessonLinks } from "../apps/web/src/planner/lesson-links.ts";

const { stage, worksheet } = exampleResources(examplePlan).draft;
const parse = (text) =>
	lessonLinks(text, stage.slides, worksheet.questions.length);
test("plan references point to existing slides and worksheet questions without altering the prose", () => {
	const text = examplePlan.steps[1].detail;
	const parts = parse(text);
	assert.equal(parts.map((part) => part.text).join(""), text);
	assert.deepEqual(
		parts.flatMap((part) => part.link ?? []),
		[
			{ tab: "stage", index: 1 },
			{ tab: "worksheet", index: 1 },
		],
	);
	assert.deepEqual(
		parse("Show slide 2 for Q3 and question #4.").flatMap(
			(part) => part.link ?? [],
		),
		[
			{ tab: "stage", index: 1 },
			{ tab: "worksheet", index: 2 },
			{ tab: "worksheet", index: 3 },
		],
	);
});
test("single quoted titles can include punctuation and contractions don't hide other links", () => {
	const text =
		"Don't reveal Q1 until you've shown ‘Make a prediction’ and 'Connect back to the vacuum.'";
	const parts = lessonLinks(
		text,
		[{ title: "Connect back to the vacuum" }, { title: "Make a prediction" }],
		1,
	);
	assert.deepEqual(
		parts.flatMap((p) => p.link ?? []),
		[
			{ tab: "worksheet", index: 0 },
			{ tab: "stage", index: 1 },
			{ tab: "stage", index: 0 },
		],
	);
	assert.equal(parts.map((p) => p.text).join(""), text);
});
test("missing, ambiguous, fractional or out-of-range references stay plain text", () => {
	const text =
		"Ask “Will they fall?” then show Slide 0, Slides 99, Q1/4, question 2.5 and Q5.";
	assert.deepEqual(parse(text), [{ text }]);
	const label = 'Show "Same".';
	assert.deepEqual(
		lessonLinks(label, [{ title: "Same" }, { title: "Same" }], 0),
		[{ text: label }],
	);
});
