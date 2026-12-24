import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import {
	cpSync,
	existsSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { gunzipSync } from "node:zlib";
import preview, { references } from "../agent/lib/preview.ts";
import { bundle, compile } from "../agent/lib/stage.ts";

const seed = new URL("../agent/sandbox/workspace/", import.meta.url);
const read = (path) => readFileSync(new URL(path, seed));
test("new projects have no house style and the sandbox plays the current classroom renderer", () => {
	const frame = read("deck/deck.blood").toString();
	assert(!frame.includes("g.background"));
	assert(!existsSync(new URL("deck/content.blood", seed)));
	const player = JSON.parse(gunzipSync(read("tools/preview/player.pack")));
	for (const [key, b64] of Object.entries(player)) {
		assert.deepEqual(
			Buffer.from(b64, "base64"),
			readFileSync(new URL("../apps/web/public/stage/" + key, import.meta.url)),
			key + " drifted. Run node scripts/stage/pack-player.mjs",
		);
	}
});
test("the full reference programs have source, working modules and model-facing gallery images", async () => {
	const result = await preview.execute(
		{ target: "gallery" },
		{
			session: { auth: { current: { attributes: { model: "zai/glm-5.4" } } } },
			getSandbox: async () => ({ readBinaryFile: ({ path }) => read(path) }),
		},
	);
	const parts = preview.toModelOutput(result).value;
	assert.equal(parts.length, 12);
	for (const [i, name] of references.entries()) {
		const program = JSON.parse(
			gunzipSync(read("references/" + name + ".stage")),
		);
		assert.equal(parts[i * 2].text, name);
		assert.equal(parts[i * 2 + 1].type, "file");
		assert.equal(parts[i * 2 + 1].mediaType, "image/jpeg");
		assert(program.sources["order.blood"].includes("namespace " + name));
		assert(WebAssembly.validate(Buffer.from(program.wasm, "base64")));
	}
	assert(
		!preview.inputSchema.safeParse({ target: "projects/../../other" }).success,
	);
	assert(
		!preview.inputSchema.safeParse({ target: "inertia", count: 200 }).success,
	);
});
test("Eve can see a running 3D experiment, exercise a control and detect unseen changes", {
	skip: process.env.CHALK_TEST_CHROME !== "1",
}, async (t) => {
	const cwd = mkdtempSync(join(tmpdir(), "chalk-render-"));
	t.after(() => rmSync(cwd, { force: true, recursive: true }));
	cpSync(seed, cwd, { recursive: true });
	const dir = "projects/" + randomUUID();
	cpSync(new URL("./fixtures/freefall", import.meta.url), join(cwd, dir), {
		recursive: true,
	});
	const sandbox = {
		async run({ command }) {
			const result = spawnSync("sh", ["-c", command], {
				cwd,
				encoding: "utf8",
				timeout: 70000,
			});
			return {
				exitCode: result.status ?? 1,
				stdout: result.stdout,
				stderr: result.stderr,
			};
		},
		async readTextFile({ path }) {
			return existsSync(join(cwd, path))
				? readFileSync(join(cwd, path), "utf8")
				: null;
		},
		async readBinaryFile({ path }) {
			return readFileSync(join(cwd, path));
		},
		async writeFiles({ files }) {
			for (const f of files) writeFileSync(join(cwd, f.path), f.content);
		},
	};
	assert.equal(
		(await sandbox.run({ command: "node tools/preview/install.mjs" })).exitCode,
		0,
	);
	const result = await preview.execute(
		{ target: dir, first: 2, count: 2, click: "Drop both" },
		{ session: { auth: {} }, getSandbox: async () => sandbox },
	);
	assert.equal(result.frames.length, 3);
	assert.match(result.frames[1].label, /after clicking Drop both.*Reset/);
	assert.notEqual(result.frames[0].base64, result.frames[1].base64);
	const verify = async () =>
		(await bundle(sandbox, dir, await compile(sandbox, dir))).unverifiedSlides;
	assert.deepEqual(await verify(), [1]);
	const path = join(cwd, dir, "deck/content.blood");
	writeFileSync(
		path,
		readFileSync(path, "utf8").replace(
			"Which ball lands first?",
			"Ready to predict?",
		),
	);
	assert.deepEqual(await verify(), [1, 2, 3]);
});
