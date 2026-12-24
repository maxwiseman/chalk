import { Badge } from "@lesson-planner/ui/components/badge";
import { Button } from "@lesson-planner/ui/components/button";
import { Field, FieldLabel } from "@lesson-planner/ui/components/field";
import { Input } from "@lesson-planner/ui/components/input";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupInput,
	InputGroupText,
} from "@lesson-planner/ui/components/input-group";
import { Textarea } from "@lesson-planner/ui/components/textarea";
import { Check, Copy, Pencil, Printer } from "lucide-react";
import { type ReactNode, useRef, useState } from "react";
import { toast } from "sonner";
import { gradeName, lessonText, minutes, type Plan, states } from "./data";
import { type Destination, lessonLinks } from "./lesson-links";
import { Status } from "./lessons";
import { Hint } from "./ui";

const fields = {
	objective: "Learning goal",
	prior: "Before you start",
	approach: "Why this works",
	support: "Support and extension",
	assessment: "Exit ticket",
};
type Block = keyof typeof fields;

function Section({ title, children }: { title: string; children: ReactNode }) {
	return (
		<section>
			<h3 className="font-heading text-lg font-semibold tracking-tight">
				{title}
			</h3>
			<div className="text-foreground/90 mt-1.5 text-pretty whitespace-pre-line">
				{children}
			</div>
		</section>
	);
}

type ReaderProps = {
	plan: Plan;
	slides: { title: string }[];
	questions: number;
	jump: (target: Destination) => void;
};

export function LessonPlan({
	plan,
	slides,
	questions,
	jump,
	save,
	setDirty,
}: ReaderProps & {
	save: (plan: Plan) => void;
	setDirty: (value: boolean) => void;
}) {
	const [edit, setEdit] = useState(false);
	const [draft, set] = useState(plan);
	const body = useRef<HTMLElement>(null);
	function top() {
		body.current?.scrollTo(0, 0);
	}
	function change(updates: Partial<Plan>) {
		set({ ...draft, ...updates });
		setDirty(true);
	}
	function cancel() {
		set(plan);
		setDirty(false);
		setEdit(false);
		top();
	}
	return (
		<form
			className="flex min-h-0 flex-1 flex-col"
			onSubmit={(event) => {
				event.preventDefault();
				setDirty(false);
				save(
					edit
						? { ...draft, approved: false }
						: { ...plan, approved: !plan.approved },
				);
				setEdit(false);
				top();
			}}
		>
			<article
				ref={body}
				data-lesson-body
				className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 text-[0.9375rem] leading-relaxed wrap-anywhere sm:px-9 sm:py-7"
			>
				{edit ? (
					<div className="mx-auto max-w-3xl">
						<Editor draft={draft} change={change} />
					</div>
				) : (
					<Reader
						plan={plan}
						slides={slides}
						questions={questions}
						jump={jump}
					/>
				)}
			</article>
			<div className="bg-popover flex shrink-0 items-center gap-1 border-t px-3 py-3 sm:gap-2 sm:px-7 print:hidden">
				{edit ? (
					<span className="text-muted-foreground mr-auto text-sm">
						Editing lesson
					</span>
				) : (
					<>
						<div className="hidden sm:block">
							<Status plan={plan} />
						</div>
						<Hint label="Copy lesson">
							<Button
								variant="ghost"
								size="icon-sm"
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
								variant="ghost"
								size="icon-sm"
								aria-label="Print lesson"
								onClick={() => window.print()}
							>
								<Printer />
							</Button>
						</Hint>

						<div className="mr-auto" />
					</>
				)}
				{edit ? (
					<Button key="cancel" variant="ghost" onClick={cancel}>
						Cancel
					</Button>
				) : (
					<Button
						key="edit"
						variant="outline"
						onClick={() => {
							set(plan);
							setEdit(true);
							top();
						}}
					>
						<Pencil />
						Edit
					</Button>
				)}
				{!edit && plan.approved ? (
					<Button key="reopen" type="submit" variant="outline">
						Reopen as draft
					</Button>
				) : (
					<Button key="submit" type="submit">
						{!edit && <Check />}
						{edit ? "Save draft" : "Approve lesson"}
					</Button>
				)}
			</div>
		</form>
	);
}
function Reader({ plan, slides, questions, jump }: ReaderProps) {
	function references(detail: string) {
		return lessonLinks(detail, slides, questions).map(({ text, link }, i) => {
			if (!link) return text;
			const label =
				link.tab === "stage"
					? "Open slide " + (link.index + 1)
					: "Open worksheet question " + (link.index + 1);
			return (
				<button
					key={i + "-" + text}
					type="button"
					title={label}
					aria-label={label + " · " + text}
					className="text-brand-strong decoration-brand-strong/45 hover:decoration-brand-strong focus-visible:ring-ring inline cursor-pointer rounded-xs text-left underline underline-offset-3 focus-visible:ring-2 print:text-inherit print:no-underline"
					onClick={() => jump(link)}
				>
					{text}
				</button>
			);
		});
	}
	return (
		<div className="mx-auto max-w-6xl">
			<header className="hidden print:block">
				<h2 className="mb-1 text-2xl font-semibold">{plan.title}</h2>
				<p className="mb-5">
					{gradeName(plan.grade)} · {states[plan.state]} · {minutes(plan)}{" "}
					minutes
				</p>
			</header>
			<div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_minmax(17.5rem,0.48fr)] lg:gap-10 print:block">
				<div className="grid gap-7">
					<section className="bg-brand-soft/60 rounded-lg px-4.5 py-4 print:border">
						<h3 className="text-brand-strong text-sm font-medium">
							{fields.objective}
						</h3>
						<p className="font-heading mt-1 text-lg leading-snug text-pretty whitespace-pre-line">
							{plan.objective}
						</p>
						{plan.standards.length > 0 && (
							<ul
								aria-label="Standards"
								className="mt-3 flex flex-wrap gap-1.5"
							>
								{plan.standards.map((code) => (
									<li key={code}>
										<Badge variant="secondary">{code}</Badge>
									</li>
								))}
							</ul>
						)}
					</section>

					<section>
						<h3 className="font-heading text-lg font-semibold tracking-tight">
							Lesson sequence
						</h3>
						<ol className="mt-3">
							{plan.steps.map((step, i) => (
								<li
									key={"step-" + i}
									className="group/step relative flex gap-4 pb-6 last:pb-0"
								>
									<span
										aria-hidden
										className="bg-border absolute top-8 bottom-1 left-3.5 w-px group-last/step:hidden"
									/>
									<span
										aria-hidden
										className="bg-background text-muted-foreground grid size-7 shrink-0 place-items-center rounded-full border text-xs font-medium tabular-nums"
									>
										{i + 1}
									</span>
									<div className="min-w-0 flex-1">
										<div className="flex items-baseline justify-between gap-3">
											<h4 className="font-semibold">{step.title}</h4>
											<span className="text-muted-foreground shrink-0 text-sm tabular-nums">
												{step.minutes} min
											</span>
										</div>
										<p className="text-foreground/90 mt-1 text-pretty whitespace-pre-line">
											{references(step.detail)}
										</p>
									</div>
								</li>
							))}
						</ol>
					</section>

					<Section title={fields.assessment}>
						{references(plan.assessment)}
					</Section>
				</div>
				<aside className="grid gap-6 text-sm leading-relaxed lg:border-l lg:pl-8 print:mt-5">
					<Section title="Materials">
						{plan.materials.some((item) => item.trim()) ? (
							<ul className="marker:text-muted-foreground list-disc space-y-0.5 pl-5">
								{plan.materials
									.filter((item) => item.trim())
									.map((item) => (
										<li key={item}>{item}</li>
									))}
							</ul>
						) : (
							"None required"
						)}
					</Section>

					<Section title={fields.prior}>{plan.prior}</Section>
					<Section title={fields.approach}>{plan.approach}</Section>
					<Section title={fields.support}>{plan.support}</Section>
				</aside>
			</div>
		</div>
	);
}

function Editor({
	draft,
	change,
}: {
	draft: Plan;
	change: (updates: Partial<Plan>) => void;
}) {
	const block = (field: Block) => (
		<Field>
			<FieldLabel htmlFor={"lesson-" + field}>{fields[field]}</FieldLabel>
			<Textarea
				id={"lesson-" + field}
				value={draft[field]}
				required
				rows={3}
				onChange={(e) => change({ [field]: e.target.value })}
			/>
		</Field>
	);
	return (
		<div className="flex flex-col gap-6">
			<Field>
				<FieldLabel htmlFor="lesson-title">Title</FieldLabel>
				<Input
					id="lesson-title"
					required
					value={draft.title}
					onChange={(e) => change({ title: e.target.value })}
				/>
			</Field>
			<Field>
				<FieldLabel htmlFor="lesson-standards">Standards</FieldLabel>
				<Input
					id="lesson-standards"
					placeholder="Separate codes with commas"
					defaultValue={draft.standards.join(", ")}
					onChange={(e) =>
						change({
							standards: e.target.value
								.split(",")
								.map((v) => v.trim())
								.filter(Boolean),
						})
					}
				/>
			</Field>
			{block("objective")}
			<Field>
				<FieldLabel htmlFor="lesson-materials">
					Materials, one per line
				</FieldLabel>
				<Textarea
					id="lesson-materials"
					value={draft.materials.join("\n")}
					onChange={(e) => change({ materials: e.target.value.split("\n") })}
				/>
			</Field>
			{block("prior")}
			{block("approach")}
			<div>
				<div className="flex items-baseline justify-between">
					<h3 className="text-sm font-medium">Lesson sequence</h3>
					<span className="text-muted-foreground text-sm tabular-nums">
						{minutes(draft)} min in total
					</span>
				</div>
				<ol className="mt-3 flex flex-col gap-3">
					{draft.steps.map((step, i) => {
						const revise = (updates: Partial<typeof step>) =>
							change({
								steps: draft.steps.map((s, j) =>
									i === j ? { ...s, ...updates } : s,
								),
							});
						return (
							<li
								key={"step-" + i}
								className="bg-muted/40 flex flex-col gap-2.5 rounded-lg border p-3"
							>
								<div className="grid grid-cols-[1fr_6.5rem] gap-2.5">
									<Input
										required
										aria-label={"Step " + (i + 1) + " activity"}
										className="bg-card"
										value={step.title}
										onChange={(e) => revise({ title: e.target.value })}
									/>
									<InputGroup className="bg-card">
										<InputGroupInput
											aria-label={"Step " + (i + 1) + " minutes"}
											type="number"
											inputMode="numeric"
											min={1}
											required
											value={step.minutes || ""}
											onChange={(e) =>
												revise({ minutes: Number(e.target.value) })
											}
										/>
										<InputGroupAddon align="inline-end">
											<InputGroupText>min</InputGroupText>
										</InputGroupAddon>
									</InputGroup>
								</div>
								<Textarea
									required
									aria-label={"Step " + (i + 1) + " instructions"}
									className="bg-card"
									rows={3}
									value={step.detail}
									onChange={(e) => revise({ detail: e.target.value })}
								/>
							</li>
						);
					})}
				</ol>
			</div>
			{block("support")}
			{block("assessment")}
		</div>
	);
}
