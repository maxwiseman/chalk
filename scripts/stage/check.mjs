// Test the exact packed decks and runtime Chalk ships, even if a Stage export
// in the sibling checkout predates the currently installed engine.
import { execFileSync } from "node:child_process";
import {
	copyFileSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { gunzipSync } from "node:zlib";

const stage = resolve(process.argv[2] || "../presentation-tool");
const dist = resolve("apps/web/public/stage");
const refs = resolve("agent/sandbox/workspace/references");
const scratch = mkdtempSync(join(tmpdir(), "chalk-physics-"));
try {
	const engine = gunzipSync(readFileSync(join(dist, "engine.wasm.gz")));
	writeFileSync(
		join(scratch, "package.json"),
		JSON.stringify({ type: "module" }),
	);
	for (const name of [
		"inertia",
		"circular",
		"kinematics",
		"calculus",
		"calculus_forge",
		"lensing",
	]) {
		const dir = join(scratch, ".stage", "web-" + name);
		mkdirSync(dir, { recursive: true });
		for (const file of ["deck.js", "engine.js"])
			copyFileSync(join(dist, file), join(dir, file));
		writeFileSync(join(dir, "engine_bg.wasm"), engine);
		const deck = JSON.parse(
			gunzipSync(readFileSync(join(refs, name + ".stage"))),
		);
		const assets = {};
		for (const [key, value] of Object.entries(deck.assets)) {
			if (!key.endsWith(".glb")) continue;
			const file = Object.keys(assets).length + ".glb";
			writeFileSync(join(dir, file), Buffer.from(value, "base64"));
			assets[key] = file;
		}
		writeFileSync(join(dir, "deck.wasm"), Buffer.from(deck.wasm, "base64"));
		writeFileSync(
			join(dir, "deck.json"),
			JSON.stringify({ name, layout: deck.layout, assets, wasm: "deck.wasm" }),
		);
	}
	for (const suite of ["check-web.mjs", "check-physics.mjs"]) {
		execFileSync(process.execPath, [join(stage, "tools", suite)], {
			cwd: scratch,
			stdio: "inherit",
		});
	}
} finally {
	rmSync(scratch, { recursive: true, force: true });
}
