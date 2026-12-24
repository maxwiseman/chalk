import { school } from "../../packages/db/src/school";

export function classroom(attributes: Record<string, unknown> | undefined) {
	const owner = attributes?.owner;
	const key = attributes?.classId;
	if (
		typeof owner !== "string" ||
		typeof key !== "string" ||
		!process.env.DATABASE_URL
	)
		throw Error("Sign in to save classroom materials.");
	return { db: school(process.env.DATABASE_URL, owner), key };
}
