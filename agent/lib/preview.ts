import { randomUUID } from "node:crypto";
import { defineTool, toolOutput, toolOutputPart } from "eve/tools";
import { z } from "zod";
import { compile, projectPath, type Sandbox } from "./stage";

export const references = [
	"calculus",
	"calculus_forge",
	"circular",
	"inertia",
	"kinematics",
	"lensing",
] as const;
const reference = z.enum(references);
const input = z.object({
	target: z
		.union([projectPath, reference, z.literal("gallery")])
		.describe(
			"Your projects/UUID path, gallery for all six covers, or one reference name.",
		),
	first: z
		.number()
		.int()
		.min(1)
		.max(64)
		.default(1)
		.describe("First slide, numbered from 1."),
	count: z.number().int().min(1).max(6).default(6),
	click: z
		.string()
		.max(120)
		.default("")
		.describe(
			"Optional exact label of a button on the first requested slide. Capture before and after.",
		),
	settleMs: z
		.number()
		.int()
		.min(250)
		.max(4000)
		.default(1150)
		.describe("Time before each capture, including after a click."),
});
const manifest = z.object({
	total: z.number().int().positive().max(64),
	digest: z.string().regex(/^[a-f0-9]{64}$/),
	shots: z
		.array(
			z.object({
				slide: z.number().int().positive().max(64),
				title: z.string().max(220),
				controls: z.array(z.string().max(80)).max(12),
				after: z.boolean(),
			}),
		)
		.min(1)
		.max(7),
});
type Frame = { label: string; base64: string };
async function image(
	sandbox: Sandbox,
	path: string,
	label: string,
): Promise<Frame> {
	const bytes = await sandbox.readBinaryFile({ path });
	if (!bytes || bytes.length > 400000 || bytes[0] !== 255 || bytes[1] !== 216)
		throw Error("Unable to read Stage screenshot.");
	return { label, base64: Buffer.from(bytes).toString("base64") };
}

export async function render(sandbox: Sandbox, args: z.infer<typeof input>) {
	const { target, first, count, click, settleMs } = input.parse(args);
	if (target === "gallery") {
		return {
			frames: await Promise.all(
				references.map((name) =>
					image(sandbox, "references/" + name + ".jpg", name),
				),
			),
		};
	}
	const example = reference.safeParse(target).success;
	const source = example ? "references/" + target : projectPath.parse(target);
	if (!example) await compile(sandbox, source);
	const folder = "previews/" + randomUUID();
	const button = Buffer.from(click).toString("base64url");
	const result = await sandbox.run({
		command: `timeout 110 node tools/preview/render.mjs ${source} ${folder} ${first} ${count} '${button}' ${settleMs}`,
	});
	if (result.exitCode)
		throw Error(
			(
				result.stderr ||
				result.stdout ||
				"Stage preview timed out. Try one slide."
			).slice(-1350),
		);
	const raw = await sandbox.readTextFile({ path: folder + "/index.json" });
	const { shots, total, digest } = manifest.parse(JSON.parse(raw ?? "null"));
	const frames = await Promise.all(
		shots.map((s, i) =>
			image(
				sandbox,
				folder + "/" + i + ".jpg",
				`${target} · Slide ${s.slide}/${total} · ${s.title}${s.after ? " after clicking " + click : ""} · Buttons: ${s.controls.join(", ")}`,
			),
		),
	);
	return {
		frames,
		receipt: example
			? undefined
			: { source, digest, slides: shots.map((s) => s.slide) },
	};
}

export default defineTool({
	description:
		"See actual rendered Stage slides and controls in the classroom browser, including images, shaders and 3D. Automatically builds your project first. Use gallery to compare the six Stage presentations. Request more slides with first. Optionally test a button.",
	inputSchema: input,
	async execute(args, ctx) {
		const sandbox = await ctx.getSandbox();
		const { frames, receipt } = await render(sandbox, args);
		if (receipt) {
			const path = receipt.source + "/seen-" + receipt.digest;
			const seen = await sandbox.readTextFile({ path });
			const slides = [
				...new Set([
					...(seen ?? "").split(" ").filter(Boolean),
					...receipt.slides.map(String),
				]),
			];
			await sandbox.writeFiles({
				files: [{ path, content: Buffer.from(slides.join(" ")) }],
			});
		}
		return { frames };
	},
	toModelOutput(result) {
		return toolOutput.content(
			result.frames.flatMap((f) => [
				toolOutputPart.text(f.label),
				toolOutputPart.file(f.base64, { mediaType: "image/jpeg" }),
			]),
		);
	},
});
