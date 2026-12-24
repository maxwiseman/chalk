import { classKey, noteSchema, plannerDb } from "@lesson-planner/db/planner";
import { ENV } from "@/env.server";
import { auth } from "@/services";

async function handle(request: Request) {
	const session = await auth.api.getSession({ headers: request.headers });
	if (!session) return new Response(null, { status: 401 });
	const scope = new URL(request.url).searchParams.get("scope");
	if (!scope || (scope !== "profile" && !classKey.safeParse(scope).success))
		return new Response(null, { status: 400 });
	const store = plannerDb(ENV.DATABASE_URL, session.user.id).notes(scope);
	if (request.method !== "GET") {
		const input = noteSchema.safeParse(await request.json().catch(() => null));
		if (!input.success) return new Response(null, { status: 400 });
		if (request.method === "DELETE") await store.remove(input.data.name);
		else await store.put(input.data);
	}
	return Response.json(await store.list(), {
		headers: { "Cache-Control": "private, no-store" },
	});
}

export { handle as GET, handle as PUT, handle as DELETE };
