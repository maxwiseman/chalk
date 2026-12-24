// One isolated fx process per presentation. Do not persist prompts, CLI output,
// model text, or arbitrary shell diagnostics in the workflow history.
import { spawn } from "node:child_process";
import {
	existsSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	renameSync,
	statSync,
	writeFileSync,
} from "node:fs";
import { resolve } from "node:path";

const [dir, job] = process.argv.slice(2);
if (!/^projects\/[a-f0-9-]{36}$/.test(dir) || !/^[a-f0-9-]{36}$/.test(job))
	throw Error("Bad project or job");
const root = dir + "/fx-" + job;
const { model, brief } = JSON.parse(readFileSync(root + ".json", "utf8"));
if (existsSync(root)) process.exit(0);
mkdirSync(root);
const start = Date.now();
let progress = start;
let last = 0;
let output = "";
let state = "running";
let stderr = "";
const read = (path) => (existsSync(path) ? readFileSync(path, "utf8") : "");
const previous = read(dir + "/activity.log").length;
const activity = () =>
	read(dir + "/activity.log")
		.slice(previous)
		.trim()
		.split("\n");
function changed(folder) {
	let time = 0;
	for (const entry of readdirSync(folder, {
		recursive: true,
		withFileTypes: true,
	})) {
		if (entry.isFile())
			time = Math.max(
				time,
				statSync(entry.parentPath + "/" + entry.name).mtimeMs,
			);
	}
	return time;
}
function status(info = {}) {
	const events = activity();
	const latest = Math.max(
		changed(dir + "/deck"),
		events.length > 0 && events[0]
			? statSync(dir + "/activity.log").mtimeMs
			: 0,
	);
	if (latest > last) {
		last = latest;
		progress = Date.now();
	}
	const data = {
		state,
		seconds: Math.round((Date.now() - start) / 1000),
		builds: events.filter((e) => e.startsWith("build")).length,
		errors: events.filter((e) => e.endsWith("-failed")).length,
		renders: events.filter((e) => e === "render").length,
		...info,
	};
	writeFileSync(root + "/temp", JSON.stringify(data));
	renameSync(root + "/temp", root + "/status.json");
}
status();
const child = spawn(
	"/tmp/fx/fx",
	[
		"ask",
		"--json",
		"--auto",
		"--no-save",
		"--provider",
		"gateway",
		"--model",
		model,
		"--config",
		"max_agent_steps=60",
	],
	{
		detached: true,
		env: {
			PATH: process.env.PATH,
			HOME: process.env.HOME,
			FX_HOME: resolve(root),
			AI_GATEWAY_API_KEY: "firewall",
			NO_COLOR: "1",
			LANG: "C.UTF-8",
		},
	},
);
child.stdin.on("error", () => {});
child.stdin.end(brief);
child.stdout.setEncoding("utf8").on("data", (s) => {
	if (output.length < 12_000_000) output += s;
});
child.stderr.setEncoding("utf8").on("data", (s) => {
	stderr = (stderr + s).slice(-1000);
});
let kill;
const clock = setInterval(() => {
	status();
	const now = Date.now();
	if (
		now - progress > 480000 ||
		now - start > 720000 ||
		existsSync(root + "/stop")
	) {
		state = "stopping";
		clearInterval(clock);
		if (child.pid) {
			process.kill(-child.pid, "SIGTERM");
			kill = setTimeout(() => {
				try {
					process.kill(-child.pid, "SIGKILL");
				} catch {}
			}, 4000);
		}
	}
}, 4000);
child.on("error", () => {
	state = "failed";
});
child.on("close", (code) => {
	clearInterval(clock);
	clearTimeout(kill);
	let response = {};
	try {
		response = JSON.parse(output);
	} catch {}
	const calls = response.tool_calls ?? [];
	// Only acknowledge frames actually opened by fx, grouped by bundle hash.
	const seen = new Map();
	for (const call of calls) {
		if (call.name !== "read_file" || call.status !== "success") continue;
		const path = call.arguments?.path ?? call.arguments?.file_path;
		if (typeof path !== "string") continue;
		const key = resolve(path).slice(resolve(dir + "/frames").length);
		const match = key.match(/^\/([a-f0-9-]{36})\/([0-6])\.jpg$/);
		if (!match || !resolve(path).startsWith(resolve(dir + "/frames") + "/"))
			continue;
		try {
			const { digest, shots } = JSON.parse(
				read(dir + "/frames/" + match[1] + "/index.json"),
			);
			if (!/^[0-9a-f]{64}$/.test(digest)) continue;
			const file = dir + "/seen-" + digest;
			const pages =
				seen.get(file) ?? new Set(read(file).split(" ").filter(Boolean));
			pages.add(String(shots[Number(match[2])].slide));
			seen.set(file, pages);
		} catch {}
	}
	for (const [file, pages] of seen) writeFileSync(file, [...pages].join(" "));
	state =
		state === "stopping"
			? "timeout"
			: code === 0
				? "done"
				: /unauthori[sz]ed|401|403|credential/i.test(stderr)
					? "auth"
					: "failed";
	status({
		steps: response.steps ?? 0,
		reads: calls.filter((c) => c.name === "read_file" && c.status === "success")
			.length,
		images: [...seen.values()].reduce((n, s) => n + s.size, 0),
	});
});
