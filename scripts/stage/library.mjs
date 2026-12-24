// Refresh the private Eve reference library from Stage's own web exports.
// Pass the Stage checkout and optionally a directory of named exports.
import { execFileSync } from "node:child_process";
import {
	copyFileSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { gzipSync } from "node:zlib";

const workspace = "agent/sandbox/workspace";
const stage = resolve(process.argv[2] || "../presentation-tool");
const dir = join(workspace, "references");
mkdirSync(dir, { recursive: true });
const names = [
	"calculus",
	"calculus_forge",
	"circular",
	"inertia",
	"kinematics",
	"lensing",
];
for (const name of names) {
	const src = join(stage, "decks", name);
	const out = process.argv[3]
		? resolve(process.argv[3], name)
		: join(stage, ".stage", `web-${name}`);
	const manifest = JSON.parse(readFileSync(join(out, "deck.json")));
	if (manifest.name !== name) throw Error(`Wrong Stage export for ${name}`);
	const read = (file) => {
		if (!/^[a-z0-9_-]+\.[a-z0-9]+$/i.test(file))
			throw Error("Invalid exported asset");
		return readFileSync(join(out, file));
	};
	const wasm = read(manifest.wasm);
	if (!WebAssembly.validate(wasm) || wasm.includes(Buffer.from("/Users/")))
		throw Error(`Check WASM paths: ${name}`);
	const sources = {};
	for (const folder of ["", "slides"]) {
		for (const file of readdirSync(join(src, folder)).sort()) {
			if (!/^(?:[\w-]+\.blood|equations\.tex)$/.test(file)) continue;
			const rel = join(folder, file);
			sources[rel] = readFileSync(join(src, rel), "utf8");
		}
	}
	const assets = Object.fromEntries(
		Object.entries(manifest.assets).map(([k, f]) => [
			k,
			read(f).toString("base64"),
		]),
	);
	const archive = gzipSync(
		JSON.stringify({
			sources,
			layout: manifest.layout,
			assets,
			wasm: wasm.toString("base64"),
		}),
		{ level: 9 },
	);
	writeFileSync(join(dir, `${name}.stage`), archive);
	console.log(
		name,
		Object.keys(sources).length,
		"source files",
		archive.length,
		"bytes",
	);
}

// Capture with the packed classroom player so the gallery reflects the same
// code that will run inside the sandbox. Keep the unpacked assets local.
const preview = join(workspace, "tools/preview");
execFileSync(process.execPath, [join(preview, "install.mjs")]);
const tmp = mkdtempSync(join(tmpdir(), "stage-covers-"));
try {
	for (const name of names) {
		const output = join(tmp, name);
		execFileSync(process.execPath, [
			join(preview, "render.mjs"),
			`references/${name}`,
			output,
			"1",
			"1",
		]);
		copyFileSync(join(output, "0.jpg"), join(dir, `${name}.jpg`));
	}
} finally {
	rmSync(tmp, { recursive: true, force: true });
}
