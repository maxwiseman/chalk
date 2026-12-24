import { createHash, randomUUID } from "node:crypto";
import { gunzipSync } from "node:zlib";
import type { WorkflowStepToolContext } from "eve/tools";
import { z } from "zod";
import { deckResponse, storeDeck } from "../../packages/db/src/deck";
import { type Draft, stageSummary } from "../../packages/db/src/materials";

export type Sandbox = Awaited<
	ReturnType<WorkflowStepToolContext["getSandbox"]>
>;
export const projectPath = z
	.string()
	.regex(/^projects\/[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/);
const localFile = z
	.string()
	.regex(
		/^(?:[A-Za-z0-9_][A-Za-z0-9_ .-]{0,100}\/){0,6}[A-Za-z0-9_][A-Za-z0-9_ .-]{0,100}$/,
	);
const sourceNames = localFile.regex(/\.(blood|tex)$/);
const assetNames = localFile.regex(/\.(png|jpe?g|webp|glb)$/i);
const reportSchema = stageSummary.extend({
	sources: z.record(sourceNames, z.string().max(450000)),
});
type Report = z.infer<typeof reportSchema>;

// Keep a private copy of the last working sources. A revision can still be
// writing files when its deadline passes, so never read its directory then.
export async function checkpoint(sandbox: Sandbox, dir: string) {
	const from = projectPath.parse(dir);
	const backup = projectPath.parse("projects/" + randomUUID());
	const result = await sandbox.run({
		command: `mkdir ${backup} && cp -R ${from}/deck ${backup}/deck && for f in ${from}/seen-*; do if [ -f "$f" ]; then cp "$f" ${backup}/; fi; done`,
	});
	if (result.exitCode) throw Error("Could not checkpoint the Stage project.");
	return backup;
}

// A writer owns just one project. The SDK, example and pinned offline toolchain
// are shared by all lesson writers in this conversation.
export async function project(
	sandbox: Sandbox,
	program?: Draft["program"],
	ref?: string | null,
) {
	const dir = projectPath.parse("projects/" + randomUUID());
	const started = await sandbox.run({
		command: `test -f tools/build.mjs && mkdir -p ${dir}/deck && cp deck/package.blood deck/deck.blood ${dir}/deck/`,
	});
	if (started.exitCode)
		throw Error(
			"This session needs Chalk's new Stage tools. Start a new chat in this class.",
		);
	if (program) {
		const files = Object.entries(program).map(([file, text]) => ({
			path: dir + "/deck/" + sourceNames.parse(file),
			content: Buffer.from(text),
		}));
		if (ref) {
			const response = await deckResponse(ref);
			const manifest = JSON.parse(
				gunzipSync(Buffer.from(await response.arrayBuffer()), {
					maxOutputLength: 40 * 1024 * 1024,
				}).toString("utf8"),
			);
			const assets = z.record(assetNames, z.string()).parse(manifest.assets);
			for (const [file, base64] of Object.entries(assets)) {
				if (program["equations.tex"] && file.startsWith("equations/")) continue;
				files.push({
					path: dir + "/deck/" + file,
					content: Buffer.from(base64, "base64"),
				});
			}
		}
		if (files.length) await sandbox.writeFiles({ files });
	}
	return dir;
}

export async function compile(sandbox: Sandbox, dir: string): Promise<Report> {
	const path = projectPath.parse(dir);
	const result = await sandbox.run({
		command: `timeout 65 node tools/build.mjs ${path}`,
	});
	if (result.exitCode)
		throw Error(
			(
				result.stderr ||
				result.stdout ||
				"Compilation timed out. Reduce the scene complexity."
			).slice(0, 2400),
		);
	const json = await sandbox.readTextFile({ path: path + "/report.json" });
	if (!json || json.length > 700000) throw Error("Invalid Stage build report.");
	return reportSchema.parse(JSON.parse(json));
}

export async function bundle(sandbox: Sandbox, dir: string, report: Report) {
	const path = projectPath.parse(dir);
	const bytes = await sandbox.readBinaryFile({ path: path + "/stage.gz" });
	if (!bytes || bytes[0] !== 31 || bytes[1] !== 139)
		throw Error("The Stage bundle is missing.");
	const { sources, ...stage } = report;
	// Count only frames returned for the exact compiled bundle. A source edit
	// that changes the program or an asset invalidates earlier captures.
	const digest = createHash("sha256").update(bytes).digest("hex");
	const seen = await sandbox.readTextFile({ path: path + "/seen-" + digest });
	const checked = new Set((seen ?? "").split(" "));
	const unverifiedSlides = stage.slides.flatMap((_, i) =>
		checked.has(String(i + 1)) ? [] : [i + 1],
	);
	return {
		patch: { stage, program: sources },
		ref: await storeDeck(bytes),
		unverifiedSlides,
	};
}

export async function readSource(sandbox: Sandbox, dir: string) {
	const path = projectPath.parse(dir);
	const result = await sandbox.run({
		command: "node tools/source.mjs " + path,
	});
	if (result.exitCode) return;
	const json = await sandbox.readTextFile({ path: path + "/source.json" });
	if (!json || json.length > 700000) return;
	return reportSchema.shape.sources.parse(JSON.parse(json));
}
