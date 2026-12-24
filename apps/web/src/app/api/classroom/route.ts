import { deckResponse } from "@lesson-planner/db/deck";
import type { StudentLesson } from "@lesson-planner/db/materials";
import { classKey, plannerDb } from "@lesson-planner/db/planner";
import { ClassroomError, school } from "@lesson-planner/db/school";
import { generateText } from "ai";
import { z } from "zod";
import {
	safetyReply,
	studyContext,
	tutorInstructions,
} from "@/classroom/tutor";
import { ENV } from "@/env.server";
import { auth } from "@/services";

export const maxDuration = 60;
const id = z.uuid();
const lesson = { course: classKey, lesson: z.string().min(1).max(512) };
const access = { id, preview: z.boolean() };
const actions = z.discriminatedUnion("action", [
	z.object({ action: z.literal("calendar") }),
	z.object({ action: z.literal("signals"), course: classKey }),
	z.object({
		action: z.literal("join"),
		code: z
			.string()
			.trim()
			.toUpperCase()
			.regex(/^[A-F0-9]{12}$/),
	}),
	z.object({ action: z.literal("leave"), id }),
	z.object({ action: z.literal("room"), course: classKey }),
	z.object({ action: z.literal("rotate"), course: classKey }),
	z.object({
		action: z.literal("remove"),
		course: classKey,
		student: z.string().max(256),
	}),
	z.object({ action: z.literal("teacher"), ...lesson }),
	z.object({
		action: z.literal("publish"),
		...lesson,
		date: z.iso.date(),
		version: z.number().int(),
		live: z.boolean(),
		reviewed: z.unknown(),
	}),
	z.object({
		action: z.literal("date"),
		...lesson,
		date: z.iso.date(),
		version: z.number().int(),
	}),
	z.object({
		action: z.literal("deck"),
		...access,
		version: z.number().int().optional(),
	}),
	z.object({
		action: z.literal("feedback"),
		id,
		response: z.enum(["help", "ready"]),
	}),
	z.object({
		action: z.literal("ask"),
		...access,
		question: z.string().trim().min(1).max(1200),
		history: z
			.array(
				z.object({
					role: z.enum(["user", "assistant"]),
					text: z.string().max(1800),
				}),
			)
			.max(8),
	}),
]);
const headers = { "Cache-Control": "private, no-store" };
const json = (data: unknown, status = 200) =>
	Response.json(data, { status, headers });
export async function POST(request: Request) {
	if (
		request.headers.get("content-type")?.split(";")[0] !== "application/json" ||
		request.headers.get("sec-fetch-site") === "cross-site"
	)
		return json({ error: "Unsupported request." }, 403);
	const session = await auth.api.getSession({ headers: request.headers });
	if (!session) return json({ error: "Please sign in to continue." }, 401);
	const parsed = actions.safeParse(await request.json().catch(() => null));
	if (!parsed.success)
		return json({ error: "Check your entry and try again." }, 400);
	const a = parsed.data;
	const user = session.user.id;
	const db = school(ENV.DATABASE_URL, user);
	try {
		switch (a.action) {
			case "join":
				return json({ room: await db.join(a.code) });
			case "leave":
				await db.leave(a.id);
				return json({});
			case "signals":
				return json(await db.signals(a.course));
			case "calendar":
				return json(await db.calendar());
			case "room":
				return json(await db.overview(a.course));
			case "rotate":
				await db.rotate(a.course);
				return json(await db.overview(a.course));
			case "remove":
				await db.revoke(a.course, a.student);
				return json(await db.overview(a.course));
			case "teacher":
				return json(await db.teacher(a.course, a.lesson));
			case "date": {
				const r = await db.load(a.course, a.lesson);
				await db.write(r.id, a.version, { date: a.date });
				return json(await db.teacher(a.course, a.lesson));
			}
			case "publish": {
				await db.publish(
					a.course,
					a.lesson,
					a.version,
					a.date,
					a.live,
					a.reviewed as StudentLesson,
				);
				return json(await db.teacher(a.course, a.lesson));
			}
			case "feedback":
				await db.checkin(a.id, a.response);
				return json({});
			case "deck": {
				const { bytes, version } = await db.access(a.id, a.preview, true);
				if (a.preview && a.version !== undefined && a.version !== version)
					return json(
						{ error: "Refresh your draft before presenting it." },
						409,
					);
				if (!bytes) return json({ error: "Presentation unavailable." }, 404);
				return await deckResponse(bytes);
			}
			case "ask": {
				const { lesson, previous } = await db.access(a.id, a.preview);
				if (!lesson) return json({ error: "Lesson unavailable." }, 404);
				if (!(await plannerDb(ENV.DATABASE_URL, user).allowMessage()))
					return json(
						{ error: "Please take a break and try again in five minutes." },
						429,
					);
				const safe = safetyReply(a.question);
				if (safe) return json({ text: safe });
				const history = a.history.filter((t) => !safetyReply(t.text));
				const { text } = await generateText({
					model: "openai/gpt-5.4-mini",
					system: tutorInstructions(lesson.grade),
					prompt: JSON.stringify({
						lesson: studyContext(lesson),
						earlierPublishedObjectives: previous,
						previous: history,
						question: a.question,
					}),
					maxOutputTokens: 650,
					maxRetries: 1,
					abortSignal: AbortSignal.timeout(40000),
				});
				if (!text.trim()) throw Error("No reply");
				return json({ text: text.trim() });
			}
		}
	} catch (e) {
		if (e instanceof ClassroomError) return json({ error: e.message }, 409);
		console.error(
			"Classroom request failed",
			a.action,
			e instanceof Error ? e.name : "unknown",
		);
		return json(
			{
				error:
					a.action === "ask"
						? "Chalk couldn’t answer just now. Please try again."
						: "Couldn’t sync with your classroom. Please try again.",
			},
			503,
		);
	}
}
