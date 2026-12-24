import { randomUUID } from "node:crypto";
import { del, get, put } from "@vercel/blob";

// The existing wasm columns are copied in the same UPDATE as the approved
// content. Bare base64 values are v1 decks and remain playable.
const INLINE = "stage:";
const PRIVATE = "blob:";
const BUNDLE = "application/x-chalk-stage";
const privatePath = (s: string) =>
	s.startsWith(PRIVATE) ? s.slice(PRIVATE.length) : null;

export async function storeDeck(bytes: Uint8Array) {
	if (bytes.byteLength > 26 * 1024 * 1024)
		throw Error("Stage bundle exceeds 26 MB.");
	if (
		bytes.byteLength <= 512 * 1024 ||
		(!process.env.BLOB_READ_WRITE_TOKEN && !process.env.VERCEL)
	) {
		if (bytes.byteLength > 2600000)
			throw Error("Connect a private Blob store for large decks.");
		return INLINE + Buffer.from(bytes).toString("base64");
	}
	const stored = await put(
		"stage/" + randomUUID() + ".stage",
		Buffer.from(bytes),
		{ access: "private", contentType: BUNDLE, addRandomSuffix: false },
	);
	return PRIVATE + stored.pathname;
}

// Resolve only a DB reference obtained after checking ownership or live enrollment.
export async function deckResponse(value: string) {
	const headers = {
		"Cache-Control": "private, no-store",
		"Content-Type": BUNDLE,
		"X-Content-Type-Options": "nosniff",
	};
	const path = privatePath(value);
	if (path) {
		const result = await get(path, { access: "private" });
		if (result?.statusCode !== 200) throw Error("Missing Stage bundle.");
		return new Response(result.stream, { headers });
	}
	const inline = value.startsWith(INLINE);
	if (!inline) headers["Content-Type"] = "application/wasm";
	return new Response(
		Buffer.from(inline ? value.slice(INLINE.length) : value, "base64"),
		{ headers },
	);
}

export async function discardDeck(value: string) {
	const path = privatePath(value);
	if (path) await del(path);
}
