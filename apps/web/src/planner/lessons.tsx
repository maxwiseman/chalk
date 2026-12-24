import { Badge } from "@lesson-planner/ui/components/badge";
import { Button } from "@lesson-planner/ui/components/button";
import {
	Empty,
	EmptyContent,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from "@lesson-planner/ui/components/empty";
import {
	Item,
	ItemActions,
	ItemContent,
	ItemDescription,
	ItemTitle,
} from "@lesson-planner/ui/components/item";
import {
	ToggleGroup,
	ToggleGroupItem,
} from "@lesson-planner/ui/components/toggle-group";
import { cn } from "@lesson-planner/ui/lib/utils";
import {
	Check,
	ChevronRight,
	FileText,
	NotebookPen,
	Presentation,
	SearchX,
} from "lucide-react";
import { useState } from "react";
import { type Course, gradeName, lessonText, minutes, type Plan } from "./data";
import { SearchField } from "./ui";

export function Status({ plan }: { plan: Plan }) {
	if (plan.approved)
		return (
			<Badge className="bg-success-soft text-success">
				<Check />
				Approved
			</Badge>
		);
	return (
		<Badge variant="outline" className="text-muted-foreground">
			{plan.sample ? "Example" : "Draft"}
		</Badge>
	);
}

function Contents({ plan }: { plan: Plan }) {
	const counts = plan.counts;
	if (!counts || (!counts.slides && !counts.questions)) return null;
	return (
		<span className="text-muted-foreground mt-1 flex flex-wrap items-center gap-3 text-xs">
			{counts.slides > 0 && (
				<span className="flex items-center gap-1">
					<Presentation className="size-3.5" />
					{counts.slides} {counts.slides === 1 ? "slide" : "slides"}
				</span>
			)}
			{counts.questions > 0 && (
				<span className="flex items-center gap-1">
					<FileText className="size-3.5" />
					{counts.questions} {counts.questions === 1 ? "question" : "questions"}
				</span>
			)}
		</span>
	);
}

/* The lessons from one reply. Several lessons read as a numbered sequence. */
export function LessonSet({
	plans,
	open,
}: {
	plans: Plan[];
	open: (plan: Plan) => void;
}) {
	if (!plans.length) return null;
	const many = plans.length > 1;
	const total = plans.reduce((sum, plan) => sum + minutes(plan), 0);
	return (
		<div className="bg-card overflow-hidden rounded-xl border shadow-xs not-first:mt-1">
			{many && (
				<div className="bg-muted/40 text-muted-foreground flex items-center justify-between border-b px-4 py-2 text-xs tabular-nums">
					<span>{plans.length} lessons</span>
					<span>{total} min in total</span>
				</div>
			)}
			<ul className="divide-y">
				{plans.map((plan, index) => (
					<li key={plan.id}>
						<Item
							className="group/lesson hover:bg-muted/50 flex-nowrap rounded-none border-0 px-4 py-3 text-left focus-visible:ring-inset"
							render={<button type="button" onClick={() => open(plan)} />}
						>
							<span className="bg-brand-soft text-brand-strong grid size-10 shrink-0 place-items-center rounded-md">
								{many || plan.sequenceDay ? (
									<span className="text-center leading-none">
										<span className="block text-[0.625rem] font-medium">
											Day
										</span>
										<span className="font-heading mt-0.5 block text-base leading-none font-semibold">
											{plan.sequenceDay ?? index + 1}
										</span>
									</span>
								) : (
									<NotebookPen className="size-4.5" />
								)}
							</span>
							<ItemContent className="min-w-0 gap-0.5">
								<ItemTitle className="block max-w-full truncate">
									{plan.title}
								</ItemTitle>
								<ItemDescription className="line-clamp-1 text-[0.8125rem]">
									{plan.objective}
								</ItemDescription>
								<Contents plan={plan} />
							</ItemContent>
							<ItemActions className="shrink-0 gap-2.5">
								<span className="text-muted-foreground text-xs tabular-nums @max-lg/main:hidden">
									{minutes(plan)} min
								</span>
								<span className={cn(!plan.approved && "@max-lg/main:hidden")}>
									<Status plan={plan} />
								</span>
								<ChevronRight className="text-muted-foreground size-4 transition-transform group-hover/lesson:translate-x-0.5" />
							</ItemActions>
						</Item>
					</li>
				))}
			</ul>
		</div>
	);
}

const filters = [
	{ value: "all", label: "All", match: () => true },
	{ value: "drafts", label: "Drafts", match: (p: Plan) => !p.approved },
	{ value: "approved", label: "Approved", match: (p: Plan) => p.approved },
];

export function Library({
	course,
	open,
	plan,
}: {
	course: Course;
	open: (plan: Plan) => void;
	plan: () => void;
}) {
	const plans = course.chats.flatMap((chat) => chat.plans);
	const [query, setQuery] = useState("");
	const [status, setStatus] = useState("all");
	const match = filters.find((f) => f.value === status)?.match;
	const results = plans.filter(
		(p) =>
			lessonText(p).toLowerCase().includes(query.trim().toLowerCase()) &&
			match?.(p),
	);
	return (
		<div className="min-h-0 flex-1 scrollbar-thin overflow-y-auto">
			<div className="mx-auto flex min-h-full w-full max-w-5xl flex-col px-5 pt-6 pb-12 @3xl/main:px-10 @3xl/main:pt-10">
				<h1 className="font-heading text-3xl font-medium tracking-tight">
					Lesson library
				</h1>
				<p className="text-muted-foreground mt-1.5">
					Every lesson you’ve planned for {course.name}.
				</p>
				{plans.length > 0 && (
					<div className="mt-6 flex flex-wrap items-center gap-3">
						<SearchField
							className="bg-card min-w-52 flex-1"
							placeholder="Search lessons"
							value={query}
							change={setQuery}
						/>
						<ToggleGroup
							aria-label="Filter by status"
							variant="outline"
							spacing={0}
							className="bg-card"
							value={[status]}
							onValueChange={([next]) => {
								if (next) setStatus(next);
							}}
						>
							{filters.map((filter) => (
								<ToggleGroupItem
									key={filter.value}
									value={filter.value}
									className="gap-1.5 group-data-[spacing=0]/toggle-group:px-3"
								>
									{filter.label}
									<span className="text-muted-foreground text-xs font-normal tabular-nums">
										{plans.filter(filter.match).length}
									</span>
								</ToggleGroupItem>
							))}
						</ToggleGroup>
					</div>
				)}
				{results.length ? (
					<ul className="mt-5 grid gap-3 @2xl/main:grid-cols-2 @5xl/main:grid-cols-3">
						{results.map((item) => (
							<li key={item.id}>
								<button
									type="button"
									onClick={() => open(item)}
									className="bg-card hover:border-input focus-visible:border-ring focus-visible:ring-ring/50 flex h-full w-full flex-col rounded-xl border p-4.5 text-left shadow-xs transition-[border-color,box-shadow] outline-none hover:shadow-sm focus-visible:ring-3"
								>
									<span className="font-heading text-lg leading-snug font-medium text-balance">
										{item.title}
									</span>
									<span className="text-muted-foreground mt-1.5 mb-5 line-clamp-2 text-sm">
										{item.objective}
									</span>
									<Contents plan={item} />
									<span className="text-muted-foreground mt-auto flex w-full items-center justify-between gap-2 pt-3 text-xs tabular-nums">
										{gradeName(item.grade)} · {minutes(item)} min
										<Status plan={item} />
									</span>
								</button>
							</li>
						))}
					</ul>
				) : (
					<Empty>
						<EmptyHeader>
							<EmptyMedia variant="icon">
								{plans.length ? <SearchX /> : <NotebookPen />}
							</EmptyMedia>
							<EmptyTitle>
								{plans.length ? "No matching lessons" : "No lessons yet"}
							</EmptyTitle>
							<EmptyDescription>
								{plans.length
									? "Try another keyword or status."
									: "Lessons you plan in this class are collected here."}
							</EmptyDescription>
						</EmptyHeader>
						{!plans.length && (
							<EmptyContent>
								<Button onClick={plan}>Plan a lesson</Button>
							</EmptyContent>
						)}
					</Empty>
				)}
			</div>
		</div>
	);
}
