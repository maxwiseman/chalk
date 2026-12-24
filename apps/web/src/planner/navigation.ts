import type { Course, Store } from "./data";

export function chatPath(course: string, chat?: string) {
	const params = new URLSearchParams({ class: course });
	if (chat) params.set("chat", chat);
	return `/?${params}` as const;
}

// Browsing in a second tab must not invalidate the editing tab's revision.
// Workspace objects are immutable. Look only at the changed course objects,
// without comparing or serializing lesson content, syllabi or transcripts.
export function sameWorkspaceContent(saved: Store | undefined, next: Store) {
	if (!saved) return false;
	if (saved === next) return true;
	if (
		saved.profile !== next.profile ||
		saved.notes !== next.notes ||
		saved.courses.length !== next.courses.length
	)
		return false;
	return saved.courses.every((course, index) => {
		const other = next.courses[index];
		if (!other) return false;
		if (course === other) return true;
		const fields = Object.keys({ ...course, ...other }) as (keyof Course)[];
		return fields.every(
			(key) => key === "active" || course[key] === other[key],
		);
	});
}
