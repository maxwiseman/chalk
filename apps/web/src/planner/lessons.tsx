import { Button } from "@lesson-planner/ui/components/button";
import { DialogFooter } from "@lesson-planner/ui/components/dialog";
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from "@lesson-planner/ui/components/empty";
import { Field, FieldLabel } from "@lesson-planner/ui/components/field";
import { Input } from "@lesson-planner/ui/components/input";
import { ScrollArea } from "@lesson-planner/ui/components/scroll-area";
import { Textarea } from "@lesson-planner/ui/components/textarea";
import {
	Check,
	CheckCircle2,
	ChevronRight,
	Copy,
	NotebookPen,
	Pencil,
	Printer,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Hint, Picker, SearchField } from "./controls";
import { gradeName, lessonText, minutes, type Plan, states } from "./data";

export function LessonRow({
	plan,
	open,
	day,
}: {
	plan: Plan;
	open: (plan: Plan) => void;
	day?: number;
}) {
	return (
		<Button
			type="button"
			variant="outline"
			className="lesson-row"
			onClick={() => open(plan)}
		>
			<span className="lesson-icon">
				{plan.approved ? <CheckCircle2 /> : <NotebookPen />}
			</span>
			<span>
				<strong>{plan.title}</strong>
				<span className="meta">
					{day ? "Day " + day + " · " : ""}
					{gradeName(plan.grade)} · {minutes(plan)} min ·{" "}
					{plan.approved ? "Approved" : plan.sample ? "Example" : "Draft"}
				</span>
			</span>
			<ChevronRight />
		</Button>
	);
}

export function Library({
	plans,
	open,
}: {
	plans: Plan[];
	open: (plan: Plan) => void;
}) {
	const [query, setQuery] = useState("");
	const [status, setStatus] = useState("");
	const results = plans.filter(
		(p) =>
			lessonText(p).toLowerCase().includes(query.trim().toLowerCase()) &&
			(!status || (status === "approved") === p.approved),
	);
	return (
		<>
			<div className="form-section">
				<div className="filter-row library-filter">
					<SearchField
						placeholder="Search lessons"
						value={query}
						change={setQuery}
					/>
					<Picker
						label="Status"
						value={status}
						change={setStatus}
						options={[
							{ value: "", label: "All lessons" },
							{ value: "approved", label: "Approved" },
							{ value: "drafts", label: "Drafts" },
						]}
					/>
				</div>
			</div>
			<ScrollArea className="results library">
				{results.length ? (
					results.map((plan) => (
						<LessonRow key={plan.id} plan={plan} open={open} />
					))
				) : (
					<Empty>
						<EmptyHeader>
							<EmptyMedia variant="icon">
								<NotebookPen />
							</EmptyMedia>
							<EmptyTitle>
								{plans.length ? "No matching lessons" : "No lessons yet"}
							</EmptyTitle>
							<EmptyDescription>
								{plans.length
									? "Try another keyword or status."
									: "Plans you create in this class will appear here."}
							</EmptyDescription>
						</EmptyHeader>
					</Empty>
				)}
			</ScrollArea>
		</>
	);
}

export function Review({
	plan,
	save,
}: {
	plan: Plan;
	save: (plan: Plan) => void;
}) {
	const [edit, setEdit] = useState(false);
	const [draft, set] = useState(plan);
	const fields = {
		objective: "Learning goal",
		prior: "Before you start",
		approach: "Why this works",
		support: "Support and extension",
		assessment: "Exit ticket",
	};
	const block = (field: keyof typeof fields) => (
		<section>
			<h3>{fields[field]}</h3>
			{edit ? (
				<Textarea
					aria-label={fields[field]}
					value={draft[field]}
					required
					rows={3}
					onChange={(e) => set({ ...draft, [field]: e.target.value })}
				/>
			) : (
				<p>{draft[field]}</p>
			)}
		</section>
	);
	return (
		<form
			onSubmit={(e) => {
				e.preventDefault();
				save({ ...draft, approved: !edit && !plan.approved });
				setEdit(false);
			}}
		>
			<article className="review scroll">
				<p className="meta">
					{gradeName(plan.grade)} · {states[plan.state]} · {minutes(draft)}{" "}
					minutes
					{plan.preview ? " · Local template" : plan.sample ? " · Example" : ""}
				</p>
				{edit ? (
					<Input
						aria-label="Title"
						required
						value={draft.title}
						onChange={(e) => set({ ...draft, title: e.target.value })}
					/>
				) : (
					<h2>{plan.title}</h2>
				)}
				{edit ? (
					<Field>
						<FieldLabel htmlFor="lesson-standards">Standards</FieldLabel>
						<Input
							id="lesson-standards"
							defaultValue={draft.standards.join(", ")}
							onChange={(e) =>
								set({
									...draft,
									standards: e.target.value
										.split(",")
										.map((v) => v.trim())
										.filter(Boolean),
								})
							}
						/>
					</Field>
				) : (
					draft.standards.length > 0 && <p>{draft.standards.join(" · ")}</p>
				)}
				{block("objective")}
				{block("prior")}
				{block("approach")}
				<section>
					<h3>Materials</h3>
					{edit ? (
						<Textarea
							aria-label="Materials"
							value={draft.materials.join("\n")}
							onChange={(e) =>
								set({ ...draft, materials: e.target.value.split("\n") })
							}
						/>
					) : (
						<p>{draft.materials.join(" · ") || "None required"}</p>
					)}
				</section>
				<section>
					<h3>Lesson sequence</h3>
					{draft.steps.map((step, i) => {
						const change = (updates: Partial<typeof step>) =>
							set({
								...draft,
								steps: draft.steps.map((s, j) =>
									i === j ? { ...s, ...updates } : s,
								),
							});
						return (
							<div className="step" key={"step-" + i}>
								{edit ? (
									<>
										<div className="filter-row">
											<Input
												required
												aria-label="Activity"
												value={step.title}
												onChange={(e) => change({ title: e.target.value })}
											/>
											<Input
												aria-label="Minutes"
												type="number"
												min={1}
												required
												value={step.minutes || ""}
												onChange={(e) =>
													change({ minutes: Number(e.target.value) })
												}
											/>
										</div>
										<Textarea
											required
											aria-label="Instructions"
											rows={3}
											value={step.detail}
											onChange={(e) => change({ detail: e.target.value })}
										/>
									</>
								) : (
									<>
										<strong>
											{step.title} · {step.minutes} min
										</strong>
										<p>{step.detail}</p>
									</>
								)}
							</div>
						);
					})}
				</section>
				{block("support")}
				{block("assessment")}
			</article>
			<DialogFooter className="actions">
				{edit ? (
					<Button
						variant="ghost"
						type="button"
						onClick={() => {
							set(plan);
							setEdit(false);
						}}
					>
						Cancel
					</Button>
				) : (
					<>
						<Hint label="Copy lesson">
							<Button
								type="button"
								variant="ghost"
								size="icon"
								aria-label="Copy lesson"
								onClick={() =>
									void navigator.clipboard.writeText(lessonText(plan)).then(
										() => toast.success("Copied lesson"),
										() => toast.error("Clipboard access unavailable"),
									)
								}
							>
								<Copy />
							</Button>
						</Hint>
						<Hint label="Print lesson">
							<Button
								type="button"
								variant="ghost"
								size="icon"
								aria-label="Print lesson"
								onClick={() => window.print()}
							>
								<Printer />
							</Button>
						</Hint>
						<Button
							type="button"
							variant="outline"
							onClick={() => setEdit(true)}
						>
							<Pencil />
							Edit
						</Button>
					</>
				)}
				<Button type="submit">
					<Check />
					{edit ? "Save draft" : plan.approved ? "Reopen draft" : "Approve"}
				</Button>
			</DialogFooter>
		</form>
	);
}
