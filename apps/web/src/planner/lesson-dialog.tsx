"use client";
import type { TeacherLesson } from "@lesson-planner/db/materials";
import { worksheetWarnings } from "@lesson-planner/db/practice";
import {
	Alert,
	AlertDescription,
	AlertTitle,
} from "@lesson-planner/ui/components/alert";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@lesson-planner/ui/components/alert-dialog";

import { Badge } from "@lesson-planner/ui/components/badge";
import { Button } from "@lesson-planner/ui/components/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@lesson-planner/ui/components/dialog";
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from "@lesson-planner/ui/components/empty";
import { Field, FieldLabel } from "@lesson-planner/ui/components/field";
import { Input } from "@lesson-planner/ui/components/input";
import { Spinner } from "@lesson-planner/ui/components/spinner";
import {
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
} from "@lesson-planner/ui/components/tabs";
import {
	BookOpen,
	CalendarDays,
	Check,
	FileText,
	GraduationCap,
	MessageCircle,
	Presentation,
	X,
} from "lucide-react";
import {
	type ReactNode,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";
import { toast } from "sonner";
import { localDate, pretty, request } from "@/classroom/client";
import { PracticeSheet, PresentationPlayer, Study } from "@/classroom/lesson";
import { Projector } from "@/classroom/projector";
import { Code } from "@/classroom/teacher";
import { type Course, gradeName, minutes, type Plan } from "./data";
import { exampleResources } from "./example-resources";
import type { Destination } from "./lesson-links";
import { LessonPlan } from "./lesson-plan";
import { Hint } from "./ui";

function Missing({ title, children }: { title: string; children: ReactNode }) {
	return (
		<Empty className="h-full">
			<EmptyHeader>
				<EmptyMedia variant="icon">
					<BookOpen />
				</EmptyMedia>
				<EmptyTitle>{title}</EmptyTitle>
				<EmptyDescription>{children}</EmptyDescription>
			</EmptyHeader>
		</Empty>
	);
}

const tabs = [
	{ value: "lesson", title: "Lesson plan", short: "Plan", icon: BookOpen },
	{ value: "stage", title: "Stage", short: "Stage", icon: Presentation },
	{
		value: "worksheet",
		title: "Worksheet",
		short: "Worksheet",
		icon: FileText,
	},
	{
		value: "preview",
		title: "Student preview",
		short: "Preview",
		icon: GraduationCap,
	},
];

type Props = {
	course: Course;
	plan: Plan;
	open: boolean;
	online: boolean;
	close: () => void;
	save: (plan: Plan) => void;
	discuss?: (tab: string, slide?: number) => void;
};

export function LessonDialog({
	course,
	plan,
	open,
	online,
	close,
	save,
	discuss,
}: Props) {
	const [tab, select] = useState("lesson");
	const [position, track] = useState(0);
	const [loadedStage, loadStage] = useState(false);
	const [target, aim] = useState<Destination>();
	function visit(section: string, link?: Destination) {
		if (section === "stage") loadStage(true);
		aim(link);
		select(section);
	}
	const [dirty, setDirty] = useState(false);
	const [confirm, setConfirm] = useState(false);
	const [item, setItem] = useState<TeacherLesson | undefined>(() =>
		online ? undefined : exampleResources(plan),
	);
	const [day, date] = useState(localDate);
	const [saving, wait] = useState(false);
	const [error, fail] = useState("");
	const [share, setShare] = useState(false);
	const serial = useRef(0);
	const sync = useCallback(
		async (payload: Record<string, unknown> = { action: "teacher" }) => {
			const token = ++serial.current;
			wait(true);
			fail("");
			try {
				let result: TeacherLesson | undefined;
				for (let attempt = 0; attempt < 3; attempt++) {
					try {
						result = await request<TeacherLesson>({
							...payload,
							course: course.id,
							lesson: plan.id,
						});
						break;
					} catch (err) {
						if (
							token !== serial.current ||
							payload.action !== "teacher" ||
							attempt === 2 ||
							!String(err).includes("not saved")
						)
							throw err;
						await new Promise((resolve) =>
							setTimeout(resolve, 500 * (attempt + 1)),
						);
					}
				}
				if (token !== serial.current || !result) return;
				setItem(result);
				date(result.draft.date || localDate());
				if (payload.action === "publish") {
					setShare(false);
					toast.success(
						payload.live
							? "Published to the class calendar"
							: "Lesson unpublished",
					);
				}
				if (payload.action === "date") toast.success("Draft date saved");
			} catch (e) {
				if (token === serial.current) fail((e as Error).message);
			} finally {
				if (token === serial.current) wait(false);
			}
		},
		[course.id, plan.id],
	);
	useEffect(() => {
		if (open && online) void sync();
		return () => {
			serial.current++;
		};
	}, [open, online, sync]);
	function leave() {
		if (dirty) setConfirm(true);
		else close();
	}
	const preview = item && {
		...item.preview,
		title: plan.title,
		objective: plan.objective,
		standards: plan.standards,
	};
	const stage = preview?.stage?.slides ?? preview?.slides;
	const sheet = preview?.worksheet;
	const issues = sheet ? worksheetWarnings(item?.draft.worksheet ?? sheet) : [];
	const retry = error ? (
		<div
			className="text-destructive flex flex-wrap items-center gap-2 text-sm"
			role="alert"
		>
			{error}
			<Button size="sm" variant="outline" onClick={() => void sync()}>
				Reload
			</Button>
		</div>
	) : null;
	const empty = online
		? "Ask Chalk to add it in the lesson’s original chat."
		: "Sign in to create lessons with Stage presentations and printable worksheets.";
	const loading =
		!item &&
		(retry ||
			(saving ? (
				<div
					role="status"
					className="text-muted-foreground flex h-full items-center justify-center gap-2"
				>
					<Spinner />
					Loading lesson…
				</div>
			) : null));
	return (
		<>
			<Dialog
				open={open}
				onOpenChange={(next) => {
					if (!next) leave();
				}}
			>
				<DialogContent
					initialFocus={false}
					data-lesson-dialog
					showCloseButton={false}
					className="flex h-dvh max-w-full flex-col gap-0 overflow-hidden p-0 max-sm:rounded-none sm:h-[min(92dvh,60rem)] sm:max-w-[min(76rem,calc(100vw-3rem))] print:translate-none! print:transform-none! print:animate-none!"
				>
					<header className="flex shrink-0 items-center gap-2 px-4 pt-4 pb-2 sm:gap-3 sm:px-8 sm:pt-6 print:hidden">
						<div className="min-w-0 flex-1">
							<DialogDescription className="mb-1 truncate text-xs font-medium">
								{course.name}
								{course.name !== gradeName(plan.grade)
									? " · " + gradeName(plan.grade)
									: ""}{" "}
								· {minutes(plan)} min
								{plan.sample
									? " · Example"
									: plan.preview
										? " · Local template"
										: ""}
							</DialogDescription>
							<DialogTitle className="line-clamp-2 text-lg leading-tight font-semibold tracking-tight wrap-anywhere sm:text-2xl">
								{plan.title}
							</DialogTitle>
						</div>
						{discuss && (
							<Hint label="Continue in the original chat">
								<Button
									size="sm"
									variant="ghost"
									disabled={dirty}
									aria-label="Discuss in chat"
									onClick={() =>
										discuss(
											tab,
											tab === "stage" && stage ? position + 1 : undefined,
										)
									}
								>
									<MessageCircle />
									<span className="hidden md:inline">Discuss in chat</span>
								</Button>
							</Hint>
						)}
						{online && (
							<Dialog open={share} onOpenChange={setShare}>
								<DialogTrigger render={<Button size="sm" disabled={dirty} />}>
									<CalendarDays />
									{item?.publishedDate ? "Shared" : "Share"}
								</DialogTrigger>
								<DialogContent className="max-h-[90dvh] gap-5 overflow-y-auto">
									<DialogHeader>
										<DialogTitle>Share with {course.name}</DialogTitle>
										<DialogDescription>{plan.title}</DialogDescription>
									</DialogHeader>
									{retry}
									{!item && !error && <Spinner />}
									{item && preview && (
										<>
											{item.publishedDate && (
												<Badge variant="secondary">
													<Check />
													Live · {pretty(item.publishedDate)}
												</Badge>
											)}
											<Field>
												<FieldLabel htmlFor="class-date">
													Lesson date
												</FieldLabel>
												<div className="flex flex-wrap items-center gap-2">
													<Input
														id="class-date"
														type="date"
														className="min-w-0 flex-1"
														value={day}
														onChange={(e) => date(e.target.value)}
													/>
													{day !== item.draft.date && (
														<Button
															size="sm"
															variant="outline"
															disabled={!day || saving}
															onClick={() =>
																void sync({
																	action: "date",
																	date: day,
																	version: item.version,
																})
															}
														>
															Save draft date
														</Button>
													)}
												</div>
											</Field>
											<div className="flex flex-wrap items-center justify-between gap-2 border-y py-3">
												<span className="text-sm">
													{item.room.members.length}{" "}
													{item.room.members.length === 1
														? "student"
														: "students"}{" "}
													· Class code
												</span>
												<Code code={item.room.code} />
											</div>
											<div className="grid gap-2">
												<p className="font-medium">What students will see</p>
												<p className="text-muted-foreground text-sm">
													The goal{preview.recap ? ", summary" : ""}
													{stage ? ", " + stage.length + " Stage slides" : ""}
													{sheet ? ", worksheet" : ""} and class tutor. Your
													teaching notes and answer key stay private.
												</p>
												<p className="text-muted-foreground text-sm">
													Sharing makes the lesson available immediately, even
													for future dates. Later edits stay private until you
													publish again.
												</p>
											</div>
											{item.ready + item.help > 0 && (
												<p>
													{item.ready} ready · {item.help} requested more
													practice
												</p>
											)}
											<div className="flex items-center justify-end gap-2">
												{item.publishedDate && (
													<Button
														variant="ghost"
														disabled={saving}
														onClick={() =>
															void sync({
																action: "publish",
																version: item.version,
																date: item.publishedDate,
																live: false,
																reviewed: null,
															})
														}
													>
														Unpublish
													</Button>
												)}
												<Button
													disabled={saving || !day}
													onClick={() =>
														void sync({
															action: "publish",
															version: item.version,
															date: day,
															live: true,
															reviewed: { ...preview, date: day },
														})
													}
												>
													{saving && <Spinner />}
													{item.publishedDate
														? "Publish changes"
														: "Publish to class"}
												</Button>
											</div>
										</>
									)}
								</DialogContent>
							</Dialog>
						)}
						<Hint label="Close lesson">
							<Button
								aria-label="Close lesson"
								variant="ghost"
								size="icon-sm"
								onClick={leave}
							>
								<X />
							</Button>
						</Hint>
					</header>
					<Tabs
						value={tab}
						onValueChange={(next) => visit(String(next))}
						className="flex min-h-0 flex-1 flex-col gap-0"
					>
						<div className="flex shrink-0 items-center justify-between border-b px-2 sm:px-6 print:hidden">
							<TabsList
								variant="line"
								aria-label="Lesson sections"
								className="w-full gap-0 group-data-horizontal/tabs:h-12 sm:w-fit sm:gap-3"
							>
								{tabs.map(({ value, icon: Icon, title, short }) => (
									<TabsTrigger
										key={value}
										disabled={dirty && value !== "lesson"}
										value={value}
										aria-label={title}
										className="px-1.5 text-[0.8125rem] sm:px-2 sm:text-sm"
									>
										<Icon className="hidden sm:block" />
										<span className="hidden sm:inline">{title}</span>
										<span className="sm:hidden">{short}</span>
									</TabsTrigger>
								))}
							</TabsList>
							{item?.draft.date && (
								<span className="text-muted-foreground hidden text-xs lg:block">
									{pretty(item.draft.date)}
								</span>
							)}
						</div>
						<TabsContent
							value="lesson"
							keepMounted
							className="hidden:hidden flex min-h-0 flex-1 flex-col"
						>
							<LessonPlan
								plan={plan}
								save={save}
								setDirty={setDirty}
								slides={preview?.stage?.slides ?? []}
								questions={sheet?.questions.length ?? 0}
								jump={(link) => visit(link.tab, link)}
							/>
						</TabsContent>
						<TabsContent
							value="stage"
							keepMounted={loadedStage}
							className="min-h-0 overflow-y-auto overscroll-contain px-4 py-4 sm:px-8"
						>
							{loading ||
								(preview && stage && item ? (
									<div className="mx-auto grid max-w-[clamp(min(100%,32rem),calc((92dvh-19rem)*1.7778),100%)] gap-4 max-sm:max-w-none landscape:max-lg:max-w-none">
										<PresentationPlayer
											lesson={preview}
											preview
											onSlide={track}
											target={target?.tab === "stage" ? target : undefined}
										/>
										{online && <Projector item={item} />}
									</div>
								) : (
									<Missing
										title={
											item?.draft.stageIssue
												? "Presentation needs a repair"
												: "No presentation in this lesson"
										}
									>
										{item?.draft.stageIssue ?? empty}
									</Missing>
								))}
						</TabsContent>
						<TabsContent
							value="worksheet"
							keepMounted
							className="bg-muted/30 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-7"
						>
							{loading ||
								(sheet ? (
									<div className="mx-auto max-w-3xl wrap-anywhere">
										{issues.length > 0 && (
											<Alert role="note" className="mb-4">
												<AlertTitle>Check before printing</AlertTitle>
												<AlertDescription>
													{issues.map((warning) => (
														<p key={warning}>{warning}</p>
													))}
												</AlertDescription>
											</Alert>
										)}
										<PracticeSheet
											sheet={sheet}
											answerKey={item?.draft.worksheet}
											active={tab === "worksheet"}
											target={target?.tab === "worksheet" ? target : undefined}
										/>
									</div>
								) : (
									<Missing title="No worksheet in this lesson">{empty}</Missing>
								))}
						</TabsContent>
						<TabsContent
							value="preview"
							className="min-h-0 overflow-y-auto overscroll-contain p-5 sm:p-8"
						>
							{loading ||
								(preview ? (
									<>
										<p className="bg-brand-soft text-brand-strong mb-5 rounded-lg px-4 py-3 text-sm">
											Student preview ·{" "}
											{online
												? "Test the tutor and materials without sending feedback to the class."
												: "This example is offline. The class tutor is available after sign-in."}
										</p>
										<Study lesson={preview} preview offline={!online} />
									</>
								) : (
									<Missing title="Preview as a student">{empty}</Missing>
								))}
						</TabsContent>
					</Tabs>
				</DialogContent>
			</Dialog>
			<AlertDialog open={confirm} onOpenChange={setConfirm}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>Discard your edits?</AlertDialogTitle>
						<AlertDialogDescription>
							The changes you made to this lesson haven’t been saved.
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel>Keep editing</AlertDialogCancel>
						<AlertDialogAction
							variant="destructive"
							onClick={() => {
								setConfirm(false);
								setDirty(false);
								close();
							}}
						>
							Discard
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</>
	);
}
