import { classKey, plannerDb } from "@lesson-planner/db/planner";
import { SignJWT } from "jose";
import { ENV } from "@/env.server";
import { auth } from "@/services";

export async function POST(request: Request) {
	const session = await auth.api.getSession({ headers: request.headers });
	if (!session) return new Response("Sign in to plan", { status: 401 });
	if (await plannerDb(ENV.DATABASE_URL, session.user.id).learnerOnly())
		return new Response(null, { status: 403 });
	const id = classKey.safeParse(request.headers.get("x-class-id"));
	if (!id.success) return new Response(null, { status: 400 });
	const token = await new SignJWT({ classId: id.data })
		.setProtectedHeader({ alg: "HS256" })
		.setSubject(session.user.id)
		.setIssuer("chalk-web")
		.setAudience("chalk-agent")
		.setIssuedAt()
		.setExpirationTime("5m")
		.sign(new TextEncoder().encode(ENV.BETTER_AUTH_SECRET));
	return Response.json(
		{ token },
		{ headers: { "Cache-Control": "private, no-store" } },
	);
}
