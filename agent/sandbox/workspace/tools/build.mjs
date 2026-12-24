// Run inside the offline Eve sandbox. Never send arbitrary modules to the application
// server for execution. Always compile a clean copy (Blood's incremental cache can
// otherwise reuse out-of-order drawing commands).
import { execFileSync } from "node:child_process";
import {
	appendFileSync,
	copyFileSync,
	cpSync,
	existsSync,
	lstatSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	statSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { Deck, INPUT } from "./deck.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const project = resolve(process.argv[2] || ".");
const source = join(project, "deck");
const scratch = mkdtempSync(join(tmpdir(), "stage-"));
const target = join(scratch, "deck");
const asset = /\.(png|jpe?g|webp|glb)$/i;
const MAX = 24 * 1024 * 1024;
const fail = (message) => {
	throw Error(message);
};
function files(directory) {
	const result = [];
	let total = 0;
	function walk(dir, prefix, depth) {
		if (depth > 6) fail("Too many nested asset folders.");
		for (const item of readdirSync(dir, { withFileTypes: true })) {
			if (item.name.startsWith(".") || item.name === "node_modules") continue;
			const path = join(dir, item.name);
			const name = prefix + item.name;
			if (
				!/^[a-zA-Z0-9_][a-zA-Z0-9_ .-]{0,100}$/.test(item.name) ||
				item.isSymbolicLink()
			)
				fail("Use plain file names, no links: " + name);
			if (item.isDirectory()) {
				walk(path, name + "/", depth + 1);
				continue;
			}
			if (
				!item.isFile() ||
				!(
					name.endsWith(".blood") ||
					name === "equations.tex" ||
					asset.test(name)
				)
			)
				continue;
			total += statSync(path).size;
			if (total > MAX || result.length >= 320)
				fail("Deck exceeds 24 MB or 320 files.");
			result.push(name);
		}
	}
	if (lstatSync(directory).isSymbolicLink())
		fail("Deck must be a real folder.");
	walk(directory, "", 0);
	return result;
}

// Field offsets from Stage's tools/web.py. Do not copy trailing padding on an
// append-only state upgrade. Equal total sizes alone are insufficient.
function layout(header) {
	const name = /extern void deck_init\((\w+) \*/.exec(header)?.[1];
	const structs = new Map(
		[...header.matchAll(/typedef struct (\w+) \{([^}]+)\}/g)].map((m) => [
			m[1],
			m[2],
		]),
	);
	const sizes = new Map(
		[...header.matchAll(/sizeof\((\w+)\) == (\d+)/g)].map((m) => [
			m[1],
			Number(m[2]),
		]),
	);
	const align = new Map(
		[...header.matchAll(/alignof\((\w+)\) == (\d+)/g)].map((m) => [
			m[1],
			Number(m[2]),
		]),
	);
	if (
		sizes.get("stage_Motion") !== 44 ||
		sizes.get("stage_Input") !== INPUT ||
		!name
	)
		fail("Use the supplied deck_init and Stage Input ABI.");
	for (const [t, n] of Object.entries({
		bool: 1,
		float: 4,
		double: 8,
		...Object.fromEntries(
			[8, 16, 32, 64].flatMap((n) => [
				["int" + n + "_t", n / 8],
				["uint" + n + "_t", n / 8],
			]),
		),
	})) {
		sizes.set(t, n);
		align.set(t, n);
	}
	function fields(n) {
		let at = 0;
		const rows = structs
			.get(n)
			?.trim()
			.split("\n")
			.map((line) => {
				const [type, field] = line.trim().split(/\s+/);
				const a = align.get(type);
				if (!a || !field || !sizes.get(type))
					fail("Use only plain fixed-size state fields, found " + line.trim());
				at = Math.ceil(at / a) * a;
				const count = [...field.matchAll(/\[(\d+)\]/g)].reduce(
					(v, m) => v * Number(m[1]),
					1,
				);
				at += sizes.get(type) * count;
				return [type, field, at, structs.has(type) ? fields(type) : null];
			});
		if (!rows || at > sizes.get(n)) fail("Unsupported state layout for " + n);
		return rows;
	}
	return fields(name);
}
function probe(binary, assets) {
	const module = new WebAssembly.Module(binary);
	if (WebAssembly.Module.imports(module).length)
		fail(
			"The deck needs external imports. Use only the Stage SDK and pure Blood code.",
		);
	const instance = new WebAssembly.Instance(module, {});
	if (
		!instance.exports.deck_frame ||
		!instance.exports.deck_size ||
		Number(instance.exports.deck_size()) > 1048576
	)
		fail("Missing deck exports or State larger than 1 MB.");
	const deck = new Deck(instance, { layout: [] });
	const input = {
		ptr: [0, 0, 0, 0, 0],
		hits: 0,
		events: new Map(),
		preview: true,
	};
	const keys = new Set();
	const slides = [];
	const features = new Set();
	for (let i = 0; i < 64; i++) {
		const frame = deck.frame(1 / 60, input, () => [100, 36]);
		if (
			!frame.id ||
			!frame.key?.trim() ||
			frame.key.length > 120 ||
			frame.key !== frame.key.trim() ||
			keys.has(frame.id) ||
			!frame.title?.trim() ||
			!Number.isInteger(frame.total) ||
			frame.total <= i ||
			frame.index !== i
		)
			fail(
				"Give every slide a unique stable key, a title and working Stage navigation. Check slide " +
					(i + 1),
			);
		keys.add(frame.id);
		const text = new Set();
		for (const [op, a] of frame.ops) {
			if (op === 1 && frame.str(a, 5).trim())
				fail(
					"Leave presenter notes in the private lesson plan. All Stage files go to students.",
				);
			if (op === 30) features.add("3D");
			if (op === 18) features.add("shader");
			if (op === 50) features.add("controls");
			if (op === 16 || op === 19 || op === 37) {
				const path = frame.str(a, op === 16 ? 11 : op === 19 ? 12 : 19);
				if (!Object.hasOwn(assets, path)) fail("Missing asset " + path);
			}
			if (op === 14 || op === 34 || op === 50) {
				const s = frame.str(a, op === 14 ? 16 : op === 34 ? 23 : 9).trim();
				if (s && s !== frame.title) text.add(s);
			}
		}
		slides.push({
			key: frame.key,
			title: frame.title.slice(0, 200),
			body: [...text].join(" · ").slice(0, 1500),
		});
		if (frame.total === slides.length) break;
		if (frame.total > 64) fail("Use at most 64 slides.");
		input.hits = 2;
	}
	// Exercise non-preview code paths, including bodies, transitions, and controls.
	const live = new Deck(new WebAssembly.Instance(module, {}), { layout: [] });
	input.preview = false;
	for (let i = 0; i < slides.length; i++) {
		for (let j = 0; j < 4; j++) {
			input.hits = i && j === 0 ? 2 : 0;
			const frame = live.frame(1 / 60, input, () => [100, 36]);
			for (const [op] of frame.ops) {
				if (op === 60) features.add("physics");
				if (op === 30) features.add("3D");
				if (op === 50) features.add("controls");
			}
		}
	}
	return { slides, features: [...features] };
}
function build() {
	const inputs = files(source);
	if (!inputs.some((n) => n.endsWith(".blood") && n !== "package.blood"))
		fail("Write the deck's Blood source in the deck folder first.");
	mkdirSync(target);
	for (const file of ["workspace.blood", "package.lock"])
		copyFileSync(join(root, file), join(scratch, file));
	cpSync(join(root, "sdk"), join(scratch, "sdk"), { recursive: true });
	copyFileSync(join(root, "deck/package.blood"), join(target, "package.blood"));
	const sources = Object.create(null);
	let total = 0;
	for (const name of inputs) {
		if (name === "package.blood") continue;
		if (
			inputs.includes("equations.tex") &&
			(name === "equations.blood" || name.startsWith("equations/"))
		)
			continue;
		const dest = join(target, name);
		mkdirSync(dirname(dest), { recursive: true });
		copyFileSync(join(source, name), dest);
		if (name.endsWith(".blood") || name === "equations.tex") {
			total += statSync(dest).size;
			if (total > 450000) fail("Reduce the source to 450 KB.");
			sources[name] = readFileSync(dest, "utf8");
		}
	}
	const options = {
		cwd: scratch,
		timeout: 40000,
		env: { ...process.env, BLOOD_OBJ_CACHE: join(scratch, "objs") },
		stdio: ["ignore", "pipe", "pipe"],
	};
	if (inputs.includes("equations.tex")) {
		execFileSync(
			process.execPath,
			[join(root, "tools/latex/build.mjs"), target],
			options,
		);
	}
	const blood = existsSync("/tmp/blood/blood") ? "/tmp/blood/blood" : "blood";
	execFileSync(
		blood,
		[
			"--no-color",
			"build",
			"chalk",
			"--target",
			"wasm32-unknown-unknown",
			"--emit",
			"cdylib",
			"--emit-header",
			"deck.h",
			"-o",
			"deck.wasm",
		],
		options,
	);
	const wasm = readFileSync(join(scratch, "deck.wasm"));
	if (wasm.length > 4 * 1024 * 1024) fail("Keep compiled Blood under 4 MB.");
	const assets = Object.create(null);
	for (const name of files(target).filter((n) => asset.test(n)))
		assets[name] = readFileSync(join(target, name)).toString("base64");
	const manifest = {
		layout: layout(readFileSync(join(scratch, "deck.h"), "utf8")),
		wasm: wasm.toString("base64"),
		assets,
	};
	const summary = probe(wasm, assets);
	writeFileSync(join(project, "stage.gz"), gzipSync(JSON.stringify(manifest)));
	writeFileSync(
		join(project, "report.json"),
		JSON.stringify({ sources, ...summary }),
	);
	console.log(
		JSON.stringify({
			titles: summary.slides.map((s) => s.title),
			features: summary.features,
			assets: Object.keys(assets).length,
		}),
	);
}
try {
	build();
} catch (e) {
	console.error((e.stderr?.toString() || e.message).slice(0, 2600));
	process.exitCode = 1;
} finally {
	rmSync(scratch, { force: true, recursive: true });
	if (project.startsWith(join(root, "projects") + "/") && existsSync(project)) {
		appendFileSync(
			join(project, "activity.log"),
			process.exitCode ? "build-failed\n" : "build\n",
		);
	}
}
