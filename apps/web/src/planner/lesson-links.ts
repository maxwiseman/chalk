export type Destination = { tab: "stage" | "worksheet"; index: number };
type Part = { text: string; link?: Destination };

// Match only explicit references that exist in this version of the lesson.
// Do not change the source text used by the editor, chat or clipboard.
export function lessonLinks(
	text: string,
	slides: { title: string }[],
	questions: number,
) {
	const parts: Part[] = [];
	let cursor = 0;
	const mentions =
		/["“]([^"“”\n]{1,205})["”]|(?<!\p{L})['‘]([^'‘’\n]{1,205})['’]|\b(slides?|questions?|qs?)[ \t]*#?([1-9]\d?)\b(?![./]\d)/giu;
	const normalize = (s: string) =>
		s.trim().toLowerCase().replace(/\s+/g, " ").replace(/[.,]$/, "");
	const titles = slides.map((s) => normalize(s.title));
	for (const match of text.matchAll(mentions)) {
		const [label, double, single, kind, number] = match;
		const title = double ?? single;
		let link: Destination;
		if (title) {
			const key = normalize(title);
			const index = titles.indexOf(key);
			if (!key || index < 0 || titles.lastIndexOf(key) !== index) continue;
			link = { tab: "stage", index };
		} else {
			const stage = kind?.toLowerCase().startsWith("slide");
			const index = Number(number) - 1;
			if (index >= (stage ? slides.length : questions)) continue;
			link = { tab: stage ? "stage" : "worksheet", index };
		}
		if (match.index > cursor)
			parts.push({ text: text.slice(cursor, match.index) });
		parts.push({ text: label, link });
		cursor = match.index + label.length;
	}
	if (cursor < text.length) parts.push({ text: text.slice(cursor) });
	return parts;
}
