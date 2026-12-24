import { classKey, plannerDb } from "@lesson-planner/db/planner";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ENV } from "@/env.server";
import type { Store } from "@/planner/data";
import { Start } from "@/planner/start";
import { auth } from "@/services";

export default async function Home({
	searchParams,
}: {
	searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
	const requestHeaders = await headers();
	const session = await auth.api.getSession({ headers: requestHeaders });
	const params = await searchParams;
	const courseId = classKey.safeParse(params.class).data;
	const chatId =
		typeof params.chat === "string" && params.chat.length <= 512
			? params.chat
			: undefined;
	if (!session && courseId) {
		const destination = new URLSearchParams({ class: courseId });
		if (chatId) destination.set("chat", chatId);
		redirect(`/login?${destination.toString()}`);
	}
	const hosted = Boolean(process.env.VERCEL || process.env.VERCEL_ENV);
	const local =
		process.env.NODE_ENV === "development" &&
		!process.env.VERCEL &&
		Boolean(process.env.VERCEL_OIDC_TOKEN || process.env.EVE_BASE_URL);
	if (
		session &&
		(await plannerDb(ENV.DATABASE_URL, session.user.id).learnerOnly())
	)
		redirect("/student");
	const saved = session
		? await plannerDb(ENV.DATABASE_URL, session.user.id).load()
		: undefined;
	// Resolve links only within this signed-in teacher's existing workspace.
	// Opening one never changes the saved default class or model on its own.
	const initial = saved?.content as Store | undefined;
	const course = initial?.courses.find((c) => c.id === courseId);
	if (initial && course) {
		initial.current = course.id;
		if (chatId && course.chats.some((c) => c.id === chatId))
			course.active = chatId;
	}
	return (
		<Start
			initial={initial}
			version={saved?.version ?? 0}
			key={session?.user.id ?? "guest"}
			account={
				session ? { id: session.user.id, name: session.user.name } : null
			}
			mode={
				hosted
					? session
						? "live"
						: "guest"
					: local
						? session
							? "live"
							: "local"
						: "preview"
			}
		/>
	);
}
