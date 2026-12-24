import { Button } from "@lesson-planner/ui/components/button";
import { Checkbox } from "@lesson-planner/ui/components/checkbox";
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from "@lesson-planner/ui/components/empty";
import { Label } from "@lesson-planner/ui/components/label";
import { Skeleton } from "@lesson-planner/ui/components/skeleton";
import { cn } from "@lesson-planner/ui/lib/utils";
import { ExternalLink, ListChecks, SearchX } from "lucide-react";
import { useDeferredValue, useEffect, useState } from "react";
import { loadStandards, type Standard, states } from "./data";
import {
	GradePicker,
	Hint,
	PanelFooter,
	PanelHeader,
	Picker,
	SearchField,
} from "./ui";

const most = 12;
const page = 50;
const subjects = [
	{ value: "", label: "All subjects" },
	...["Mathematics", "English Language Arts", "Science", "Social Studies"].map(
		(value) => ({ value, label: value }),
	),
];

export function Standards({
	state,
	grade,
	initial,
	save,
}: {
	state: string;
	grade: string;
	initial: Standard[];
	save: (items: Standard[]) => void;
}) {
	const [rows, setRows] = useState<Standard[]>();
	const [failed, setFailed] = useState(false);
	const [query, setQuery] = useState("");
	const search = useDeferredValue(query).trim().toLowerCase().split(/\s+/);
	const [only, setOnly] = useState(false);
	const [subject, setSubject] = useState("");
	const [level, setLevel] = useState(grade);
	const [selected, setSelected] = useState(initial);
	const [limit, setLimit] = useState(page);
	useEffect(() => {
		const ctrl = new AbortController();
		loadStandards(state, ctrl.signal)
			.then(setRows)
			.catch(() => {
				if (!ctrl.signal.aborted) setFailed(true);
			});
		return () => ctrl.abort();
	}, [state]);
	const matches = only
		? selected
		: rows?.filter(
				(s) =>
					(!subject || s.subject === subject) &&
					s.grades.includes(level) &&
					search.every((q) =>
						(s.code + " " + s.text + " " + (s.domain ?? ""))
							.toLowerCase()
							.includes(q),
					),
			);
	function filter(apply: () => void) {
		apply();
		setOnly(false);
		setLimit(page);
	}
	const full = selected.length >= most;
	return (
		<>
			<PanelHeader title={states[state] + " standards"}>
				Choose up to {most} for Chalk to plan against in this chat.
			</PanelHeader>
			<div className="flex shrink-0 flex-col gap-2.5 border-b px-5 pb-3 sm:px-6">
				<div className="grid grid-cols-2 gap-2.5 sm:grid-cols-[1fr_1fr_1.6fr]">
					<GradePicker
						grade={level}
						change={(v) => filter(() => setLevel(v))}
					/>
					<Picker
						label="Subject"
						value={subject}
						options={subjects}
						change={(v) => filter(() => setSubject(v))}
					/>
					<SearchField
						className="col-span-2 sm:col-span-1"
						placeholder="Search by keyword or code"
						value={query}
						change={(v) => filter(() => setQuery(v))}
					/>
				</div>
				<div className="text-muted-foreground -mr-2 flex min-h-8 items-center justify-between text-sm tabular-nums">
					<span aria-live="polite">
						{matches &&
							matches.length.toLocaleString() +
								(matches.length === 1 ? " standard" : " standards")}
					</span>
					<Button
						size="sm"
						variant="ghost"
						aria-pressed={only}
						disabled={!only && !selected.length}
						onClick={() => setOnly(!only)}
					>
						{only ? "Show all" : `${selected.length} of ${most} selected`}
					</Button>
				</div>
			</div>
			<div
				className="h-[46dvh] min-h-0 shrink scrollbar-thin overflow-y-auto overscroll-contain"
				key={query + subject + level + only}
			>
				{failed && (
					<Empty>
						<EmptyHeader>
							<EmptyTitle>Couldn’t load standards</EmptyTitle>
							<EmptyDescription>
								Check your connection, then reopen this window.
							</EmptyDescription>
						</EmptyHeader>
					</Empty>
				)}
				{!failed && !matches && (
					<div role="status" className="divide-y px-5 sm:px-6">
						<span className="sr-only">Loading standards…</span>
						{[70, 85, 55, 78, 64].map((width) => (
							<div key={width} className="flex gap-3 py-4">
								<Skeleton className="size-4 rounded-sm" />
								<div className="flex-1 space-y-2.5">
									<Skeleton className="h-3.5 w-28" />
									<Skeleton className="h-3.5" style={{ width: width + "%" }} />
								</div>
							</div>
						))}
					</div>
				)}
				{matches?.length === 0 && !failed && (
					<Empty className="h-full">
						<EmptyHeader>
							<EmptyMedia variant="icon">
								{only ? <ListChecks /> : <SearchX />}
							</EmptyMedia>
							<EmptyTitle>
								{only ? "Nothing selected" : "No matching standards"}
							</EmptyTitle>
							<EmptyDescription>
								{only
									? "Standards you check will be listed here."
									: "Try another keyword, subject or grade."}
							</EmptyDescription>
						</EmptyHeader>
					</Empty>
				)}
				{!!matches?.length && (
					<ul className="divide-y">
						{matches.slice(0, limit).map((item) => {
							const checked = selected.some((s) => s.id === item.id);
							const locked = !checked && full;
							return (
								<li
									key={item.id}
									className={cn(
										"flex items-start gap-1 pr-3 transition-colors sm:pr-4",
										checked ? "bg-brand-soft/50" : "hover:bg-muted/60",
									)}
								>
									<Label
										className={cn(
											"flex-1 items-start gap-3 py-3.5 pl-5 leading-normal font-normal sm:pl-6",
											locked ? "opacity-50" : "cursor-pointer",
										)}
									>
										<Checkbox
											className="mt-0.5"
											checked={checked}
											disabled={locked}
											onCheckedChange={() =>
												setSelected(
													checked
														? selected.filter((s) => s.id !== item.id)
														: [...selected, item],
												)
											}
										/>
										<span className="min-w-0">
											<span className="flex flex-wrap items-baseline gap-x-2">
												<span className="font-medium">
													{item.code === "Uncoded" ? "No code" : item.code}
												</span>
												<span className="text-muted-foreground text-xs">
													{item.subject}
												</span>
											</span>
											<span className="text-foreground/85 mt-0.5 block text-pretty">
												{item.text}
											</span>
										</span>
									</Label>
									<Hint label="View source">
										<Button
											variant="ghost"
											size="icon-sm"
											className="text-muted-foreground mt-2.5"
											nativeButton={false}
											render={
												<a
													href={item.source}
													target="_blank"
													rel="noreferrer"
													aria-label={"Source for " + item.code}
												/>
											}
										>
											<ExternalLink />
										</Button>
									</Hint>
								</li>
							);
						})}
					</ul>
				)}
				{matches && matches.length > limit && (
					<div className="border-t p-3 text-center">
						<Button
							variant="ghost"
							size="sm"
							onClick={() => setLimit(limit + page)}
						>
							Show more
						</Button>
					</div>
				)}
			</div>
			<PanelFooter className="justify-between sm:justify-between">
				<a
					className="text-muted-foreground hover:text-foreground text-xs underline-offset-4 hover:underline"
					href="/standards/credits.txt"
					target="_blank"
					rel="noreferrer"
				>
					Sources & licenses
				</a>
				<Button onClick={() => save(selected)}>
					{selected.length
						? "Use " +
							selected.length +
							(selected.length === 1 ? " standard" : " standards")
						: "Done"}
				</Button>
			</PanelFooter>
		</>
	);
}
