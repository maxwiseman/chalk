"use client";

import { Alert, AlertDescription } from "@lesson-planner/ui/components/alert";
import { Button } from "@lesson-planner/ui/components/button";
import { Dialog, DialogContent } from "@lesson-planner/ui/components/dialog";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@lesson-planner/ui/components/dropdown-menu";
import {
	SidebarInset,
	SidebarProvider,
	SidebarTrigger,
	useSidebar,
} from "@lesson-planner/ui/components/sidebar";
import { TooltipProvider } from "@lesson-planner/ui/components/tooltip";
import { cn } from "@lesson-planner/ui/lib/utils";
import {
	Brain,
	ChevronDown,
	GraduationCap,
	Plus,
	Settings2,
	SquarePen,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { request } from "@/classroom/client";
import { Classroom } from "@/classroom/teacher";
import { AppSidebar } from "./app-sidebar";
import { Thread } from "./chat";
import {
	type Chat,
	type Course,
	emptyChat,
	gradeName,
	type Panel,
	type Plan,
	states,
} from "./data";
import { LessonDialog } from "./lesson-dialog";
import { Library } from "./lessons";
import { chatPath } from "./navigation";
import { ClassForm, Memory, Preferences } from "./settings";
import { Standards } from "./standards";
import { SyllabusForm } from "./syllabus";
import { Hint, StatePicker } from "./ui";
import { useWorkspace, type WorkspaceProps } from "./use-workspace";

export function Workspace(props: WorkspaceProps) {
	return (
		<TooltipProvider delay={400}>
			<SidebarProvider className="h-dvh min-h-0 overflow-hidden">
				<Planner {...props} />
			</SidebarProvider>
		</TooltipProvider>
	);
}

function Planner(props: WorkspaceProps) {
	const { store, set, ready, failed, retry } = useWorkspace(props);
	const course =
		store.courses.find((c) => c.id === store.current) ?? store.courses[0];
	const chat = course.chats.find((c) => c.id === course.active) ?? course.draft;
	// Each tab can hold a different chat, including after a reload.
	useEffect(() => {
		if (!props.account || !ready) return;
		const path = chatPath(course.id, course.active);
		if (location.pathname + location.search !== path)
			window.history.replaceState(null, "", path);
	}, [props.account, ready, course.id, course.active]);
	// The open flags are separate so content stays put while a window closes.
	const [panel, setPanel] = useState<Panel>(null);
	const [panelOpen, setPanelOpen] = useState(false);
	const [review, setReview] = useState<Plan | null>(null);
	const [reviewOpen, setReviewOpen] = useState(false);
	const [focus, setFocus] = useState<{
		chat: string;
		plan: Plan;
		section: string;
		slide?: number;
	}>();
	const [library, setLibrary] = useState(false);
	const [updates, report] = useState<{
		course: string;
		needs: { title: string; date: string; requests: number }[];
	}>();
	const needs = updates?.course === course.id ? updates.needs : [];
	useEffect(() => {
		if (!props.account) return;
		let active = true;
		async function refresh() {
			if (document.hidden) return;
			try {
				const needs = await request<
					{ title: string; date: string; requests: number }[]
				>({ action: "signals", course: course.id });
				if (active) report({ course: course.id, needs });
			} catch {
				/* Opening Classroom also refreshes the full report. */
			}
		}
		void refresh();
		const timer = setInterval(refresh, 60000);
		window.addEventListener("focus", refresh);
		return () => {
			active = false;
			clearInterval(timer);
			window.removeEventListener("focus", refresh);
		};
	}, [props.account, course.id]);
	const { setOpenMobile: drawer, isMobile } = useSidebar();
	const changeCourse = useCallback(
		(fn: (c: Course) => Course) => {
			set((s) => {
				const index = s.courses.findIndex((c) => c.id === course.id);
				if (index < 0) return s;
				const next = fn(s.courses[index]);
				if (next === s.courses[index]) return s;
				return {
					...s,
					courses: s.courses.map((c, i) => (i === index ? next : c)),
				};
			});
		},
		[course.id, set],
	);
	const update = useCallback(
		(fn: (c: Chat) => Chat) => {
			changeCourse((c) => {
				const item =
					c.chats.find((t) => t.id === chat.id) ??
					(c.draft.id === chat.id ? c.draft : null);
				if (!item) return c;
				const next = fn(item);
				if (next === item) return c;
				if (!next.title) return { ...c, draft: next };
				if (item === c.draft)
					return {
						...c,
						active: next.id,
						chats: [next, ...c.chats],
						draft: {
							...emptyChat({ ...c, standards: [] }),
							id: crypto.randomUUID(),
						},
					};
				return {
					...c,
					chats: c.chats.map((t) => (t.id === next.id ? next : t)),
				};
			});
		},
		[chat.id, changeCourse],
	);
	const start = useCallback(() => {
		drawer(false);
		setLibrary(false);
		changeCourse((c) => ({
			...c,
			active: "",
			draft: { ...emptyChat({ ...c, standards: [] }), id: crypto.randomUUID() },
		}));
	}, [changeCourse, drawer]);
	useEffect(() => {
		function hotkey(e: KeyboardEvent) {
			if (
				!panelOpen &&
				!reviewOpen &&
				(e.metaKey || e.ctrlKey) &&
				(e.key.toLowerCase() === "n" ||
					(e.shiftKey && e.key.toLowerCase() === "o"))
			) {
				e.preventDefault();
				start();
			}
		}
		window.addEventListener("keydown", hotkey);
		return () => window.removeEventListener("keydown", hotkey);
	}, [start, panelOpen, reviewOpen]);
	function open(p: Panel) {
		drawer(false);
		if (p === "library") {
			setLibrary(true);
			return;
		}
		setPanel(p);
		setPanelOpen(true);
	}
	function close() {
		setPanelOpen(false);
	}
	function saveClass(data: Course) {
		if (data.id !== course.id) {
			set((s) => ({ ...s, current: data.id, courses: [...s.courses, data] }));
		} else {
			const reset = data.state !== course.state || data.grade !== course.grade;
			const apply = (t: Chat) =>
				reset
					? { ...t, state: data.state, grade: data.grade, standards: [] }
					: t;
			changeCourse((c) => ({
				...c,
				name: data.name,
				state: data.state,
				grade: data.grade,
				duration: data.duration,
				instructions: data.instructions,
				draft: apply(c.draft),
				chats: c.chats.map(apply),
			}));
		}
		close();
	}
	function savePlan(plan: Plan) {
		changeCourse((c) => ({
			...c,
			chats: c.chats.map((t) => ({
				...t,
				plans: t.plans.map((p) => (p.id === plan.id ? plan : p)),
			})),
		}));
		setReview(plan);
		toast.success(plan.approved ? "Lesson approved" : "Draft saved");
	}
	function openLesson(plan: Plan) {
		setReview(plan);
		setReviewOpen(true);
	}
	return (
		<>
			<AppSidebar
				requests={needs.length}
				course={course}
				active={chat.title ? chat.id : undefined}
				library={library}
				name={store.profile.name}
				mode={props.mode}
				account={!!props.account}
				start={start}
				open={open}
				select={(id) => {
					changeCourse((c) => ({ ...c, active: id }));
					setLibrary(false);
					drawer(false);
				}}
			/>
			<SidebarInset className="@container/main min-w-0 overflow-hidden">
				<header className="flex h-14 shrink-0 items-center gap-0.5 px-3">
					<Hint label="Toggle sidebar" side="bottom">
						<SidebarTrigger
							size="icon"
							className="text-muted-foreground mr-0.5"
						/>
					</Hint>
					<DropdownMenu>
						<DropdownMenuTrigger
							render={
								<Button
									variant="ghost"
									className="min-w-0"
									aria-label={"Class, " + course.name}
								/>
							}
						>
							<GraduationCap className="text-muted-foreground @max-md/main:hidden" />
							<span className="truncate">{course.name}</span>
							<ChevronDown className="text-muted-foreground" />
						</DropdownMenuTrigger>
						<DropdownMenuContent className="w-64" align="start">
							<DropdownMenuGroup>
								<DropdownMenuLabel>My classes</DropdownMenuLabel>
								<DropdownMenuRadioGroup
									className="max-h-[42dvh] scrollbar-thin overflow-y-auto"
									value={course.id}
									onValueChange={(id) => set((s) => ({ ...s, current: id }))}
								>
									{store.courses.map((c) => (
										<DropdownMenuRadioItem key={c.id} value={c.id} closeOnClick>
											<span className="grid min-w-0 leading-snug">
												<span className="truncate">{c.name}</span>
												<span className="text-muted-foreground truncate text-xs">
													{gradeName(c.grade)} · {states[c.state]}
												</span>
											</span>
										</DropdownMenuRadioItem>
									))}
								</DropdownMenuRadioGroup>
							</DropdownMenuGroup>
							<DropdownMenuSeparator />
							<DropdownMenuGroup>
								<DropdownMenuItem onClick={() => open("create")}>
									<Plus />
									New class
								</DropdownMenuItem>
								<DropdownMenuItem onClick={() => open("class")}>
									<Settings2 />
									Class settings
								</DropdownMenuItem>
								<DropdownMenuItem onClick={() => open("memory")}>
									<Brain />
									Memory
								</DropdownMenuItem>
							</DropdownMenuGroup>
						</DropdownMenuContent>
					</DropdownMenu>
					<StatePicker
						compact
						id="location"
						state={course.state}
						change={(state) => saveClass({ ...course, state })}
					/>
					<div className="ml-auto flex shrink-0 items-center gap-1">
						{isMobile && (
							<Button
								variant="ghost"
								size="icon"
								className="text-muted-foreground"
								aria-label="Start new chat"
								onClick={start}
							>
								<SquarePen />
							</Button>
						)}
						{props.mode === "guest" && (
							<Button
								size="sm"
								nativeButton={false}
								render={<Link href="/login" />}
							>
								Sign in
							</Button>
						)}
					</div>
				</header>
				{failed && (
					<div className="px-4 pb-2">
						<Alert
							variant="destructive"
							className="mx-auto max-w-3xl items-center"
						>
							<AlertDescription className="flex items-center justify-between gap-3">
								{failed}
								{failed.includes("retry") && (
									<Button variant="outline" size="sm" onClick={retry}>
										Retry
									</Button>
								)}
							</AlertDescription>
						</Alert>
					</div>
				)}
				<div className="relative flex min-h-0 flex-1 flex-col">
					{/* The chat stays mounted under the library so a reply keeps
					    streaming and an unsent message is not lost. */}
					<div
						inert={library}
						className={cn(
							"flex min-h-0 flex-1 flex-col overflow-y-auto",
							library && "invisible",
						)}
					>
						<Thread
							practice={needs}
							key={course.id + chat.id}
							course={course}
							chat={chat}
							profile={store.profile}
							mode={props.mode}
							model={(model) =>
								set((s) => ({ ...s, profile: { ...s.profile, model } }))
							}
							update={update}
							panel={open}
							review={openLesson}
							focus={focus?.chat === chat.id ? focus : undefined}
							clearFocus={() => setFocus(undefined)}
						/>
					</div>
					{library && (
						<div className="bg-background absolute inset-0 flex flex-col">
							<Library
								key={course.id}
								course={course}
								open={openLesson}
								plan={start}
							/>
						</div>
					)}
				</div>
			</SidebarInset>
			<Dialog
				open={ready && panelOpen}
				onOpenChange={(next) => {
					if (!next) close();
				}}
			>
				<DialogContent
					className={cn(
						"flex max-h-[min(calc(100dvh-2rem),46rem)] flex-col gap-0 overflow-hidden p-0",
						panel === "standards" ? "sm:max-w-2xl" : "sm:max-w-lg",
					)}
				>
					{panel === "classroom" && (
						<Classroom
							course={course}
							online={!!props.account}
							open={(p) => {
								close();
								openLesson(p);
							}}
							adapt={(prompt) => {
								sessionStorage.setItem("chalk.pendingPrompt", prompt);
								close();
								start();
							}}
						/>
					)}
					{panel === "standards" && (
						<Standards
							state={course.state}
							grade={course.grade}
							initial={chat.standards}
							save={(standards) => {
								update((c) => ({ ...c, standards }));
								close();
							}}
						/>
					)}
					{panel === "syllabus" && (
						<SyllabusForm
							course={course}
							save={(syllabus) => {
								changeCourse((c) => ({ ...c, syllabus }));
								close();
							}}
						/>
					)}
					{(panel === "class" || panel === "create") && (
						<ClassForm
							key={panel}
							course={course}
							create={panel === "create"}
							save={saveClass}
							panel={open}
						/>
					)}
					{panel === "memory" && (
						<Memory
							course={course}
							online={!!props.account}
							local={store.notes}
							update={(scope, notes) =>
								set((s) => ({ ...s, notes: { ...s.notes, [scope]: notes } }))
							}
						/>
					)}
					{panel === "settings" && (
						<Preferences
							profile={store.profile}
							mode={props.mode}
							account={!!props.account}
							panel={open}
							save={(profile) => {
								set((s) => ({ ...s, profile }));
								close();
							}}
						/>
					)}
				</DialogContent>
			</Dialog>
			{review && reviewOpen && (
				<LessonDialog
					key={review.id}
					plan={review}
					course={course}
					online={!!props.account}
					open={reviewOpen}
					close={() => setReviewOpen(false)}
					save={savePlan}
					discuss={(section, slide) => {
						const original = course.chats.find((c) =>
							c.plans.some((p) => p.id === review.id),
						);
						if (!original) return;
						setLibrary(false);
						changeCourse((c) => ({ ...c, active: original.id }));
						setFocus({ chat: original.id, plan: review, section, slide });
						setReviewOpen(false);
					}}
				/>
			)}
		</>
	);
}
