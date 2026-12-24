import { z } from "zod";

const line = (length: number) => z.string().trim().min(1).max(length);
// Transcripts for already-published v1 decks. All new decks use the Stage
// program's own draw commands and titles, regardless of the interaction.
type LegacySlide = {
	title: string;
	prompt: string;
	reveal: string;
	kind: "choice" | "reveal" | "bar";
	choices: string[];
	correct: number;
	parts: number;
};
export const worksheetSchema = z.object({
	title: line(120),
	directions: line(650),
	questions: z
		.array(z.object({ prompt: line(700), answer: line(700) }))
		.min(1)
		.max(16),
});

export type Worksheet = z.infer<typeof worksheetSchema>;
export const stageSummary = z.object({
	slides: z
		.array(
			z.object({
				key: line(120),
				title: line(200),
				body: z.string().max(1500),
			}),
		)
		.min(1)
		.max(64),
	features: z.array(z.enum(["3D", "controls", "physics", "shader"])).max(4),
});
export type StageSummary = z.infer<typeof stageSummary>;
export type Draft = {
	stage?: StageSummary;
	program?: Record<string, string>;
	stageIssue?: string;
	date?: string;
	slides?: LegacySlide[];
	worksheet?: Worksheet;
	recap?: string;
};
export type LessonInfo = {
	id: string;
	title: string;
	objective: string;
	grade: string;
	standards: string[];
};
export type StudentLesson = {
	id: string;
	title: string;
	grade: string;
	objective: string;
	date: string;
	standards: string[];
	room: string;
	name: string;
	stage?: StageSummary;
	recap?: string;
	slides?: LegacySlide[];
	worksheet?: Pick<Worksheet, "title" | "directions"> & {
		questions: { prompt: string }[];
	};
	response?: string;
};
export type Room = { id: string; name: string; grade: string };
export type TeacherRoom = Room & {
	code: string;
	members: { id: string; name: string }[];
};
export type TeacherLesson = {
	id: string;
	room: TeacherRoom;
	draft: Draft;
	version: number;
	publishedDate?: string;
	preview: StudentLesson;
	help: number;
	ready: number;
};
export type CalendarData = {
	teacher: boolean;
	classes: Room[];
	lessons: StudentLesson[];
};

// Explicit allowlist, including nested questions. A stored snapshot stays fixed until republished.
export function forStudents(
	id: string,
	room: Room,
	plan: LessonInfo,
	draft: Draft,
): StudentLesson {
	const sheet = draft.worksheet;
	return {
		id,
		room: room.id,
		name: room.name,
		title: plan.title,
		objective: plan.objective,
		grade: room.grade,
		standards: plan.standards,
		date: draft.date ?? "",
		recap: draft.recap,
		stage: draft.stage ? stageSummary.parse(draft.stage) : undefined,
		slides: draft.slides?.map(
			({ title, kind, prompt, reveal, choices, correct, parts }) => ({
				title,
				kind,
				prompt,
				reveal,
				choices,
				correct,
				parts,
			}),
		),
		worksheet: sheet && {
			title: sheet.title,
			directions: sheet.directions,
			questions: sheet.questions.map(({ prompt }) => ({ prompt })),
		},
	};
}
