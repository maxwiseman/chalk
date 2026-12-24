import { Badge } from "@lesson-planner/ui/components/badge";
import { Bubble, BubbleContent } from "@lesson-planner/ui/components/bubble";
import { Button } from "@lesson-planner/ui/components/button";
import {
	Marker,
	MarkerContent,
	MarkerIcon,
} from "@lesson-planner/ui/components/marker";
import {
	Message,
	MessageContent,
	MessageHeader,
} from "@lesson-planner/ui/components/message";
import {
	MessageScroller,
	MessageScrollerButton,
	MessageScrollerContent,
	MessageScrollerItem,
	MessageScrollerProvider,
	MessageScrollerViewport,
} from "@lesson-planner/ui/components/message-scroller";
import { Spinner } from "@lesson-planner/ui/components/spinner";
import { cn } from "@lesson-planner/ui/lib/utils";
import { ClientError } from "eve/client";
import { idle } from "eve/events";
import { useEveAgent } from "eve/react";
import { Brain, Calendar, NotebookPen, Paperclip, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { type ReactNode, useEffect, useRef, useState } from "react";
import Markdown from "react-markdown";
import { z } from "zod";
import { Composer } from "./composer";
import {
	type Chat,
	type Course,
	chooseModel,
	type Entry,
	gradeName,
	lessonSchema,
	lessonText,
	type Mode,
	type Model,
	materialCounts,
	type Panel,
	type Plan,
	type Profile,
	states,
	tokenPassSelection,
} from "./data";
import { LessonSet } from "./lessons";
import { preview } from "./preview";

type Props = {
	focus?: { plan: Plan; section: string; slide?: number };
	clearFocus: () => void;
	practice: { title: string; date: string; requests: number }[];
	course: Course;
	chat: Chat;
	mode: Mode;
	profile: Profile;
	model: (m: Model) => void;
	panel: (p: Panel) => void;
	review: (p: Plan) => void;
	update: (fn: (chat: Chat) => Chat) => void;
};
const batch = z.object({
	lessons: z.array(
		lessonSchema.extend({
			sequenceDay: z.number().int().min(1).max(5).optional(),
			slides: materialCounts.shape.slides.optional(),
			questions: materialCounts.shape.questions.optional(),
		}),
	),
});
const materialUpdate = z.object({
	lessonId: z.string(),
	counts: materialCounts,
});
const stages: Record<string, string> = {
	preparing: "Opening the Stage workspace",
	drafting: "Planning lessons, practice and slide activities",
	coding: "Lesson drafts saved · fx is building the presentations",
	checking: "Testing Stage presentations",
	repairing: "Repairing the presentation",
	saving: "Saving lesson materials",
	reviewing: "Checking the lesson and materials together",
	revising: "Revising drafts",
};

export async function token(id: string) {
	const res = await fetch("/api/planner/token", {
		method: "POST",
		headers: { "x-class-id": id },
	});
	if (!res.ok) throw Error("Please sign in again.");
	return (await res.json()).token as string;
}

function Turn({
	id,
	role,
	children,
}: {
	id: string;
	role: Entry["role"];
	children: ReactNode;
}) {
	const user = role === "user";
	return (
		<MessageScrollerItem messageId={id} scrollAnchor={user}>
			<Message align={user ? "end" : "start"} className="text-[0.9375rem]">
				<MessageContent className="gap-3">
					{user ? (
						<Bubble variant="secondary" align="end">
							<BubbleContent className="rounded-2xl px-4 py-2.5 text-[0.9375rem]">
								{children}
							</BubbleContent>
						</Bubble>
					) : (
						<>
							<MessageHeader className="font-heading text-foreground -mb-1.5 gap-2 px-0 text-base font-semibold tracking-tight">
								<Image
									unoptimized
									src="/book.svg"
									alt=""
									width={18}
									height={15}
								/>
								Chalk
							</MessageHeader>
							{children}
						</>
					)}
				</MessageContent>
			</Message>
		</MessageScrollerItem>
	);
}

function Prose({ children, plain }: { children: string; plain?: boolean }) {
	return (
		<div
			className={cn(
				"prose-chat leading-relaxed",
				plain && "whitespace-pre-wrap",
			)}
		>
			<Markdown skipHtml disallowedElements={["img"]}>
				{children}
			</Markdown>
		</div>
	);
}

export function Thread({
	focus,
	clearFocus,
	practice,
	course,
	chat,
	mode,
	profile,
	model,
	panel,
	review,
	update,
}: Props) {
	const [text, setText] = useState("");
	const [error, setError] = useState("");
	const input = useRef<HTMLTextAreaElement>(null);
	const live = mode === "live" || mode === "local";
	const selectedModel = chooseModel(chat.model ?? profile.model);
	const fxModel = tokenPassSelection(chat.fxModel);
	const [session] = useState(chat.sessionId);
	useEffect(() => {
		if (!focus) return;
		const timer = setTimeout(() => input.current?.focus(), 100);
		return () => clearTimeout(timer);
	}, [focus]);
	const agent = useEveAgent({
		auth: mode === "live" ? { bearer: () => token(course.id) } : undefined,
		initialSession:
			live && session ? { sessionId: session, streamIndex: 0 } : undefined,
		resume: live && !!session,
		followWhile: (view) => !idle(view),
		onSessionChange: (cursor) => {
			if (cursor?.sessionId)
				update((c) =>
					c.sessionId === cursor.sessionId
						? c
						: { ...c, sessionId: cursor.sessionId },
				);
		},
	});
	const busy = agent.status === "busy";
	const blank = !chat.title && !agent.messages.length;
	const messages = agent.messages;
	const expired =
		ClientError.is(agent.error) &&
		(agent.error.status === 404 ||
			agent.error.status === 410 ||
			agent.error.code === "session_not_active" ||
			agent.error.code === "session_stranded");
	// Keep the teacher-visible conversation in the workspace. Eve's stream can
	// expire after an inactive period. Never persist hidden traces, raw tool
	// payloads or a second copy of each lesson.
	useEffect(() => {
		if (agent.status !== "idle" || !messages.length || agent.error) return;
		const transcript: Entry[] = [];
		for (const message of messages) {
			const plans: string[] = [];
			const text: string[] = [];
			for (const part of message.parts) {
				if (part.type === "text") text.push(part.text);
				if (
					part.type === "tool" &&
					part.name === "draft_lessons" &&
					part.state === "completed"
				) {
					for (const plan of chat.plans)
						if (plan.id.startsWith(part.callId + "-")) plans.push(plan.id);
				}
			}
			if (text.length || plans.length)
				transcript.push({
					id: message.id,
					role: message.role === "user" ? "user" : "assistant",
					text: text.join("\n\n"),
					plans,
				});
		}
		if (
			transcript.length &&
			(transcript.length !== chat.transcript?.length ||
				transcript.some((item, index) => {
					const saved = chat.transcript?.[index];
					return (
						item.id !== saved?.id ||
						item.text !== saved.text ||
						item.role !== saved.role ||
						item.plans?.join() !== saved.plans?.join()
					);
				}))
		)
			update((c) => ({ ...c, transcript }));
	}, [
		agent.status,
		agent.error,
		messages,
		chat.plans,
		chat.transcript,
		update,
	]);
	const savedEntries = messages.length
		? chat.entries
		: [...chat.entries, ...(chat.transcript ?? [])];
	function continueChat() {
		agent.newSession();
		setError("");
		update((c) => ({
			...c,
			sessionId: undefined,
			entries: [...c.entries, ...(c.transcript ?? [])],
			transcript: undefined,
		}));
		input.current?.focus();
	}
	useEffect(() => {
		if (!messages.length) return;
		const found: Plan[] = [];
		const changed = new Map<string, NonNullable<Plan["counts"]>>();
		for (const message of messages)
			for (const part of message.parts) {
				if (
					part.type === "tool" &&
					part.name === "write_materials" &&
					part.state === "completed"
				) {
					const result = materialUpdate.safeParse(part.output);
					if (result.success) {
						const { lessonId, counts } = result.data;
						const last =
							changed.get(lessonId) ??
							chat.plans.find((p) => p.id === lessonId)?.counts;
						if (!last || last.version < counts.version)
							changed.set(lessonId, counts);
					}
					continue;
				}
				if (
					part.type !== "tool" ||
					part.name !== "draft_lessons" ||
					part.state !== "completed"
				)
					continue;
				if (chat.plans.some((p) => p.id === part.callId + "-0" && p.counts))
					continue;
				const result = batch.safeParse(part.output);
				if (result.success)
					for (const [
						i,
						{ slides, questions, ...lesson },
					] of result.data.lessons.entries()) {
						const id = part.callId + "-" + i;
						if (
							slides !== undefined &&
							questions !== undefined &&
							!changed.has(id)
						)
							changed.set(id, { slides, questions, version: 1 });
						if (chat.plans.some((p) => p.id === id)) continue;
						found.push({
							...lesson,
							id,
							grade: chat.grade,
							state: chat.state,
							approved: false,
						});
					}
			}
		if (found.length || changed.size)
			update((c) => {
				const added = found.filter(
					(p) => !c.plans.some((old) => old.id === p.id),
				);
				let updated = added.length > 0;
				const plans = [...c.plans, ...added].map((p) => {
					const counts = changed.get(p.id);
					if (!counts || counts.version <= (p.counts?.version ?? 0)) return p;
					updated = true;
					return { ...p, counts };
				});
				return updated ? { ...c, plans } : c;
			});
	}, [messages, chat.grade, chat.state, chat.plans, update]);
	useEffect(() => {
		if (mode !== "live") return;
		try {
			const prompt = sessionStorage.getItem("chalk.pendingPrompt");
			if (prompt) {
				setText(prompt);
				sessionStorage.removeItem("chalk.pendingPrompt");
				input.current?.focus();
			}
		} catch {
			/* The browser disallows session storage. */
		}
	}, [mode]);
	function starter(value: string) {
		setText(value);
		input.current?.focus();
	}
	async function send() {
		const message = text.trim();
		if (!message || busy || agent.status === "resuming") return;
		if (mode === "guest") {
			try {
				sessionStorage.setItem("chalk.pendingPrompt", text);
				window.location.assign("/login");
			} catch {
				setError(
					"Sign in to start planning. Copy your prompt first, since this browser blocks storage.",
				);
			}
			return;
		}
		const id = crypto.randomUUID();
		if (focus) clearFocus();
		setError("");
		setText("");
		const title =
			chat.title ||
			(message.length <= 66
				? message
				: message.slice(0, 66).replace(/\s+\S*$/, "") + "…");
		if (!live) {
			const response = preview(message, course, chat, id);
			update((c) => ({
				...c,
				title,
				entries: [
					...c.entries,
					{ id: id + "u", role: "user", text: message },
					{ ...response, plans: response.plans.map((p) => p.id) },
				],
				plans: [...c.plans, ...response.plans],
			}));
			return;
		}
		// Eve pins sessions and their writable sandboxes to their starting
		// deployment. Resume an older lesson-only conversation on the current
		// agent at its next message, after its visible history has been saved.
		let history = chat.entries;
		if (
			mode === "live" &&
			chat.sessionId &&
			chat.transcript?.length &&
			messages.some((m) =>
				m.parts.some((part) => {
					if (
						part.type !== "tool" ||
						part.name !== "draft_lessons" ||
						part.state !== "completed"
					)
						return false;
					const output = batch.safeParse(part.output);
					return (
						output.success &&
						output.data.lessons.some(
							(lesson) =>
								lesson.slides === undefined && lesson.questions === undefined,
						)
					);
				}),
			)
		) {
			history = [...chat.entries, ...chat.transcript];
			continueChat();
		}
		update((c) => ({ ...c, title }));
		try {
			await agent.send(message, {
				headers: {
					"x-chalk-model": selectedModel,
					...(fxModel ? { "x-chalk-fx-model": fxModel } : {}),
				},
				clientContext: {
					focusedLesson: focus
						? {
								lessonId: focus.plan.id,
								section: focus.section,
								slide: focus.slide ?? null,
								text: lessonText(focus.plan),
							}
						: null,
					class: course.name,
					grade: gradeName(course.grade),
					state: states[course.state],
					durationMinutes: course.duration,
					teacherPreferences: profile.notes,
					practiceRequests: practice.map(({ title, date, requests }) => ({
						title,
						date,
						requests,
					})),
					classInstructions: course.instructions,
					standards: chat.standards.map((s) => ({
						code: s.code === "Uncoded" ? null : s.code,
						text: s.text,
						subject: s.subject,
						grades: s.grades,
					})),
					syllabus: course.syllabus
						? {
								text: course.syllabus.text,
								currentPosition: course.syllabus.position,
							}
						: null,
					today: new Date().toLocaleDateString("en-CA"),
					currentDrafts: chat.plans
						.slice(-5)
						.map((plan) => ({ lessonId: plan.id, text: lessonText(plan) })),
					precedingExamples: history.slice(-4).map((entry) => entry.text),
				},
			});
		} catch (err) {
			setError(
				ClientError.is(err) && err.status === 429
					? "You’ve sent several messages in a row. Try again in five minutes."
					: "Couldn’t send your message. Check the connection and try again.",
			);
			setText(message);
		}
	}
	const starters = [
		{
			label: "Plan a lesson",
			icon: NotebookPen,
			color: "text-primary",
			run: () => starter("Plan a lesson on "),
		},
		{
			label: "Plan a week",
			icon: Calendar,
			color: "text-sky-600 dark:text-sky-400",
			run: () => starter("Plan a week of lessons on "),
		},
		{
			label: "Use a syllabus",
			icon: Paperclip,
			color: "text-lime-700 dark:text-lime-400",
			run: () => panel("syllabus"),
		},
	];
	// The stage of the lesson set being written, if there is one.
	const drafting = messages
		.at(-1)
		?.parts.findLast(
			(part) =>
				part.type === "tool" &&
				part.name === "draft_lessons" &&
				part.state !== "completed" &&
				part.state !== "failed",
		);
	const stage =
		drafting?.type === "tool"
			? (stages[(drafting.output as { stage?: string })?.stage ?? ""] ??
				"Outlining lessons")
			: "Thinking";
	const lessons = (ids: string[] = []) =>
		ids.flatMap((id) => chat.plans.find((p) => p.id === id) ?? []);
	return (
		<div className="flex min-h-0 flex-1 flex-col">
			{blank ? (
				<div className="flex min-h-fit flex-1 flex-col items-center justify-end px-5 pt-6 text-center">
					<Image
						unoptimized
						loading="eager"
						src="/apple.webp"
						alt=""
						width={300}
						height={200}
						className="mascot-outline h-[clamp(5.5rem,20dvh,11.5rem)] w-auto object-contain"
						fetchPriority="high"
					/>
					<h1 className="font-heading mt-4 mb-7 text-[2rem] leading-tight font-medium tracking-tight text-balance @2xl/main:text-5xl">
						What are we teaching today?
					</h1>
				</div>
			) : (
				<MessageScrollerProvider
					autoScroll
					defaultScrollPosition="last-anchor"
					scrollMargin={24}
				>
					<MessageScroller className="flex-1">
						<h1 className="sr-only">{chat.title}</h1>
						<MessageScrollerViewport>
							<MessageScrollerContent
								aria-busy={busy}
								className="mx-auto w-full max-w-3xl px-4 pt-4 pb-10 @2xl/main:px-6"
							>
								{chat.sample && (
									<Badge
										variant="outline"
										className="text-muted-foreground mx-auto"
									>
										Example conversation
									</Badge>
								)}
								{savedEntries.map((entry) => (
									<Turn key={entry.id} id={entry.id} role={entry.role}>
										<LessonSet plans={lessons(entry.plans)} open={review} />
										{entry.text && (
											<Prose plain={entry.role === "user"}>{entry.text}</Prose>
										)}
									</Turn>
								))}
								{messages.map((message) => (
									<Turn
										key={message.id}
										id={message.id}
										role={message.role === "user" ? "user" : "assistant"}
									>
										{message.parts.map((part, i) => {
											if (part.type === "text")
												return (
													<Prose
														key={part.id ?? i}
														plain={message.role === "user"}
													>
														{part.text}
													</Prose>
												);
											if (part.type !== "tool") return null;
											if (
												part.name === "write_materials" &&
												part.state === "completed"
											) {
												const result = part.output as { lessonId?: string };
												const plan = chat.plans.find(
													(p) => p.id === result?.lessonId,
												);
												if (plan)
													return (
														<Button
															key={part.callId}
															variant="outline"
															onClick={() => review(plan)}
														>
															Review lesson
														</Button>
													);
											}
											if (part.name === "draft_lessons") {
												if (part.state === "failed")
													return (
														<p
															key={part.callId}
															className="text-destructive text-sm"
														>
															The lesson review didn’t finish. Try again with a
															shorter request.
														</p>
													);
												if (part.state !== "completed") return null;
												return (
													<LessonSet
														key={part.callId}
														plans={chat.plans.filter((p) =>
															p.id.startsWith(part.callId + "-"),
														)}
														open={review}
													/>
												);
											}
											if (
												part.state === "completed" &&
												/^(profile|classroom)__/.test(part.name)
											)
												return (
													<Marker key={part.callId}>
														<MarkerIcon>
															<Brain />
														</MarkerIcon>
														<MarkerContent>
															Updated{" "}
															{part.name.startsWith("profile")
																? "teacher"
																: "class"}{" "}
															memory
														</MarkerContent>
													</Marker>
												);
											return null;
										})}
									</Turn>
								))}
								{(busy || agent.status === "resuming") && (
									<Marker role="status">
										<MarkerIcon>
											<Spinner />
										</MarkerIcon>
										<MarkerContent className="shimmer">
											{busy ? stage : "Opening conversation"}…
										</MarkerContent>
									</Marker>
								)}
								{busy && drafting?.type === "tool" && (
									<p className="text-muted-foreground ml-7 text-xs leading-relaxed">
										This can take a few minutes. You can switch chats and come
										back.
									</p>
								)}
							</MessageScrollerContent>
						</MessageScrollerViewport>
						<MessageScrollerButton className="rounded-full shadow-sm" />
					</MessageScroller>
				</MessageScrollerProvider>
			)}
			<div className="mx-auto w-full max-w-3xl shrink-0 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] @2xl/main:px-6">
				{expired ? (
					<div
						role="status"
						className="bg-card mb-3 flex items-center justify-between gap-3 rounded-lg border py-2 pr-2 pl-4 text-sm"
					>
						This session has ended. Your saved lessons are still here.
						<Button variant="outline" size="sm" onClick={continueChat}>
							Continue chat
						</Button>
					</div>
				) : (
					(error || agent.error) && (
						<p className="text-destructive mb-3 px-1 text-sm" role="alert">
							{error ||
								"Chalk couldn’t finish this request. Try again or start a new chat."}{" "}
							{mode === "guest" && (
								<Link
									className="font-medium underline underline-offset-4"
									href="/login"
								>
									Sign in
								</Link>
							)}
						</p>
					)
				)}
				{focus && (
					<div className="bg-card mb-2 flex min-w-0 items-center gap-2 rounded-lg border py-1 pr-1 pl-3 text-sm">
						<NotebookPen className="text-brand-strong size-4 shrink-0" />
						<Button
							variant="link"
							className="text-foreground min-w-0 flex-1 justify-start p-0 text-left"
							size="sm"
							onClick={() => review(focus.plan)}
						>
							<span className="truncate">
								{focus.plan.title}
								{focus.section === "stage"
									? focus.slide
										? " · Slide " + focus.slide
										: " · Stage"
									: focus.section === "worksheet"
										? " · Worksheet"
										: ""}
							</span>
						</Button>
						<Button
							size="icon-xs"
							variant="ghost"
							aria-label="Remove lesson context"
							onClick={clearFocus}
						>
							<X />
						</Button>
					</div>
				)}
				<Composer
					ref={input}
					text={text}
					setText={setText}
					send={() => void send()}
					stop={() => void agent.cancel()}
					busy={busy}
					blocked={agent.status === "resuming"}
					home={blank}
					mode={mode}
					model={selectedModel}
					fxModel={fxModel}
					setFxModel={(fxModel) => update((c) => ({ ...c, fxModel }))}
					setModel={(next) => {
						if (chat.model) update((c) => ({ ...c, model: next }));
						else model(next);
					}}
					panel={panel}
					syllabus={course.syllabus}
					standards={chat.standards}
					removeStandard={(id) =>
						update((c) => ({
							...c,
							standards: c.standards.filter((s) => s.id !== id),
						}))
					}
				/>
				{!blank && mode === "preview" && (
					<p className="text-muted-foreground mt-2.5 text-center text-xs">
						Local preview with editable templates. AI and automatic memory are
						offline.
					</p>
				)}
			</div>
			{blank && (
				<div className="flex flex-[0.6] flex-wrap content-start justify-center gap-2 px-4 pt-2 pb-6">
					{starters.map(({ label, icon: Icon, color, run }) => (
						<Button
							key={label}
							variant="outline"
							className="rounded-full bg-transparent px-3.5 font-normal shadow-none"
							onClick={run}
						>
							<Icon className={color} />
							{label}
						</Button>
					))}
					{(mode === "guest" || mode === "preview") && (
						<div className="mt-2 w-full text-center text-sm">
							<Link
								className="text-muted-foreground hover:text-foreground underline underline-offset-4"
								href="/example"
							>
								Explore a lesson with slides and practice
							</Link>
						</div>
					)}
				</div>
			)}
		</div>
	);
}
