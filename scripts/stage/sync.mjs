// Run after exporting any web deck in Stage. Its engine is independent of the deck.
import {
	copyFileSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { gzipSync } from "node:zlib";

const stage = resolve(process.argv[2] || "../presentation-tool");
const runtime = "apps/web/public/stage";
const workspace = "agent/sandbox/workspace";
const out = join(stage, ".stage/distribution");
const wasm = readFileSync(join(out, "engine_bg.wasm"));
// Redact build paths in Rust diagnostics without changing any addresses in the binary.
const home = Buffer.from(homedir());
for (
	let i = wasm.indexOf(home);
	i !== -1;
	i = wasm.indexOf(home, i + home.length)
) {
	wasm.fill(95, i, i + home.length);
}
if (wasm.includes(Buffer.from("/Users/")) || !WebAssembly.validate(wasm))
	throw Error("Check the engine build and its debug paths.");
writeFileSync(join(runtime, "engine.wasm.gz"), gzipSync(wasm, { level: 9 }));
copyFileSync(join(out, "engine.js"), join(runtime, "engine.js"));
for (const name of ["deck.js", "shader.js"])
	copyFileSync(join(stage, "web", name), join(runtime, name));
copyFileSync(join(runtime, "deck.js"), join(workspace, "tools/deck.mjs"));
mkdirSync(join(workspace, "tools/latex"), { recursive: true });
for (const file of ["build.mjs", "package.json", "package-lock.json"])
	copyFileSync(
		join(stage, "tools/latex", file),
		join(workspace, "tools/latex", file),
	);
for (const file of readdirSync(join(stage, "sdk")).filter((f) =>
	f.endsWith(".blood"),
))
	copyFileSync(join(stage, "sdk", file), join(workspace, "sdk", file));
copyFileSync(join(stage, "package.lock"), join(workspace, "package.lock"));
console.log(
	"Copied the shared engine, ABI, SDK and equation builder. Review local player.js and art.js changes against Stage before upgrading.",
);
