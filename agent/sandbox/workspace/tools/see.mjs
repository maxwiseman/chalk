// One command for fx. Keep successive previews separate so a read of an old
// image can never confirm the final build.
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { appendFileSync, readFileSync } from "node:fs";

const [project, first = "1", label = "", count = "6", delay = "1150"] =
	process.argv.slice(2);
if (!/^projects\/[a-f0-9-]{36}$/.test(project))
	throw Error("Expected project path");
function run(script, args, event) {
	try {
		execFileSync(process.execPath, [script, ...args], {
			timeout: 110000,
			stdio: ["ignore", "inherit", "inherit"],
		});
		if (event) appendFileSync(project + "/activity.log", event + "\n");
	} catch {
		if (event) appendFileSync(project + "/activity.log", event + "-failed\n");
		process.exit(1);
	}
}
run("tools/build.mjs", [project]);
const output = project + "/frames/" + randomUUID();
run(
	"tools/preview/render.mjs",
	[
		project,
		output,
		first,
		count,
		Buffer.from(label).toString("base64url"),
		delay,
	],
	"render",
);
const { shots } = JSON.parse(readFileSync(output + "/index.json", "utf8"));
for (const [i, shot] of shots.entries())
	console.log(
		`read_file ${output}/${i}.jpg  slide ${shot.slide}${shot.after ? " after click" : ""}`,
	);
