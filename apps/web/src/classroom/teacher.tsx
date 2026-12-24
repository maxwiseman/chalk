"use client";
import type { TeacherRoom } from "@lesson-planner/db/materials";
import { Button } from "@lesson-planner/ui/components/button";
import {
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@lesson-planner/ui/components/dialog";
import { Spinner } from "@lesson-planner/ui/components/spinner";
import {
	ChevronRight,
	Copy,
	GraduationCap,
	RefreshCw,
	Users,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { type Course, lessonText, type Plan } from "@/planner/data";
import { pretty, request } from "./client";

type Overview = TeacherRoom & {
	lessons: {
		lesson: string;
		title: string;
		ready: number;
		help: number;
		date: string;
	}[];
};
export function Code({ code }: { code: string }) {
	return (
		<Button
			variant="outline"
			title="Copy class code"
			onClick={() =>
				void navigator.clipboard.writeText(code).then(
					() => toast.success("Class code copied"),
					() => toast.error("Copy the code manually."),
				)
			}
		>
			<span className="font-mono tracking-widest">{code}</span>
			<Copy />
		</Button>
	);
}
export function Classroom({
	course,
	online,
	open,
	adapt,
}: {
	course: Course;
	online: boolean;
	open: (p: Plan) => void;
	adapt: (text: string) => void;
}) {
	const [data, set] = useState<Overview>();
	const [error, fail] = useState("");
	const reload = useCallback(
		async (action = "room", student?: string) => {
			try {
				const next = await request<Overview>({
					action,
					course: course.id,
					student,
				});
				set(next);
				fail("");
			} catch (e) {
				fail((e as Error).message);
			}
		},
		[course.id],
	);
	useEffect(() => {
		if (online) void reload();
	}, [reload, online]);
	const plans = course.chats.flatMap((t) => t.plans);
	return (
		<div className="grid gap-5 overflow-y-auto p-6">
			<DialogHeader>
				<DialogTitle>Classroom</DialogTitle>
				<DialogDescription>
					{course.name} · Students see only lessons you publish.
				</DialogDescription>
			</DialogHeader>
			{!online ? (
				<Button nativeButton={false} render={<Link href="/login" />}>
					Sign in to manage a class
				</Button>
			) : (
				<>
					{error ? (
						<p role="alert">
							{error}{" "}
							<Button variant="link" onClick={() => void reload()}>
								Retry
							</Button>
						</p>
					) : (
						!data && <Spinner />
					)}
					{data && (
						<>
							<section className="grid gap-2">
								<h3 className="font-medium">Invite students</h3>
								<p className="text-muted-foreground text-sm">
									Share this code privately. Students sign in at{" "}
									<Link href="/student" className="underline">
										/student
									</Link>{" "}
									and choose Join class. Anyone with the code can join.
								</p>
								<div className="flex items-center gap-2">
									<Code code={data.code} />
									<Button
										variant="ghost"
										size="sm"
										onClick={() => {
											if (
												window.confirm(
													"Replace this code? Current students will stay enrolled.",
												)
											)
												void reload("rotate");
										}}
									>
										<RefreshCw />
										New code
									</Button>
								</div>
							</section>
							<section className="grid gap-2 border-t pt-4">
								<h3 className="flex items-center gap-2 font-medium">
									<Users className="size-4" />
									{data.members.length} enrolled
								</h3>
								{data.members.map((m) => (
									<div
										key={m.id}
										className="flex items-center justify-between gap-3"
									>
										<span className="truncate">{m.name}</span>
										<Button
											variant="outline"
											size="sm"
											onClick={() => {
												if (
													window.confirm(
														"Remove " +
															m.name +
															"? Replace the class code too if they should not rejoin.",
													)
												)
													void reload("remove", m.id);
											}}
										>
											Remove
										</Button>
									</div>
								))}
							</section>
							<section className="grid gap-3 border-t pt-4">
								<h3 className="font-medium">Published lessons</h3>
								{!data.lessons.length && (
									<p className="text-muted-foreground text-sm">
										Open a saved lesson and choose Share to set a date, build a
										presentation or worksheet, and publish.
									</p>
								)}
								{data.lessons.map((l, index) => {
									const plan = plans.find((p) => p.id === l.lesson);
									const next = data.lessons
										.slice(index + 1)
										.find((r) => r.date > l.date);
									const target = plans.find((p) => p.id === next?.lesson);
									return (
										<div
											key={l.lesson}
											className="grid gap-2 rounded-lg border p-3"
										>
											<button
												type="button"
												className="flex cursor-pointer items-center justify-between gap-3 text-left"
												disabled={!plan}
												onClick={() => plan && open(plan)}
											>
												<span className="grid gap-1">
													<span className="text-muted-foreground text-xs">
														{pretty(l.date)}
													</span>
													<strong>{l.title}</strong>
												</span>
												<ChevronRight className="size-4 shrink-0" />
											</button>
											<p className="text-muted-foreground text-sm">
												Ready · {l.ready} &nbsp; More practice · {l.help}
											</p>
											{l.help >= 3 && (
												<div className="bg-brand-soft text-brand-strong rounded-md p-3 text-sm">
													<p>
														At least three students requested more practice.
														Consider a short check before moving on.
													</p>
													<Button
														className="mt-2"
														size="sm"
														variant="outline"
														onClick={() =>
															adapt(
																"Draft a revision for my next lesson. " +
																	l.help +
																	" students requested more practice with " +
																	l.title +
																	". Start with a 5-minute diagnostic and a different representation. Preserve the total duration and leave published materials alone. " +
																	(target
																		? "Adapt this lesson for " +
																			next?.date +
																			":\n" +
																			lessonText(target)
																		: "Use the current unit and syllabus."),
															)
														}
													>
														Plan a review
													</Button>
												</div>
											)}
										</div>
									);
								})}
							</section>
						</>
					)}
				</>
			)}
			<Link
				href="/student"
				className="flex items-center gap-2 border-t pt-4 text-sm font-medium"
			>
				<GraduationCap className="size-4" />
				Go to student calendar
				<ChevronRight className="ml-auto size-4" />
			</Link>
		</div>
	);
}
