import { school } from "@lesson-planner/db/school";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { StudentCalendar } from "@/classroom/calendar";
import { ENV } from "@/env.server";
import { auth } from "@/services";

export const metadata = { title: "My lessons · Chalk" };
export default async function Student() {
	const session = await auth.api.getSession({ headers: await headers() });
	if (!session) redirect("/login?next=student");
	const initial = await school(ENV.DATABASE_URL, session.user.id).calendar();
	return <StudentCalendar initial={initial} name={session.user.name} />;
}
