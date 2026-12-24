import { plannerDb } from "@lesson-planner/db/planner";
import { headers } from "next/headers";
import { ENV } from "@/env.server";
import type { Store } from "@/planner/data";
import { Start } from "@/planner/start";
import { auth } from "@/services";

export default async function Home() {
	const requestHeaders = await headers();
	const session = await auth.api.getSession({ headers: requestHeaders });
	const hosted = Boolean(process.env.VERCEL || process.env.VERCEL_ENV);
	const local =
		process.env.NODE_ENV === "development" &&
		!process.env.VERCEL &&
		Boolean(process.env.VERCEL_OIDC_TOKEN || process.env.EVE_BASE_URL);
	const saved = session
		? await plannerDb(ENV.DATABASE_URL, session.user.id).load()
		: undefined;
	return (
		<Start
			initial={saved?.content as Store | undefined}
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
