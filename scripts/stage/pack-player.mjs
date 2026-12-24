// Eve seeds only the sandbox workspace. Pack the production renderer exactly,
// without the example deck, source maps, classroom data, or a network dependency.
import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

const player = Object.fromEntries(
	[
		"art.js",
		"player.js",
		"player.css",
		"index.html",
		"shader.js",
		"deck-worker.js",
		"deck.js",
		"engine.js",
		"engine.wasm.gz",
	].map((file) => [
		file,
		readFileSync("apps/web/public/stage/" + file).toString("base64"),
	]),
);
writeFileSync(
	"agent/sandbox/workspace/tools/preview/player.pack",
	gzipSync(JSON.stringify(player), { level: 9 }),
);
