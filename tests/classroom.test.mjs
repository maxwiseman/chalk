import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
	cpSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { gunzipSync } from "node:zlib";
import { project, projectPath } from "../agent/lib/stage.ts";
import { Deck } from "../apps/web/public/stage/deck.js";
import { numberedPrompt } from "../apps/web/src/classroom/export.ts";
import { deckResponse, storeDeck } from "../packages/db/src/deck.ts";

const { strFromU8, unzipSync } = createRequire(
	new URL("../apps/web/package.json", import.meta.url),
)("fflate");

import { shift } from "../apps/web/src/classroom/client.ts";
import { documentBytes } from "../apps/web/src/classroom/export.ts";
import {
	safetyReply,
	studyContext,
	tutorInstructions,
} from "../apps/web/src/classroom/tutor.ts";
import { forStudents } from "../packages/db/src/materials.ts";

const room = {
	id: "room",
	name: "Math",
	grade: "5",
	code: "private-code",
	members: ["confidential"],
};
const plan = {
	id: "plan",
	title: "Halves",
	grade: "5",
	objective: "Make a half",
	standards: ["5.X"],
	assessment: "confidential-exit",
	support: "confidential-notes",
};
const sheet = {
	title: "One & two",
	directions: "Show your work",
	questions: [{ prompt: "1 < 2?", answer: "confidential-answer" }],
};
const slide = {
	title: "One whole",
	kind: "choice",
	choices: ["1", "2"],
	prompt: '"$3" or ${notCode}',
	parts: 4,
	correct: 1,
	reveal: "One part.",
};
test("publication, tutor and Word export exclude the answer key and teacher context", () => {
	const reader = forStudents("id", room, plan, {
		worksheet: sheet,
		program: { "deck.blood": "confidential-source" },
		stageIssue: "confidential-diagnostics",
		stage: {
			features: ["3D"],
			slides: [
				{
					key: "id",
					title: "What changes?",
					body: "Move the ruler",
					secret: "confidential",
				},
			],
		},
		slides: [{ ...slide, notes: "confidential-note" }],
	});
	for (const rendered of [
		JSON.stringify(reader),
		JSON.stringify(studyContext(reader)),
	]) {
		assert.doesNotMatch(rendered, /confidential|private-code/);
		assert.match(rendered, /Make a half/);
		assert.match(rendered, /Move the ruler/);
	}
	const files = unzipSync(documentBytes(reader.worksheet));
	const xml = strFromU8(files["word/document.xml"]);
	assert.match(xml, /1 &lt; 2/);
	assert.match(xml, /One &amp; two/);
	assert.doesNotMatch(xml, /confidential/);
});
test("project paths stay under the project and a saved deck can be restored without a live session", async () => {
	const restored = [];
	const sandbox = {
		run: async () => ({ exitCode: 0 }),
		writeFiles: async ({ files }) => restored.push(...files),
	};
	const example = readFileSync(
		new URL("../apps/web/public/stage/freefall.stage", import.meta.url),
	);
	const value = await storeDeck(example);
	const name = await project(
		sandbox,
		{ "scenes/drop.blood": "namespace chalk" },
		value,
	);
	assert(projectPath.safeParse(name).success);
	assert.equal(restored[0].path, name + "/deck/scenes/drop.blood");
	assert.equal(restored[0].content.toString(), "namespace chalk");
	assert(!projectPath.safeParse(name + "; command").success);
	await assert.rejects(
		project(sandbox, { "../out.blood": "namespace another" }),
	);
	const res = await deckResponse(value);
	assert.equal(res.headers.get("cache-control"), "private, no-store");
	assert.deepEqual(Buffer.from(await res.arrayBuffer()), example);
	const { wasm } = JSON.parse(gunzipSync(example));
	const legacy = await deckResponse(wasm);
	assert.equal(legacy.headers.get("content-type"), "application/wasm");
	assert(WebAssembly.validate(await legacy.arrayBuffer()));
});
test("grade band comes from the class, and high risk messages do not need a model", () => {
	assert.match(tutorInstructions("K"), /35 words/);
	assert.match(tutorInstructions("11"), /prerequisites/);
	assert.match(safetyReply("I am in danger"), /trusted adult/);
	assert.match(
		safetyReply("My phone number is 5555555555"),
		/personal details/,
	);
	assert.equal(safetyReply("How can I make a half?"), undefined);
});
test("calendar uses civil dates across weekends and year boundaries", () => {
	assert.equal(shift("2026-12-31", 1), "2027-01-01");
	assert.equal(shift("2026-03-08", -1), "2026-03-07");
});

test("a native Blood build plays through the Stage browser ABI", {
	skip: process.env.CHALK_TEST_BLOOD !== "1",
}, async (t) => {
	const cwd = mkdtempSync(join(tmpdir(), "chalk-native-"));
	t.after(() => rmSync(cwd, { recursive: true, force: true }));
	cpSync(new URL("../agent/sandbox/workspace/", import.meta.url), cwd, {
		recursive: true,
	});
	cpSync(
		new URL("./fixtures/freefall/deck/", import.meta.url),
		join(cwd, "deck"),
		{ recursive: true },
	);
	const build = () =>
		execFileSync(process.execPath, ["tools/build.mjs", "."], {
			cwd,
			stdio: "pipe",
		});
	build();
	const summary = JSON.parse(readFileSync(join(cwd, "report.json")));
	const bundle = JSON.parse(gunzipSync(readFileSync(join(cwd, "stage.gz"))));
	const slides = summary.slides;
	assert.deepEqual(
		slides.map((s) => s.key),
		["predict", "test", "explain"],
	);
	assert.deepEqual(summary.features.sort(), ["3D", "controls", "physics"]);
	assert(summary.sources["content.blood"].includes("g.simulation"));
	assert(!bundle.sources);
	const bytes = Buffer.from(bundle.wasm, "base64");
	const { instance } = await WebAssembly.instantiate(bytes, {});
	const deck = new Deck(instance, { layout: bundle.layout });
	const input = { ptr: [0, 0, 0, 0, 0], hits: 0, events: new Map() };
	for (let i = 0; i < slides.length; i++) {
		const frame = deck.frame(1 / 60, input, () => [100, 32]);
		assert.equal(frame.key, slides[i].key);
		assert.equal(frame.total, slides.length);
		assert.equal(frame.index, i);
		if (i === 1) assert(frame.ops.some(([op]) => op === 60));
		input.hits = 2;
	}
	const path = join(cwd, "deck/content.blood");
	writeFileSync(
		path,
		summary.sources["content.blood"].replace(
			"g.text(128.0, 104.0,",
			'g.image(stage.rect(100.0,100.0,100.0,100.0), "missing.png")\n    g.text(128.0, 104.0,',
		),
	);
	assert.throws(build, /Missing asset missing.png/);
});

test("worksheet labels appear once on screen, in Word and in print", () => {
	assert.equal(
		numberedPrompt("1. Predict the result.", 0),
		"1. Predict the result.",
	);
	assert.equal(numberedPrompt("Q2. Observe.", 1), "Q2. Observe.");
	assert.equal(numberedPrompt("3.5 divided by 2", 2), "3. 3.5 divided by 2");
	assert.equal(numberedPrompt("1/2 + 1/2", 3), "4. 1/2 + 1/2");
});
