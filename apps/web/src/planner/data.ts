import {
	defaultModel,
	type Lesson,
	type MaterialCounts,
	type Model,
	type previousGlm,
	type tokenPassModels,
} from "../../../../agent/lib/planning";

export {
	chooseFxModel,
	chooseModel,
	type Lesson,
	lessonSchema,
	type Model,
	materialCounts,
	models,
	openAIModels,
	previousGlm,
	tokenPassModels,
	tokenPassSelection,
} from "../../../../agent/lib/planning";

export const states: Record<string, string> = {
	al: "Alabama",
	ak: "Alaska",
	az: "Arizona",
	ar: "Arkansas",
	ca: "California",
	co: "Colorado",
	ct: "Connecticut",
	de: "Delaware",
	dc: "District of Columbia",
	fl: "Florida",
	ga: "Georgia",
	hi: "Hawaii",
	id: "Idaho",
	il: "Illinois",
	in: "Indiana",
	ia: "Iowa",
	ks: "Kansas",
	ky: "Kentucky",
	la: "Louisiana",
	me: "Maine",
	md: "Maryland",
	ma: "Massachusetts",
	mi: "Michigan",
	mn: "Minnesota",
	ms: "Mississippi",
	mo: "Missouri",
	mt: "Montana",
	ne: "Nebraska",
	nv: "Nevada",
	nh: "New Hampshire",
	nj: "New Jersey",
	nm: "New Mexico",
	ny: "New York",
	nc: "North Carolina",
	nd: "North Dakota",
	oh: "Ohio",
	ok: "Oklahoma",
	or: "Oregon",
	pa: "Pennsylvania",
	ri: "Rhode Island",
	sc: "South Carolina",
	sd: "South Dakota",
	tn: "Tennessee",
	tx: "Texas",
	ut: "Utah",
	vt: "Vermont",
	va: "Virginia",
	wa: "Washington",
	wv: "West Virginia",
	wi: "Wisconsin",
	wy: "Wyoming",
};
export const grades = [
	"K",
	...Array.from({ length: 12 }, (_, i) => String(i + 1)),
];
export function gradeName(n: string) {
	if (n === "K") return "Kindergarten";
	return n + ({ 1: "st", 2: "nd", 3: "rd" }[Number(n)] ?? "th") + " Grade";
}
export type Standard = {
	id: string;
	text: string;
	code: string;
	subject: string;
	grades: string[];
	domain?: string;
	source: string;
};
export type Syllabus = {
	id: string;
	name: string;
	text: string;
	position: string;
};
export type Classroom = { grade: string; state: string; standards: Standard[] };
export type Plan = Lesson & {
	counts?: MaterialCounts;
	sequenceDay?: number;
	id: string;
	grade: string;
	state: string;
	approved: boolean;
	sample?: boolean;
	preview?: boolean;
};
export type Entry = {
	id: string;
	role: "user" | "assistant";
	text: string;
	plans?: string[];
};
export type Chat = Classroom & {
	id: string;
	title: string;
	model?: Model | typeof previousGlm;
	fxModel?: keyof typeof tokenPassModels | typeof previousGlm;
	entries: Entry[];
	transcript?: Entry[];
	sessionId?: string;
	plans: Plan[];
	sample?: boolean;
};
export type Mode = "preview" | "guest" | "live" | "local";
export type Profile = {
	name: string;
	notes: string;
	model: Model | typeof previousGlm;
};
export type Note = { name: string; note: string };
export type Course = {
	id: string;
	name: string;
	grade: string;
	state: string;
	syllabus?: Syllabus;
	instructions: string;
	duration: number;
	chats: Chat[];
	active: string;
	draft: Chat;
};
export type Store = {
	profile: Profile;
	courses: Course[];
	current: string;
	notes: Record<string, Note[]>;
};
export type Panel =
	| "classroom"
	| "standards"
	| "syllabus"
	| "library"
	| "settings"
	| "class"
	| "create"
	| "memory"
	| null;

export function emptyChat(previous?: Classroom): Chat {
	return {
		id: "new",
		title: "",
		grade: previous?.grade ?? "5",
		state: previous?.state ?? "tn",
		standards: [],
		entries: [],
		plans: [],
	};
}
export const defaults: Profile = {
	name: "Teacher",
	notes: "",
	model: defaultModel,
};
export const minutes = (lesson: Lesson) =>
	lesson.steps.reduce((sum, step) => sum + step.minutes, 0);

export function lessonText(lesson: Lesson) {
	return [
		lesson.title,
		minutes(lesson) + " minutes",
		lesson.standards.join(", "),
		"Learning goal\n" + lesson.objective,
		"Before you start\n" + lesson.prior,
		"Why this works\n" + lesson.approach,
		"Materials\n" + lesson.materials.join(", "),
		...lesson.steps.map(
			(step) => step.title + " · " + step.minutes + " min\n" + step.detail,
		),
		"Support & extension\n" + lesson.support,
		"Exit ticket\n" + lesson.assessment,
	]
		.filter(Boolean)
		.join("\n\n");
}

export async function loadStandards(
	state: string,
	signal: AbortSignal,
): Promise<Standard[]> {
	const response = await fetch("/standards/" + state + ".json.gz", { signal });
	if (!response.ok) throw new Error("Missing standards");
	const bytes = new Uint8Array(await response.arrayBuffer());
	if (bytes[0] === 31 && bytes[1] === 139) {
		const stream = new Blob([bytes])
			.stream()
			.pipeThrough(new DecompressionStream("gzip"));
		return new Response(stream).json();
	}
	return JSON.parse(new TextDecoder().decode(bytes));
}
