import { Badge } from "@lesson-planner/ui/components/badge";
import { Button } from "@lesson-planner/ui/components/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuLabel,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuTrigger,
} from "@lesson-planner/ui/components/dropdown-menu";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
	InputGroupTextarea,
} from "@lesson-planner/ui/components/input-group";
import { Spinner } from "@lesson-planner/ui/components/spinner";
import { ClientError } from "eve/client";
import { idle } from "eve/events";
import { useEveAgent } from "eve/react";
import {
	ArrowUp,
	Calendar,
	ChevronDown,
	FileText,
	ListChecks,
	NotebookPen,
	Paperclip,
	Plus,
	Square,
	X,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import Markdown from "react-markdown";
import { z } from "zod";
import { Hint } from "./controls";
import {
	type Chat,
	type Course,
	type Entry,
	gradeName,
	lessonSchema,
	lessonText,
	type Mode,
	type Model,
	models,
	type Panel,
	type Plan,
	type Profile,
	states,
} from "./data";
import { LessonRow } from "./lessons";
import { preview } from "./preview";

type Props = {
	course: Course;
	chat: Chat;
	mode: Mode;
	profile: Profile;
	model: (m: Model) => void;
	panel: (p: Panel) => void;
	review: (p: Plan) => void;
	update: (fn: (chat: Chat) => Chat) => void;
};
const batch = z.object({ lessons: z.array(lessonSchema) });
const stages: Record<string, string> = {
	drafting: "Drafting lessons",
	reviewing: "Checking the sequence",
	revising: "Revising drafts",
};

async function token(id: string) {
	const res = await fetch("/api/planner/token", {
		method: "POST",
		headers: { "x-class-id": id },
	});
	if (!res.ok) throw Error("Please sign in again.");
	return (await res.json()).token as string;
}

export function Thread({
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
	const scroller = useRef<HTMLDivElement>(null);
	const follow = useRef(true);
	const live = mode === "live" || mode === "local";
	const [session] = useState(chat.sessionId);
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
		for (const message of messages)
			for (const part of message.parts) {
				if (
					part.type !== "tool" ||
					part.name !== "draft_lessons" ||
					part.state !== "completed"
				)
					continue;
				if (chat.plans.some((p) => p.id === part.callId + "-0")) continue;
				const result = batch.safeParse(part.output);
				if (result.success)
					for (const [i, lesson] of result.data.lessons.entries()) {
						found.push({
							...lesson,
							id: part.callId + "-" + i,
							grade: chat.grade,
							state: chat.state,
							approved: false,
						});
					}
			}
		if (found.length)
			update((c) => {
				const added = found.filter(
					(p) => !c.plans.some((old) => old.id === p.id),
				);
				return added.length ? { ...c, plans: [...c.plans, ...added] } : c;
			});
	}, [messages, chat.grade, chat.state, chat.plans, update]);
	useEffect(() => {
		if (!scroller.current || !follow.current) return;
		scroller.current.scrollTop = scroller.current.scrollHeight;
	}, [messages, chat.entries, chat.plans, busy]);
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
		setError("");
		setText("");
		follow.current = true;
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
		update((c) => ({ ...c, title }));
		try {
			await agent.send(message, {
				headers: { "x-chalk-model": profile.model },
				clientContext: {
					class: course.name,
					grade: gradeName(course.grade),
					state: states[course.state],
					durationMinutes: course.duration,
					teacherPreferences: profile.notes,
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
					currentDrafts: chat.plans.slice(-5).map((plan) => lessonText(plan)),
					precedingExamples: chat.entries.slice(-4).map((entry) => entry.text),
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
	function showPlan(plan: Plan, i: number, total: number) {
		return (
			<LessonRow
				key={plan.id}
				plan={plan}
				open={review}
				day={total > 1 ? i + 1 : undefined}
			/>
		);
	}
	const rows = chat.plans;
	return (
		<div className={blank ? "thread home" : "thread"}>
			{blank ? (
				<div className="intro">
					<Image
						unoptimized
						loading="eager"
						src="/apple.webp"
						alt=""
						width={300}
						height={200}
						className="mascot"
						fetchPriority="high"
					/>
					<h1>What are we teaching today?</h1>
				</div>
			) : (
				<div
					ref={scroller}
					className="conversation"
					onScroll={(e) => {
						const el = e.currentTarget;
						follow.current =
							el.scrollHeight - el.scrollTop - el.clientHeight < 80;
					}}
				>
					<div className="content">
						<h1 className={chat.sample ? undefined : "sr-only"}>
							{chat.title}
						</h1>
						{chat.sample && (
							<Badge variant="secondary" className="rounded-md">
								Example conversation
							</Badge>
						)}
						{savedEntries.map((entry) => (
							<div className={entry.role} key={entry.id}>
								{entry.role === "assistant" && (
									<strong className="author">Chalk</strong>
								)}
								<Markdown skipHtml disallowedElements={["img"]}>
									{entry.text}
								</Markdown>
								{entry.plans?.map((key, i) => {
									const plan = rows.find((p) => p.id === key);
									return plan && showPlan(plan, i, entry.plans?.length ?? 1);
								})}
							</div>
						))}
						{messages.map((message) => (
							<div key={message.id} className={message.role}>
								{message.role === "assistant" && (
									<strong className="author">Chalk</strong>
								)}
								{message.parts.map((part, i) => {
									if (part.type === "text")
										return (
											<Markdown
												key={part.id ?? i}
												skipHtml
												disallowedElements={["img"]}
											>
												{part.text}
											</Markdown>
										);
									if (part.type !== "tool") return null;
									if (part.name === "draft_lessons") {
										if (part.state === "failed")
											return (
												<p key={part.callId} className="error">
													The lesson review didn’t finish. Try again with a
													shorter request.
												</p>
											);
										const plans = rows.filter((p) =>
											p.id.startsWith(part.callId + "-"),
										);
										if (part.state === "completed")
											return plans.map((p, index) =>
												showPlan(p, index, plans.length),
											);
										const status = (part.output as { stage?: string })?.stage;
										return (
											<p key={part.callId} className="meta">
												{stages[status ?? ""] ?? "Outlining lessons"}…
											</p>
										);
									}
									if (
										part.state === "completed" &&
										/^(profile|classroom)__/.test(part.name)
									)
										return (
											<p className="meta" key={part.callId}>
												Updated{" "}
												{part.name.startsWith("profile") ? "teacher" : "class"}{" "}
												memory
											</p>
										);
									return null;
								})}
							</div>
						))}
						{busy && (
							<div role="status" className="thinking">
								<Spinner />
								Working on your request…
							</div>
						)}
						{agent.status === "resuming" && (
							<p role="status">Opening conversation…</p>
						)}
					</div>
				</div>
			)}
			<div className="composer-area">
				{expired ? (
					<div
						role="status"
						className="mb-3 flex items-center justify-between gap-2 text-sm"
					>
						This session has ended. Your saved lessons are still here.
						<Button variant="outline" size="sm" onClick={continueChat}>
							Continue chat
						</Button>
					</div>
				) : (
					(error || agent.error) && (
						<p className="error" role="alert">
							{error ||
								"Chalk couldn’t finish this request. Try again or start a new chat."}{" "}
							{mode === "guest" && <Link href="/login">Sign in</Link>}
						</p>
					)
				)}
				{!blank && mode === "preview" && (
					<p className="preview">
						Local preview · Editable templates only. AI and automatic memory are
						offline.
					</p>
				)}
				<InputGroup className="composer">
					{(course.syllabus || chat.standards.length > 0) && (
						<InputGroupAddon align="block-start" className="attached">
							{course.syllabus && (
								<InputGroupButton
									variant="secondary"
									type="button"
									onClick={() => panel("syllabus")}
								>
									<FileText />
									{course.syllabus.name}
								</InputGroupButton>
							)}
							{chat.standards.map((s) => (
								<InputGroupButton
									variant="secondary"
									key={s.id}
									type="button"
									title={"Remove " + s.text}
									onClick={() =>
										update((c) => ({
											...c,
											standards: c.standards.filter((t) => t.id !== s.id),
										}))
									}
								>
									{s.code === "Uncoded" ? s.text.slice(0, 30) : s.code}
									<X />
								</InputGroupButton>
							))}
						</InputGroupAddon>
					)}
					<InputGroupTextarea
						ref={input}
						aria-label="Message Chalk"
						rows={2}
						placeholder={
							blank
								? "Describe a lesson, a topic, or your whole week…"
								: "Ask a follow-up or request changes…"
						}
						maxLength={10000}
						value={text}
						onChange={(e) => setText(e.target.value)}
						onKeyDown={(e) => {
							if (
								e.key === "Enter" &&
								!e.shiftKey &&
								!e.nativeEvent.isComposing
							) {
								e.preventDefault();
								void send();
							}
						}}
					/>
					<InputGroupAddon align="block-end" className="tools">
						<Hint label="Attach syllabus">
							<InputGroupButton
								variant="outline"
								size="icon-sm"
								aria-label="Attach syllabus"
								className="add"
								onClick={() => panel("syllabus")}
							>
								<Plus />
							</InputGroupButton>
						</Hint>
						<Hint label="Select standards">
							<InputGroupButton
								variant="outline"
								size="sm"
								aria-label="Select standards"
								className="pick"
								onClick={() => panel("standards")}
							>
								<ListChecks />
								<span>Standards</span>
							</InputGroupButton>
						</Hint>
						<DropdownMenu>
							<DropdownMenuTrigger
								render={
									<InputGroupButton
										size="sm"
										aria-label="Choose model"
										className="model"
									/>
								}
							>
								<span className="truncate">{models[profile.model]}</span>
								<ChevronDown />
							</DropdownMenuTrigger>
							<DropdownMenuContent
								className="chalk-popup model-menu"
								align="end"
								side="top"
							>
								<DropdownMenuGroup>
									<DropdownMenuLabel>
										{mode === "preview"
											? "Model for live planning"
											: "Model for all agents"}
									</DropdownMenuLabel>
									<DropdownMenuRadioGroup
										value={profile.model}
										onValueChange={(key) => model(key as Model)}
									>
										{Object.entries(models).map(([key, name]) => (
											<DropdownMenuRadioItem key={key} value={key} closeOnClick>
												{name}
											</DropdownMenuRadioItem>
										))}
									</DropdownMenuRadioGroup>
								</DropdownMenuGroup>
							</DropdownMenuContent>
						</DropdownMenu>
						<Hint label={busy ? "Stop generating" : "Send message"}>
							<InputGroupButton
								variant="default"
								size="icon-sm"
								className="send"
								aria-label={busy ? "Stop generating" : "Send message"}
								disabled={
									agent.status === "resuming" || (!busy && !text.trim())
								}
								onClick={() => (busy ? void agent.cancel() : void send())}
							>
								{busy ? <Square fill="currentColor" /> : <ArrowUp />}
							</InputGroupButton>
						</Hint>
					</InputGroupAddon>
				</InputGroup>
				{blank && (
					<div className="starters">
						<Button
							variant="outline"
							onClick={() => starter("Plan a lesson on ")}
						>
							<NotebookPen />
							Plan a lesson
						</Button>
						<Button
							variant="outline"
							onClick={() => starter("Plan a week of lessons on ")}
						>
							<Calendar />
							Plan a week
						</Button>
						<Button variant="outline" onClick={() => panel("syllabus")}>
							<Paperclip />
							Use a syllabus
						</Button>
					</div>
				)}
			</div>
		</div>
	);
}
