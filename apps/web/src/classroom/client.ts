export async function request<T>(body: Record<string, unknown>): Promise<T> {
	const r = await fetch("/api/classroom", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(body),
	});
	const result = await r.json().catch(() => null);
	if (!r.ok || !result)
		throw Error(
			result?.error || "Couldn’t connect to Chalk. Please try again.",
		);
	return result;
}
export function localDate(d = new Date()) {
	return [
		d.getFullYear(),
		String(d.getMonth() + 1).padStart(2, "0"),
		String(d.getDate()).padStart(2, "0"),
	].join("-");
}
export function shift(day: string, n: number) {
	const d = new Date(day + "T12:00:00");
	d.setDate(d.getDate() + n);
	return localDate(d);
}
export function pretty(day: string) {
	return new Date(day + "T12:00:00").toLocaleDateString("en-US", {
		weekday: "long",
		month: "long",
		day: "numeric",
	});
}
