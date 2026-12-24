import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";

const here = dirname(fileURLToPath(import.meta.url));
const refs = join(here, "../../references");
const unpack = (file) => JSON.parse(gunzipSync(readFileSync(file)));
for (const [name, data] of Object.entries(unpack(join(here, "player.pack")))) {
	if (!/^[\w.-]+\.(js|css|html|gz)$/.test(name))
		throw Error("Bad renderer file");
	mkdirSync(join(here, "player"), { recursive: true });
	writeFileSync(join(here, "player", name), Buffer.from(data, "base64"));
}
for (const file of readdirSync(refs).filter((f) => f.endsWith(".stage"))) {
	const root = join(refs, file.slice(0, -6));
	const { sources } = unpack(join(refs, file));
	for (const [key, text] of Object.entries(sources)) {
		if (!/^(slides\/)?[\w-]+\.(blood|tex)$/.test(key))
			throw Error("Bad reference source");
		mkdirSync(dirname(join(root, key)), { recursive: true });
		writeFileSync(join(root, key), text);
	}
}
