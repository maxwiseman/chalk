"use client";

import type { CalendarData } from "@lesson-planner/db/materials";
import { Button } from "@lesson-planner/ui/components/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@lesson-planner/ui/components/dialog";
import { Field, FieldLabel } from "@lesson-planner/ui/components/field";
import { Input } from "@lesson-planner/ui/components/input";
import { cn } from "@lesson-planner/ui/lib/utils";
import {
	ArrowLeft,
	BookOpen,
	ChevronLeft,
	ChevronRight,
	FileText,
	LogOut,
	Plus,
	Presentation,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { authClient } from "@/lib/auth-client";
import { localDate, pretty, request, shift } from "./client";
import { Study } from "./lesson";

function Join({
	joined,
}: {
	joined: (next: CalendarData, id: string) => void;
}) {
	const [open, toggle] = useState(false);
	const [error, fail] = useState("");
	const [busy, wait] = useState(false);
	return (
		<Dialog
			open={open}
			onOpenChange={(v) => {
				toggle(v);
				fail("");
			}}
		>
			<DialogTrigger render={<Button size="sm" />}>
				<Plus />
				Join class
			</DialogTrigger>
			<DialogContent className="sm:max-w-sm">
				<DialogHeader>
					<DialogTitle>Join a class</DialogTitle>
					<DialogDescription>
						Enter the code from your teacher. They’ll see your account name on
						the class list.
					</DialogDescription>
				</DialogHeader>
				<form
					className="grid gap-4"
					onSubmit={async (e) => {
						e.preventDefault();
						wait(true);
						fail("");
						const code = String(
							new FormData(e.currentTarget).get("code"),
						).replace(/\s/g, "");
						try {
							const result = await request<{ room: string }>({
								action: "join",
								code,
							});
							joined(
								await request<CalendarData>({ action: "calendar" }),
								result.room,
							);
							toggle(false);
							toast.success("Class joined.");
						} catch (err) {
							fail((err as Error).message);
						} finally {
							wait(false);
						}
					}}
				>
					<Field>
						<FieldLabel htmlFor="invite">Class code</FieldLabel>
						<Input
							required
							autoComplete="off"
							placeholder="12-character code"
							id="invite"
							name="code"
							className="font-mono uppercase placeholder:normal-case"
						/>
					</Field>
					{error && (
						<p className="text-destructive text-sm" role="alert">
							{error}
						</p>
					)}
					<Button type="submit" disabled={busy}>
						Join class
					</Button>
				</form>
			</DialogContent>
		</Dialog>
	);
}

export function StudentCalendar({
	initial,
	name,
}: {
	initial: CalendarData;
	name: string;
}) {
	const [data, set] = useState(initial);
	const [room, filter] = useState("");
	const [day, select] = useState("");
	const [active, open] = useState("");
	useEffect(() => {
		select(localDate());
	}, []);
	const lessons = data.lessons.filter((l) => !room || l.room === room);
	const today = localDate();
	const week = day
		? shift(day, -((new Date(day + "T12:00:00").getDay() + 6) % 7))
		: "";
	const lesson = lessons.find((l) => l.id === active);
	const items = lessons.filter((l) => l.date === day);
	const neighbor = lessons.find((l) => l.date > day) ?? lessons.at(-1);
	const roomName = data.classes.find((c) => c.id === room)?.name;
	function joined(next: CalendarData, id: string) {
		set(next);
		filter(id);
		open("");
		const list = next.lessons.filter((l) => l.room === id);
		select((list.find((l) => l.date >= today) ?? list.at(-1))?.date ?? today);
	}
	return (
		<div className="bg-background min-h-dvh">
			<header className="border-b">
				<div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-8">
					<div className="font-heading flex items-center gap-2.5 text-2xl font-semibold tracking-tight">
						<Image src="/book.svg" alt="" width={27} height={23} unoptimized />
						Chalk
					</div>
					<div className="flex items-center gap-2">
						<span className="text-muted-foreground mr-2 hidden max-w-44 truncate text-sm sm:block">
							{name}
						</span>
						{data.teacher && (
							<Button
								size="sm"
								variant="ghost"
								nativeButton={false}
								render={<Link href="/" />}
							>
								Planner
							</Button>
						)}
						<Join joined={joined} />
						<Button
							size="icon-sm"
							variant="ghost"
							aria-label="Sign out"
							title="Sign out"
							onClick={async () => {
								await authClient.signOut();
								location.assign("/login?next=student");
							}}
						>
							<LogOut />
						</Button>
					</div>
				</div>
			</header>
			<main className="mx-auto max-w-6xl px-4 py-8 sm:px-8 sm:py-12">
				{lesson ? (
					<>
						<Button
							variant="ghost"
							className="text-muted-foreground mb-5 -ml-3"
							onClick={() => open("")}
						>
							<ArrowLeft />
							{pretty(day)}
						</Button>
						<Study
							key={lesson.id}
							lesson={lesson}
							onFeedback={(response) =>
								set((d) => ({
									...d,
									lessons: d.lessons.map((l) =>
										l.id === lesson.id ? { ...l, response } : l,
									),
								}))
							}
						/>
					</>
				) : (
					<>
						<h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
							My lessons
						</h1>
						{data.classes.length > 0 && (
							<div className="mt-5 flex flex-wrap gap-2">
								{[{ id: "", name: "All classes" }, ...data.classes].map((c) => (
									<Button
										key={c.id}
										aria-pressed={room === c.id}
										className="max-w-full rounded-full"
										variant={room === c.id ? "default" : "outline"}
										size="sm"
										onClick={() => filter(c.id)}
									>
										<span className="truncate">{c.name}</span>
									</Button>
								))}
							</div>
						)}
						{day && (
							<section
								className="bg-card mt-7 rounded-2xl border p-2 shadow-xs sm:p-4"
								aria-label="Lesson calendar"
							>
								<div className="mb-3 flex items-center justify-between px-1 pt-1">
									<h2 className="font-heading text-lg font-semibold sm:text-xl">
										{new Date(day + "T12:00:00").toLocaleDateString("en-US", {
											month: "long",
											year: "numeric",
										})}
									</h2>
									<div className="flex gap-1">
										<Button
											size="sm"
											variant="outline"
											onClick={() => select(today)}
										>
											Today
										</Button>
										<Button
											size="icon-sm"
											variant="ghost"
											aria-label="Previous week"
											onClick={() => select(shift(day, -7))}
										>
											<ChevronLeft />
										</Button>
										<Button
											size="icon-sm"
											variant="ghost"
											aria-label="Next week"
											onClick={() => select(shift(day, 7))}
										>
											<ChevronRight />
										</Button>
									</div>
								</div>
								<div className="grid grid-cols-7 gap-1 sm:gap-2">
									{Array.from({ length: 7 }, (_, i) => {
										const date = shift(week, i);
										const d = new Date(date + "T12:00:00");
										const events = lessons.filter((l) => l.date === date);
										return (
											<button
												type="button"
												key={date}
												aria-pressed={date === day}
												aria-label={
													pretty(date) + ", " + events.length + " lessons"
												}
												onClick={() => select(date)}
												className={cn(
													"hover:bg-muted focus-visible:ring-ring flex min-w-0 cursor-pointer flex-col items-center gap-1.5 rounded-xl border border-transparent py-3 transition-colors focus-visible:ring-2",
													date === day &&
														"border-brand-strong/20 bg-brand-soft text-brand-strong hover:bg-brand-soft",
												)}
											>
												<span className="text-xs font-medium sm:text-sm">
													{d.toLocaleDateString("en-US", { weekday: "short" })}
												</span>
												<span
													className={cn(
														"font-heading grid size-8 place-items-center rounded-full text-xl font-medium tabular-nums",
														date === today &&
															"bg-primary text-primary-foreground",
													)}
												>
													{d.getDate()}
												</span>
												<span className="flex h-1.5 gap-1">
													{events.slice(0, 3).map((l) => (
														<span
															key={l.id}
															className="bg-brand-strong size-1.5 rounded-full"
														/>
													))}
												</span>
											</button>
										);
									})}
								</div>
							</section>
						)}
						<section className="mt-9">
							<h2 className="font-heading mb-4 text-2xl font-semibold tracking-tight">
								{day ? pretty(day) : "Lessons"}
							</h2>
							{items.length ? (
								<div className="grid gap-3">
									{items.map((l) => (
										<button
											type="button"
											key={l.id}
											className="bg-card hover:bg-muted/60 flex cursor-pointer items-center gap-4 rounded-xl border p-4 text-left transition-colors sm:p-5"
											onClick={() => open(l.id)}
										>
											<span className="bg-brand-soft text-brand-strong hidden size-12 shrink-0 place-items-center rounded-xl sm:grid">
												<BookOpen className="size-5" />
											</span>
											<span className="grid min-w-0 flex-1 gap-1">
												<span className="text-brand-strong truncate text-sm font-medium">
													{l.name}
												</span>
												<span className="font-heading text-xl leading-tight font-medium wrap-anywhere">
													{l.title}
												</span>
												<span className="text-muted-foreground mt-1 flex flex-wrap items-center gap-3 text-xs">
													{(l.stage || l.slides) && (
														<span className="flex items-center gap-1">
															<Presentation className="size-3.5" />
															Stage
														</span>
													)}
													{l.worksheet && (
														<span className="flex items-center gap-1">
															<FileText className="size-3.5" />
															Worksheet
														</span>
													)}
													Ask Chalk
												</span>
											</span>
											<ChevronRight className="text-muted-foreground size-4 shrink-0" />
										</button>
									))}
								</div>
							) : (
								<div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed px-5 py-9 text-center">
									<Image
										unoptimized
										src="/apple.webp"
										width={102}
										height={68}
										alt=""
										className="mascot-outline"
									/>
									<p className="font-heading text-xl font-medium">
										{data.classes.length
											? "No lessons for this day"
											: "Join your first class"}
									</p>
									<p className="text-muted-foreground max-w-sm text-sm">
										{data.classes.length
											? "Select a different day to review your lessons."
											: "Ask your teacher for a class code. Lessons from all your classes will appear on this calendar."}
									</p>
									{neighbor && (
										<Button
											variant="outline"
											onClick={() => select(neighbor.date)}
										>
											Go to {pretty(neighbor.date)}
											<ChevronRight />
										</Button>
									)}
								</div>
							)}
						</section>
						{roomName && (
							<Button
								className="text-muted-foreground mt-6"
								variant="ghost"
								size="sm"
								onClick={async () => {
									if (
										!window.confirm(
											"Leave " +
												roomName +
												"? You’ll need a class code to rejoin.",
										)
									)
										return;
									try {
										await request({ action: "leave", id: room });
										set(await request<CalendarData>({ action: "calendar" }));
										filter("");
									} catch (e) {
										toast.error((e as Error).message);
									}
								}}
							>
								Leave class
							</Button>
						)}
					</>
				)}
			</main>
		</div>
	);
}
