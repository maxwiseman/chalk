"use client";

import { Alert, AlertDescription } from "@lesson-planner/ui/components/alert";
import { Avatar, AvatarFallback } from "@lesson-planner/ui/components/avatar";
import { Button } from "@lesson-planner/ui/components/button";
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
import { Kbd } from "@lesson-planner/ui/components/kbd";
import { Separator } from "@lesson-planner/ui/components/separator";
import {
	Sidebar,
	SidebarContent,
	SidebarFooter,
	SidebarGroup,
	SidebarGroupLabel,
	SidebarHeader,
	SidebarInset,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarProvider,
	useSidebar,
} from "@lesson-planner/ui/components/sidebar";
import { TooltipProvider } from "@lesson-planner/ui/components/tooltip";
import {
	Brain,
	ChevronDown,
	ChevronLeft,
	FileText,
	GraduationCap,
	LibraryBig,
	ListChecks,
	Menu as MenuIcon,
	PanelLeftOpen,
	Pencil,
	Plus,
	Settings,
	Settings2,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Thread } from "./chat";
import { Dialog, Hint, Standards, States, SyllabusForm } from "./controls";
import {
	type Chat,
	type Course,
	emptyChat,
	gradeName,
	type Mode,
	type Panel,
	type Plan,
	type Store,
	states,
} from "./data";
import { Library, Review } from "./lessons";
import { initialStore } from "./preview";
import { ClassForm, Memory, Settings as Preferences } from "./settings";

type Props = {
	account: { id: string; name: string } | null;
	initial?: Store;
	version: number;
	mode: Mode;
};
const storage = "chalk.workspace.v1";

function useWorkspace({ account, initial, version, mode }: Props) {
	const [store, set] = useState(
		() =>
			initial ?? initialStore(account?.name ?? "Teacher", mode === "preview"),
	);
	const [ready, enable] = useState(false);
	const revision = useRef(version);
	const queue = useRef(Promise.resolve());
	const [failed, fail] = useState("");
	useEffect(() => {
		if (!account) {
			try {
				const saved = (
					mode === "guest" ? sessionStorage : localStorage
				).getItem(storage);
				if (saved) set(JSON.parse(saved));
			} catch {
				fail("Browser storage is unavailable. Changes may not persist.");
			}
		}
		enable(true);
	}, [account, mode]);
	useEffect(() => {
		if (!ready) return;
		if (!account) {
			try {
				(mode === "guest" ? sessionStorage : localStorage).setItem(
					storage,
					JSON.stringify(store),
				);
			} catch {
				fail("Browser storage is full. Recent changes haven’t been saved.");
			}
			return;
		}
		if ((version > 0 && initial === store) || failed) return;
		const timer = setTimeout(() => {
			queue.current = queue.current
				.then(async () => {
					const res = await fetch("/api/planner/workspace", {
						method: "PUT",
						headers: { "Content-Type": "application/json" },
						body: JSON.stringify({ version: revision.current, content: store }),
					});
					if (res.status === 409) {
						fail(
							"This workspace changed in another tab. Reload before editing further.",
						);
						return;
					}
					if (!res.ok) throw Error();
					revision.current = (await res.json()).version;
				})
				.catch(() =>
					fail("Workspace sync failed. Check your connection, then retry."),
				);
		}, 300);
		return () => clearTimeout(timer);
	}, [ready, store, account, initial, failed, version, mode]);
	return { store, set, ready, failed, retry: () => fail("") };
}

export function Workspace(props: Props) {
	return (
		<TooltipProvider delay={400}>
			<SidebarProvider className="chalk">
				<Planner {...props} />
			</SidebarProvider>
		</TooltipProvider>
	);
}

function Planner(props: Props) {
	const { store, set, ready, failed, retry } = useWorkspace(props);
	const course =
		store.courses.find((c) => c.id === store.current) ?? store.courses[0];
	const chat = course.chats.find((c) => c.id === course.active) ?? course.draft;
	const [panel, setPanel] = useState<Panel>(null);
	const [review, setReview] = useState<Plan | null>(null);
	const {
		open: sidebarOpen,
		setOpenMobile: drawer,
		isMobile,
		toggleSidebar,
	} = useSidebar();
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
		changeCourse((c) => ({
			...c,
			active: "",
			draft: { ...emptyChat({ ...c, standards: [] }), id: crypto.randomUUID() },
		}));
	}, [changeCourse, drawer]);
	useEffect(() => {
		function hotkey(e: KeyboardEvent) {
			if (
				!panel &&
				!review &&
				(e.metaKey || e.ctrlKey) &&
				e.key.toLowerCase() === "n"
			) {
				e.preventDefault();
				start();
			}
		}
		window.addEventListener("keydown", hotkey);
		return () => window.removeEventListener("keydown", hotkey);
	}, [start, panel, review]);
	function open(p: Panel) {
		drawer(false);
		setPanel(p);
	}
	function close() {
		setPanel(null);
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
		setReview(null);
		toast.success(plan.approved ? "Lesson approved" : "Draft saved");
	}
	const labels = {
		library: "Lesson library",
		standards: states[course.state] + " standards",
		syllabus: "Class syllabus",
		settings: "Settings",
		create: "New class",
		class: "Class settings",
		memory: "Memory",
	};
	const initials = store.profile.name
		.trim()
		.split(/\s+/)
		.slice(0, 2)
		.map((n) => n.slice(0, 1))
		.join("")
		.toUpperCase();
	return (
		<>
			<Sidebar inert={!isMobile && !sidebarOpen}>
				<SidebarHeader>
					<div className="brand">
						<Image
							unoptimized
							loading="eager"
							src="/book.svg"
							alt=""
							width={33}
							height={29}
						/>
						Chalk
						<Hint label={isMobile ? "Close navigation" : "Collapse sidebar"}>
							<Button
								size="icon"
								variant="ghost"
								aria-label={isMobile ? "Close navigation" : "Collapse sidebar"}
								onClick={toggleSidebar}
							>
								<ChevronLeft />
							</Button>
						</Hint>
					</div>
					<nav aria-label="Class tools">
						<SidebarMenu>
							<SidebarMenuItem>
								<SidebarMenuButton
									type="button"
									className="new-chat"
									isActive={!chat.title}
									onClick={start}
								>
									<Pencil />
									New chat{!isMobile && <Kbd aria-hidden="true">⌘ N</Kbd>}
								</SidebarMenuButton>
							</SidebarMenuItem>
							<SidebarMenuItem>
								<SidebarMenuButton
									type="button"
									onClick={() => open("library")}
								>
									<LibraryBig />
									Lesson library
								</SidebarMenuButton>
							</SidebarMenuItem>
							<SidebarMenuItem>
								<SidebarMenuButton
									type="button"
									onClick={() => open("standards")}
								>
									<ListChecks />
									Standards
								</SidebarMenuButton>
							</SidebarMenuItem>
							<SidebarMenuItem>
								<SidebarMenuButton
									type="button"
									onClick={() => open("syllabus")}
								>
									<FileText />
									Syllabus
								</SidebarMenuButton>
							</SidebarMenuItem>
						</SidebarMenu>
					</nav>
				</SidebarHeader>
				<SidebarContent>
					<SidebarGroup className="recent">
						<SidebarGroupLabel>Recent chats</SidebarGroupLabel>
						{!course.chats.length && <p>New conversations will appear here.</p>}
						<SidebarMenu>
							{course.chats.map((t) => (
								<SidebarMenuItem key={t.id}>
									<SidebarMenuButton
										type="button"
										isActive={chat.id === t.id}
										title={t.title}
										onClick={() => {
											changeCourse((c) => ({ ...c, active: t.id }));
											drawer(false);
										}}
									>
										<span>{t.title}</span>
									</SidebarMenuButton>
								</SidebarMenuItem>
							))}
						</SidebarMenu>
					</SidebarGroup>
				</SidebarContent>
				<SidebarFooter>
					<SidebarMenu>
						<SidebarMenuItem>
							<SidebarMenuButton
								type="button"
								className="profile"
								onClick={() => open("settings")}
								aria-label="Teacher settings"
							>
								<Avatar>
									<AvatarFallback>{initials}</AvatarFallback>
								</Avatar>
								<span className="truncate">{store.profile.name}</span>
								<Settings />
							</SidebarMenuButton>
						</SidebarMenuItem>
					</SidebarMenu>
				</SidebarFooter>
			</Sidebar>
			<SidebarInset>
				<header className="top">
					{(isMobile || !sidebarOpen) && (
						<Hint label={isMobile ? "Open navigation" : "Show sidebar"}>
							<Button
								variant="ghost"
								size="icon"
								aria-label={isMobile ? "Open navigation" : "Show sidebar"}
								onClick={toggleSidebar}
							>
								{isMobile ? <MenuIcon /> : <PanelLeftOpen />}
							</Button>
						</Hint>
					)}
					<DropdownMenu>
						<DropdownMenuTrigger
							render={
								<Button
									variant="ghost"
									className="class-select"
									aria-label="Switch or create class"
								/>
							}
						>
							<GraduationCap />
							<span className="truncate">{course.name}</span>
							<ChevronDown />
						</DropdownMenuTrigger>
						<DropdownMenuContent
							className="chalk-popup class-menu"
							align="start"
						>
							<DropdownMenuGroup>
								<DropdownMenuLabel>My classes</DropdownMenuLabel>
								<DropdownMenuRadioGroup
									value={course.id}
									onValueChange={(id) => set((s) => ({ ...s, current: id }))}
								>
									{store.courses.map((c) => (
										<DropdownMenuRadioItem key={c.id} value={c.id} closeOnClick>
											<span className="truncate">
												{c.name}
												<small>
													{gradeName(c.grade)} · {states[c.state]}
												</small>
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
					<Separator orientation="vertical" />
					<States
						id="location"
						state={course.state}
						change={(state) => saveClass({ ...course, state })}
					/>
					{props.mode === "guest" ? (
						<Button
							className="sign-in"
							nativeButton={false}
							render={<Link href="/login" />}
						>
							Sign in
						</Button>
					) : (
						isMobile && (
							<Button
								variant="ghost"
								size="icon"
								className="ml-auto"
								aria-label="Start new chat"
								onClick={start}
							>
								<Pencil />
							</Button>
						)
					)}
				</header>
				{failed && (
					<Alert variant="destructive">
						<AlertDescription>
							{failed}{" "}
							{failed.includes("retry") && (
								<Button variant="link" onClick={retry}>
									Retry
								</Button>
							)}
						</AlertDescription>
					</Alert>
				)}
				<Thread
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
					review={setReview}
				/>
			</SidebarInset>
			{ready && panel && !review && (
				<Dialog
					key={panel}
					title={labels[panel]}
					close={close}
					wide={panel === "library" || panel === "standards"}
				>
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
					{panel === "library" && (
						<Library
							plans={course.chats.flatMap((t) => t.plans)}
							open={setReview}
						/>
					)}
					{(panel === "class" || panel === "create") && (
						<ClassForm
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
				</Dialog>
			)}
			{review && (
				<Dialog
					title={review.approved ? "Approved lesson" : "Review lesson"}
					close={() => setReview(null)}
					wide
				>
					<Review plan={review} save={savePlan} />
				</Dialog>
			)}
		</>
	);
}
