import { plannerDb } from "@lesson-planner/db/planner";
import { ENV } from "@/env.server";
import { auth } from "@/services";
import { saveSchema } from "./schema";

export async function PUT(request: Request) {
	const session = await auth.api.getSession({ headers: request.headers });
	if (!session) return new Response(null, { status: 401 });
	const input = saveSchema.safeParse(await request.json().catch(() => null));
	if (!input.success) return new Response(null, { status: 400 });
	const version = await plannerDb(ENV.DATABASE_URL, session.user.id).save(
		input.data.content,
		input.data.version,
	);
	return version
		? Response.json({ version })
		: new Response(null, { status: 409 });
}
