// Save recoverable source after a failed compile. Never follow links or copy
// arbitrary project files into a lesson.
import { lstatSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const dir = process.argv[2];
const root = join(dir, "deck");
let bytes = 0;
const out = Object.create(null);
function collect(folder, depth) {
	if (depth > 6 || !lstatSync(join(root, folder)).isDirectory()) return;
	for (const f of readdirSync(join(root, folder), { withFileTypes: true })) {
		if (!/^[\w][\w .-]{0,100}$/.test(f.name)) continue;
		const rel = join(folder, f.name);
		if (f.isDirectory()) collect(rel, depth + 1);
		if (
			!f.isFile() ||
			f.name === "package.blood" ||
			!/\.(blood|tex)$/.test(rel)
		)
			continue;
		const path = join(root, rel);
		bytes += lstatSync(path).size;
		if (bytes > 450000 || Object.keys(out).length >= 320)
			throw Error("Project too large");
		out[rel] = readFileSync(path, "utf8");
	}
}
collect("", 0);
writeFileSync(join(dir, "source.json"), JSON.stringify(out));
