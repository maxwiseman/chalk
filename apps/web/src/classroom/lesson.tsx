"use client";
import type { StudentLesson, Worksheet } from "@lesson-planner/db/materials";
import { Button } from "@lesson-planner/ui/components/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuTrigger,
} from "@lesson-planner/ui/components/dropdown-menu";
import { Spinner } from "@lesson-planner/ui/components/spinner";
import { Textarea } from "@lesson-planner/ui/components/textarea";
import { Toggle } from "@lesson-planner/ui/components/toggle";
import { cn } from "@lesson-planner/ui/lib/utils";
import {
	ArrowUp,
	Check,
	ChevronDown,
	Download,
	Expand,
	Hand,
	KeyRound,
	MessageCircle,
	Presentation,
	Printer,
} from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";
import { request } from "./client";
import { download, numberedPrompt, printSheet } from "./export";
import type { Turn } from "./tutor";

export function PresentationPlayer({
	lesson,
	preview,
	onSlide,
	target,
}: {
	lesson: StudentLesson;
	preview: boolean;
	onSlide?: (index: number) => void;
	target?: { index: number };
}) {
	const frame = useRef<HTMLIFrameElement>(null);
	const slides = lesson.stage?.slides;
	const [position, setPosition] = useState(0);
	const [loaded, load] = useState(false);
	useEffect(() => {
		function listen(event: MessageEvent) {
			const msg = event.data;
			if (
				event.source !== frame.current?.contentWindow ||
				event.origin !== location.origin ||
				msg?.type !== "chalk-stage-position" ||
				msg?.id !== lesson.id ||
				!Number.isInteger(msg.index) ||
				msg.index < 0 ||
				msg.index >= 64
			)
				return;
			setPosition(msg.index);
			onSlide?.(msg.index);
		}
		window.addEventListener("message", listen);
		return () => window.removeEventListener("message", listen);
	}, [lesson.id, onSlide]);
	const jump = useCallback(
		(key: string) => {
			frame.current?.contentWindow?.postMessage(
				{ type: "chalk-stage-jump", id: lesson.id, key },
				location.origin,
			);
			frame.current?.focus({ preventScroll: true });
		},
		[lesson.id],
	);
	useEffect(() => {
		const key = target && slides?.[target.index]?.key;
		if (loaded && key) {
			frame.current?.scrollIntoView({ block: "nearest" });
			jump(key);
		}
	}, [loaded, jump, target, slides]);
	const href = "/stage/index.html#" + lesson.id + (preview ? "/preview" : "");
	return (
		<section className="grid min-w-0 gap-3">
			<div className="flex items-center gap-2">
				<Presentation className="text-muted-foreground size-4" />
				{slides ? (
					<DropdownMenu>
						<DropdownMenuTrigger
							render={
								<Button
									variant="ghost"
									size="sm"
									className="max-w-[75%] min-w-0 shrink"
									aria-label="Go to slide"
								/>
							}
						>
							<span className="text-muted-foreground shrink-0 tabular-nums">
								{position + 1} / {slides.length}
							</span>
							<span className="truncate">{slides[position]?.title}</span>
							<ChevronDown />
						</DropdownMenuTrigger>
						<DropdownMenuContent
							align="start"
							className="max-h-[min(25rem,60dvh)] max-w-[min(26rem,85vw)] overflow-y-auto"
						>
							<DropdownMenuRadioGroup
								value={slides[position]?.key}
								onValueChange={(key) => jump(String(key))}
							>
								{slides.map((slide, i) => (
									<DropdownMenuRadioItem
										closeOnClick
										value={slide.key}
										key={slide.key}
									>
										<span className="text-muted-foreground mr-1 tabular-nums">
											{i + 1}
										</span>
										{slide.title}
									</DropdownMenuRadioItem>
								))}
							</DropdownMenuRadioGroup>
						</DropdownMenuContent>
					</DropdownMenu>
				) : (
					<h3 className="text-sm font-medium">
						Stage · {lesson.slides?.length} slides
					</h3>
				)}
				<Button
					size="sm"
					variant="ghost"
					className="ml-auto"
					onClick={() => {
						const node = frame.current;
						if (node?.requestFullscreen)
							void node
								.requestFullscreen()
								.catch(() => window.open(href, "_blank", "noopener"));
						else window.open(href, "_blank", "noopener");
					}}
				>
					<Expand />
					Present
				</Button>
			</div>
			<iframe
				ref={frame}
				onLoad={() => load(true)}
				allowFullScreen
				className="aspect-video w-full rounded-xl border bg-[#0c1f26]"
				src={href}
				title={"Stage · " + lesson.title}
			/>
			<details className="text-sm">
				<summary className="text-muted-foreground cursor-pointer">
					Slide transcript
				</summary>
				<ol className="mt-3 grid gap-4">
					{lesson.stage?.slides.map((s, i) => (
						<li key={s.key}>
							<strong>
								{i + 1}. {s.title}
							</strong>
							{s.body && <p className="text-muted-foreground mt-1">{s.body}</p>}
						</li>
					))}
					{lesson.slides?.map((s, i) => (
						<li key={i + "-" + s.title}>
							<strong>
								{i + 1}. {s.title}
							</strong>
							<p>
								{s.prompt} {s.choices.join(" / ")}
							</p>
							<p className="text-muted-foreground mt-1">{s.reveal}</p>
						</li>
					))}
				</ol>
			</details>
		</section>
	);
}

function Materials({
	lesson,
	preview,
}: {
	lesson: StudentLesson;
	preview: boolean;
}) {
	return (
		<div className="grid min-w-0 gap-6 wrap-anywhere">
			{(lesson.stage || lesson.slides) && (
				<PresentationPlayer lesson={lesson} preview={preview} />
			)}
			{lesson.worksheet && <PracticeSheet sheet={lesson.worksheet} />}
		</div>
	);
}

export function PracticeSheet({
	sheet,
	answerKey,
	target,
	active = true,
}: {
	sheet: NonNullable<StudentLesson["worksheet"]>;
	answerKey?: Worksheet;
	target?: { index: number };
	active?: boolean;
}) {
	const prefix = useId();
	const [solutions, showSolutions] = useState(false);
	useEffect(() => {
		if (!active) showSolutions(false);
		else if (target) {
			const item = document.getElementById(prefix + "-item-" + target.index);
			item?.focus({ preventScroll: true });
			item?.scrollIntoView({ block: "center" });
		}
	}, [target, prefix, active]);
	return (
		<section className="bg-card rounded-xl border p-4 sm:p-6">
			<div className="mb-4 flex flex-wrap items-center gap-1.5">
				{answerKey ? (
					<Toggle
						variant="outline"
						size="sm"
						className="mr-auto"
						aria-label="Answer key"
						title="Answer key · Teachers only"
						pressed={solutions}
						onPressedChange={showSolutions}
					>
						<KeyRound />
						<span className="hidden sm:inline">Answer key</span>
						<span className="sm:hidden">Key</span>
					</Toggle>
				) : (
					<span className="text-muted-foreground mr-auto text-sm font-medium">
						Worksheet
					</span>
				)}
				<Button size="sm" variant="outline" onClick={() => download(sheet)}>
					<Download />
					Word
				</Button>
				<Button
					size="sm"
					variant="outline"
					aria-label="Print / PDF"
					onClick={() => {
						try {
							printSheet(sheet);
						} catch {
							toast.error("Allow pop-ups to print this worksheet.");
						}
					}}
				>
					<Printer />
					<span className="hidden sm:inline">Print / PDF</span>
					<span className="sm:hidden">Print</span>
				</Button>
			</div>
			<h3 className="font-heading text-xl font-semibold">{sheet.title}</h3>
			<p className="text-muted-foreground mt-2 text-sm whitespace-pre-line">
				{sheet.directions}
			</p>
			<ol className="mt-4 grid gap-4">
				{sheet.questions.map(({ prompt }, i) => (
					<li
						key={i + "-" + prompt}
						id={prefix + "-item-" + i}
						tabIndex={-1}
						className="focus:ring-brand-strong/45 grid gap-2 rounded-md focus:ring-2 focus:ring-offset-4 focus:outline-none"
					>
						<label
							className="text-sm leading-relaxed whitespace-pre-line"
							htmlFor={prefix + "-q-" + i}
						>
							{numberedPrompt(prompt, i)}
						</label>
						<Textarea
							id={prefix + "-q-" + i}
							hidden={Boolean(answerKey && solutions)}
							className="bg-background hidden:hidden min-h-20 resize-y"
							placeholder="Work it out here…"
							maxLength={3000}
						/>
						{answerKey && solutions && (
							<p className="bg-brand-soft/60 text-brand-strong rounded-lg px-4 py-3 text-sm leading-relaxed whitespace-pre-line print:hidden">
								{answerKey.questions[i]?.answer}
							</p>
						)}
					</li>
				))}
			</ol>
			<p className="text-muted-foreground mt-4 text-xs">
				{answerKey && solutions
					? "For teachers only. The printed worksheet and Word download always leave answers blank."
					: "Scratch space only. Responses disappear when you leave. Downloads contain blank questions."}
			</p>
		</section>
	);
}

function Tutor({
	lesson,
	preview,
}: {
	lesson: StudentLesson;
	preview: boolean;
}) {
	const [turns, set] = useState<Turn[]>([]);
	const [text, edit] = useState("");
	const [pending, wait] = useState(false);
	const [error, fail] = useState("");
	const log = useRef<HTMLDivElement>(null);
	const last = turns.at(-1);
	useEffect(() => {
		if ((last || pending) && log.current)
			log.current.scrollTop = log.current.scrollHeight;
	}, [last, pending]);
	async function send(question: string) {
		if (!question.trim() || pending) return;
		wait(true);
		fail("");
		edit("");
		const prior = turns
			.slice(-8)
			.map((t) => ({ ...t, text: t.text.slice(0, 1800) }));
		set([...turns, { role: "user", text: question }]);
		try {
			const reply = await request<{ text: string }>({
				action: "ask",
				id: lesson.id,
				preview,
				question,
				history: prior,
			});
			set((t) => [...t, { role: "assistant", text: reply.text }]);
		} catch (e) {
			set(turns);
			edit(question);
			fail((e as Error).message);
		} finally {
			wait(false);
		}
	}
	return (
		<aside className="bg-card self-start rounded-xl border p-4 sm:p-5 lg:sticky lg:top-5">
			<h3 className="font-heading flex items-center gap-2 text-lg font-semibold">
				<MessageCircle className="text-brand-strong size-5" />
				Ask Chalk
			</h3>
			<div
				ref={log}
				role="log"
				aria-live="polite"
				className="my-4 grid max-h-[45dvh] gap-3 overflow-y-auto text-sm leading-relaxed wrap-anywhere"
			>
				<p>What would you like to go over from this lesson?</p>
				{!turns.length && (
					<div className="flex flex-wrap gap-2">
						{["Give me a hint", "Show another example", "Quiz me"].map((q) => (
							<Button
								key={q}
								variant="outline"
								size="sm"
								onClick={() => void send(q)}
							>
								{q}
							</Button>
						))}
					</div>
				)}
				{turns.map((t, i) => (
					<p
						key={i + "-" + t.role}
						className={cn(
							"whitespace-pre-line",
							t.role === "user" &&
								"bg-brand-soft text-brand-strong ml-6 justify-self-end rounded-2xl px-3 py-2",
						)}
					>
						{t.text}
					</p>
				))}
				{pending && <Spinner aria-label="Thinking" />}
			</div>
			{error && (
				<p role="alert" className="text-destructive mb-2 text-sm">
					{error}
				</p>
			)}
			<form
				className="relative"
				onSubmit={(e) => {
					e.preventDefault();
					void send(text);
				}}
			>
				<Textarea
					aria-label="Your lesson question"
					maxLength={1200}
					placeholder="Ask a question…"
					value={text}
					onChange={(e) => edit(e.target.value)}
					className="min-h-24 resize-none pr-12"
					onKeyDown={(e) => {
						if (
							e.key === "Enter" &&
							!e.shiftKey &&
							!e.nativeEvent.isComposing
						) {
							e.preventDefault();
							void send(text);
						}
					}}
				/>
				<Button
					type="submit"
					disabled={pending || !text.trim()}
					size="icon-sm"
					aria-label="Send question"
					className="absolute right-2 bottom-2 rounded-full"
				>
					<ArrowUp />
				</Button>
			</form>
			<p className="text-muted-foreground mt-3 text-xs leading-relaxed">
				AI can make mistakes. Leave out personal details. This chat clears when
				you close the lesson.
			</p>
		</aside>
	);
}

export function Study({
	lesson,
	preview = false,
	offline = false,
	onFeedback,
}: {
	lesson: StudentLesson;
	preview?: boolean;
	offline?: boolean;
	onFeedback?: (response: string) => void;
}) {
	const [sending, wait] = useState(false);
	const [choice, choose] = useState(lesson.response);
	async function feedback(response: string) {
		wait(true);
		try {
			if (!preview)
				await request({ action: "feedback", id: lesson.id, response });
			choose(response);
			onFeedback?.(response);
			toast.success(
				preview ? "Preview only. No feedback sent." : "Thanks for checking in.",
			);
		} catch (e) {
			toast.error((e as Error).message);
		} finally {
			wait(false);
		}
	}
	return (
		<div
			className={cn(
				"grid items-start gap-6",
				offline
					? "mx-auto max-w-3xl"
					: "lg:grid-cols-[minmax(0,1fr)_minmax(18rem,32%)]",
			)}
		>
			<article className="grid min-w-0 gap-6">
				<header className="grid gap-2 wrap-anywhere">
					<p className="text-brand-strong text-sm font-medium">{lesson.name}</p>
					<h2 className="font-heading text-3xl leading-tight font-semibold tracking-tight text-balance">
						{lesson.title}
					</h2>
					<p className="text-muted-foreground leading-relaxed">
						{lesson.objective}
					</p>
					{lesson.recap && (
						<p className="mt-2 leading-relaxed whitespace-pre-line">
							{lesson.recap}
						</p>
					)}
				</header>
				<Materials lesson={lesson} preview={preview} />
				<section className="border-t pt-5">
					<h3 className="font-medium">
						How are you feeling about this lesson?
					</h3>
					<p className="text-muted-foreground mt-1 text-sm">
						Your teacher sees class totals. You can change your response.
					</p>
					<div className="mt-3 flex flex-wrap gap-2">
						{(["ready", "help"] as const).map((x) => (
							<Button
								key={x}
								disabled={sending}
								aria-pressed={choice === x}
								variant={choice === x ? "default" : "outline"}
								onClick={() => void feedback(x)}
							>
								{x === "ready" ? (
									<>
										<Check />
										I’ve got it
									</>
								) : (
									<>
										<Hand />I need more practice
									</>
								)}
							</Button>
						))}
					</div>
				</section>
			</article>
			{!offline && <Tutor lesson={lesson} preview={preview} />}
		</div>
	);
}
