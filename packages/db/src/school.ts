import { randomBytes, randomUUID } from "node:crypto";
import { neon } from "@neondatabase/serverless";
import { discardDeck } from "./deck";
import {
	type CalendarData,
	type Draft,
	forStudents,
	type LessonInfo,
	type Room,
	type StudentLesson,
	type TeacherLesson,
	type TeacherRoom,
} from "./materials";
import { plannerDb } from "./planner";

type Course = {
	id: string;
	name: string;
	grade: string;
	chats: { plans: LessonInfo[] }[];
};
const invite = () => randomBytes(6).toString("hex").toUpperCase();
export class ClassroomError extends Error {}

export function school(url: string, owner: string) {
	const sql = neon(url);
	async function course(key: string) {
		const db = plannerDb(url, owner);
		if (await db.learnerOnly())
			throw new ClassroomError("Open your student calendar.");
		const workspace = await db.load();
		const item = (
			workspace?.content as { courses: Course[] } | undefined
		)?.courses.find((c) => c.id === key);
		if (!item)
			throw new ClassroomError("Class not saved. Wait a moment and try again.");
		return item;
	}
	async function openRoom(c: Course) {
		const [row] =
			await sql`INSERT INTO chalk_class(id,owner,course,name,grade,code)
 VALUES(${randomUUID()},${owner},${c.id},${c.name},${c.grade},${invite()})
 ON CONFLICT(owner,course) DO UPDATE SET name=excluded.name,grade=excluded.grade
 RETURNING id,name,grade,code`;
		return row as Room & { code: string };
	}
	async function load(key: string, lesson: string) {
		const c = await course(key);
		const plan = c.chats.flatMap((t) => t.plans).find((p) => p.id === lesson);
		if (!plan)
			throw new ClassroomError("Lesson not saved. Reopen it after syncing.");
		const room = await openRoom(c);
		const [record] =
			await sql`INSERT INTO chalk_resource(id,room,lesson) VALUES(${randomUUID()},${room.id},${lesson})
 ON CONFLICT(room,lesson) DO UPDATE SET draft=chalk_resource.draft-'_pending' RETURNING id,draft,version,published->>'date' AS date`;
		const r = record as {
			id: string;
			draft: Draft;
			version: number;
			date: string | null;
		};
		return {
			room,
			plan,
			...r,
			preview: forStudents(r.id, room, plan, r.draft),
		};
	}
	// The workflow can finish while the teacher's tab is closed. During the
	// gap before the workspace receives the plan, only its originating Eve
	// session can reopen it. A regular load uses the workspace's saved edits
	// and drops the temporary copy, without touching the material version.
	async function forAgent(key: string, lesson: string, session: string) {
		const [pending] =
			await sql`SELECT r.id, r.version, r.draft-'_pending' AS draft,
 r.draft->'_pending'->'plan' AS plan FROM chalk_resource r
 JOIN chalk_class c ON c.id=r.room
 WHERE c.owner=${owner} AND c.course=${key} AND r.lesson=${lesson}
 AND r.draft->'_pending'->>'session'=${session} AND r.published IS NULL`;
		if (pending) {
			await course(key);
			return pending as {
				id: string;
				version: number;
				draft: Draft;
				plan: unknown;
			};
		}
		return load(key, lesson);
	}
	async function members(room: string) {
		return (await sql`SELECT u.id,u.name FROM chalk_enrollment e JOIN "user" u ON u.id=e.student WHERE e.room=${room} ORDER BY u.name`) as TeacherRoom["members"];
	}
	async function overview(key: string) {
		const room = await openRoom(await course(key));
		const [people, lessons] = await Promise.all([
			members(room.id),
			sql`SELECT r.lesson,r.published->>'date' AS date,r.published->>'title' AS title,
 count(*) FILTER(WHERE x.response='help')::int AS help, count(*) FILTER(WHERE x.response='ready')::int AS ready
 FROM chalk_resource r LEFT JOIN chalk_checkin x ON x.resource=r.id AND EXISTS (SELECT FROM chalk_enrollment e WHERE e.room=r.room AND e.student=x.student)
 WHERE r.room=${room.id} AND r.published IS NOT NULL GROUP BY r.id ORDER BY date`,
		]);
		return {
			...room,
			members: people,
			lessons: lessons as {
				lesson: string;
				date: string;
				title: string;
				ready: number;
				help: number;
			}[],
		};
	}
	async function teacher(key: string, lesson: string): Promise<TeacherLesson> {
		const r = await load(key, lesson);
		const [people, [counts]] = await Promise.all([
			members(r.room.id),
			sql`SELECT count(*) FILTER(WHERE response='help')::int AS help,
 count(*) FILTER(WHERE response='ready')::int AS ready FROM chalk_checkin WHERE resource=${r.id} AND student IN (SELECT student FROM chalk_enrollment WHERE room=${r.room.id})`,
		]);
		return {
			id: r.id,
			room: { ...r.room, members: people },
			draft: { ...r.draft, program: undefined },
			version: r.version,
			publishedDate: r.date ?? undefined,
			preview: r.preview,
			help: counts?.help,
			ready: counts?.ready,
		};
	}
	// A planning workflow finishes before the browser receives its tool output.
	// Bind the artifacts by Eve call ID and day, without racing the client-side
	// workspace save or rewriting drafts on replay.
	async function attach(
		key: string,
		lesson: string,
		draft: Draft,
		artifact?: string,
		pending?: {
			session: string;
			plan: Record<string, unknown>;
			provisional?: boolean;
		},
	) {
		if (Boolean(draft.stage) !== Boolean(artifact))
			throw new ClassroomError("Deck is incomplete.");
		const room = await openRoom(await course(key));
		const saved =
			await sql`INSERT INTO chalk_resource(id,room,lesson,draft,wasm)
 VALUES(${randomUUID()},${room.id},${lesson},${JSON.stringify({ ...draft, _pending: pending })}::jsonb,${artifact ?? null})
 ON CONFLICT(room,lesson) DO UPDATE SET draft=excluded.draft,wasm=excluded.wasm
 WHERE chalk_resource.version=1 AND chalk_resource.published IS NULL
 AND chalk_resource.draft->'_pending'->>'provisional'='true'
 AND excluded.draft->'_pending'->>'provisional'='false'
 AND chalk_resource.draft->'_pending'->>'session'=excluded.draft->'_pending'->>'session'
 RETURNING id`;
		if (!saved.length && artifact?.startsWith("blob:")) await retire(artifact);
	}
	async function retire(ref?: string) {
		if (!ref?.startsWith("blob:")) return;
		try {
			const rows =
				await sql`SELECT 1 FROM chalk_resource WHERE wasm=${ref} OR live_wasm=${ref} LIMIT 1`;
			if (!rows.length) await discardDeck(ref);
		} catch {
			console.warn("Could not retire replaced Stage bundle");
		}
	}
	async function write(
		id: string,
		version: number,
		patch: Draft,
		wasm?: string,
	) {
		if (!!(patch.slides || patch.stage) !== !!wasm)
			throw new ClassroomError("Deck is incomplete.");
		const [prior] = wasm
			? await sql`SELECT CASE WHEN wasm LIKE 'blob:%' THEN wasm END AS asset FROM chalk_resource WHERE id=${id} AND room IN (SELECT id FROM chalk_class WHERE owner=${owner})`
			: [];
		const changed =
			await sql`UPDATE chalk_resource SET draft=(CASE WHEN ${!!patch.stage} THEN draft-'slides'-'stageIssue' ELSE draft END) || ${JSON.stringify(patch)}::jsonb, wasm=coalesce(${wasm ?? null},wasm),version=version+1
 WHERE id=${id} AND version=${version} AND room IN (SELECT id FROM chalk_class WHERE owner=${owner}) RETURNING version`;
		if (!changed.length) {
			await retire(wasm);
			throw new ClassroomError("This draft changed. Reload before saving.");
		}
		await retire(prior?.asset);
	}
	async function publish(
		key: string,
		lesson: string,
		version: number,
		date: string,
		live: boolean,
		reviewed?: StudentLesson,
	) {
		const r = await load(key, lesson);
		const next = { ...r.preview, date };
		if (live && JSON.stringify(reviewed) !== JSON.stringify(next))
			throw new ClassroomError(
				"Lesson changed. Reload to review it before publishing.",
			);
		const [prior] =
			await sql`SELECT CASE WHEN live_wasm LIKE 'blob:%' THEN live_wasm END AS asset FROM chalk_resource WHERE id=${r.id}`;
		const changed =
			await sql`UPDATE chalk_resource SET published=${live ? JSON.stringify(next) : null}::jsonb,
 live_wasm=CASE WHEN ${live} THEN wasm ELSE NULL END,
 draft=jsonb_set(draft,'{date}',to_jsonb(${date}::text)),version=version+1 WHERE id=${r.id} AND version=${version} RETURNING id`;
		if (!changed.length)
			throw new ClassroomError("This draft changed. Reload before publishing.");
		await retire(prior?.asset);
	}
	async function calendar(): Promise<CalendarData> {
		const [classes, items, teacher] = await Promise.all([
			sql`SELECT c.id,c.name,c.grade FROM chalk_class c JOIN chalk_enrollment e ON c.id=e.room WHERE e.student=${owner} ORDER BY c.name`,
			sql`SELECT r.published,x.response FROM chalk_resource r JOIN chalk_enrollment e ON e.room=r.room
 LEFT JOIN chalk_checkin x ON x.resource=r.id AND x.student=e.student
 WHERE e.student=${owner} AND r.published IS NOT NULL ORDER BY r.published->>'date'`,
			sql`SELECT 1 FROM chalk_class WHERE owner=${owner} LIMIT 1`,
		]);
		return {
			teacher: teacher.length > 0,
			classes: classes as Room[],
			lessons: items.map((r) => ({ ...r.published, response: r.response })),
		};
	}
	async function access(id: string, preview: boolean, deck = false) {
		const [row] = preview
			? await sql`SELECT c.course,r.lesson,r.version,CASE WHEN ${deck} THEN r.wasm END AS bytes FROM chalk_resource r JOIN chalk_class c ON c.id=r.room WHERE c.owner=${owner} AND r.id=${id}`
			: await sql`SELECT r.published,CASE WHEN ${deck} THEN r.live_wasm END AS bytes FROM chalk_resource r JOIN chalk_enrollment e ON e.room=r.room WHERE e.student=${owner} AND r.id=${id} AND r.published IS NOT NULL`;
		if (!row) throw new ClassroomError("Lesson unavailable.");
		if (deck)
			return {
				lesson: undefined,
				bytes: row.bytes as string | null,
				version: row.version as number | undefined,
			};
		const lesson: StudentLesson = preview
			? (await load(row.course, row.lesson)).preview
			: row.published;
		// Give the tutor a short, class-only progression, without assuming mastery.
		const previous = lesson.date
			? await sql`SELECT left(published->>'title',150) AS title,left(published->>'objective',500) AS objective
 FROM chalk_resource WHERE room=${lesson.room} AND id<>${id} AND published->>'date'<${lesson.date}
 ORDER BY published->>'date' DESC LIMIT 3`
			: [];
		return { lesson, previous };
	}
	return {
		async signals(key: string) {
			return (await sql`SELECT r.published->>'title' AS title,r.published->>'date' AS date,count(*)::int AS requests
 FROM chalk_class c JOIN chalk_resource r ON r.room=c.id JOIN chalk_checkin x ON x.resource=r.id JOIN chalk_enrollment e ON e.room=c.id AND x.student=e.student
 WHERE c.owner=${owner} AND c.course=${key} AND r.published IS NOT NULL AND x.response='help'
 GROUP BY r.id HAVING count(*)>=3 ORDER BY date DESC LIMIT 5`) as {
				title: string;
				date: string;
				requests: number;
			}[];
		},
		overview,
		attach,
		forAgent,
		load,
		teacher,
		write,
		publish,
		calendar,
		access,
		async rotate(key: string) {
			await sql`UPDATE chalk_class SET code=${invite()} WHERE owner=${owner} AND course=${key}`;
		},
		async revoke(key: string, student: string) {
			await sql`DELETE FROM chalk_enrollment WHERE student=${student} AND room IN(SELECT id FROM chalk_class WHERE owner=${owner} AND course=${key})`;
		},
		async join(code: string) {
			const [r] =
				await sql`INSERT INTO chalk_enrollment(room,student) SELECT id,${owner} FROM chalk_class WHERE code=${code} AND owner<>${owner}
 ON CONFLICT(room,student) DO UPDATE SET room=excluded.room RETURNING room`;
			if (!r)
				throw new ClassroomError(
					"Check the class code. Teachers can preview their own lessons from the planner.",
				);
			return r.room as string;
		},
		async leave(id: string) {
			await sql`DELETE FROM chalk_enrollment WHERE student=${owner} AND room=${id}`;
		},
		async checkin(id: string, response: string) {
			const result =
				await sql`INSERT INTO chalk_checkin(resource,student,response)
 SELECT r.id,${owner},${response} FROM chalk_resource r JOIN chalk_enrollment e ON e.room=r.room
 WHERE r.id=${id} AND e.student=${owner} AND r.published IS NOT NULL
 ON CONFLICT(resource,student) DO UPDATE SET response=excluded.response RETURNING resource`;
			if (!result.length) throw new ClassroomError("Lesson unavailable.");
		},
	};
}
