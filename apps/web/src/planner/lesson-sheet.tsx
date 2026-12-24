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
import { Field, FieldLabel } from "@lesson-planner/ui/components/field";
import { Input } from "@lesson-planner/ui/components/input";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupInput,
	InputGroupText,
} from "@lesson-planner/ui/components/input-group";
import {
	Sheet,
	SheetContent,
	SheetTitle,
} from "@lesson-planner/ui/components/sheet";
import { Textarea } from "@lesson-planner/ui/components/textarea";
import { Check, Copy, Pencil, Printer, X } from "lucide-react";
import { type ReactNode, useState } from "react";
import { toast } from "sonner";
import { gradeName, lessonText, minutes, type Plan, states } from "./data";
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

export function LessonSheet({
	plan,
	open,
	close,
	save,
}: {
	plan: Plan;
	open: boolean;
	close: () => void;
	save: (plan: Plan) => void;
}) {
	const [dirty, setDirty] = useState(false);
	const [confirm, setConfirm] = useState(false);
	function leave() {
		if (dirty) setConfirm(true);
		else close();
	}
	return (
		<>
			<Sheet
				open={open}
				onOpenChange={(next) => {
					if (!next) leave();
				}}
			>
				<SheetContent
					data-lesson-sheet
					showCloseButton={false}
					className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-2xl"
				>
					<Lesson
						key={plan.id}
						plan={plan}
						close={leave}
						setDirty={setDirty}
						save={(next) => {
							setDirty(false);
							save(next);
						}}
					/>
				</SheetContent>
			</Sheet>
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

function Lesson({
	plan,
	save,
	close,
	setDirty,
}: {
	plan: Plan;
	save: (plan: Plan) => void;
	close: () => void;
	setDirty: (dirty: boolean) => void;
}) {
	const [edit, setEdit] = useState(false);
	const [draft, set] = useState(plan);
	function change(updates: Partial<Plan>) {
		set({ ...draft, ...updates });
		setDirty(true);
	}
	function cancel() {
		set(plan);
		setDirty(false);
		setEdit(false);
	}
	return (
		<form
			className="flex min-h-0 flex-1 flex-col"
			onSubmit={(e) => {
				e.preventDefault();
				// The sheet closes on save, so leave the form as it is.
				save({ ...draft, approved: !edit && !plan.approved });
			}}
		>
			<div className="flex h-14 shrink-0 items-center gap-1 border-b pr-3 pl-5 sm:pl-8 print:hidden">
				<div className="mr-auto">
					{edit ? (
						<span className="font-medium">Editing lesson</span>
					) : (
						<Status plan={plan} />
					)}
				</div>
				{!edit && (
					<>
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
					</>
				)}
				<Hint label="Close">
					<Button
						variant="ghost"
						size="icon-sm"
						aria-label="Close lesson"
						onClick={close}
					>
						<X />
					</Button>
				</Hint>
			</div>
			<article
				data-lesson-body
				className="min-h-0 flex-1 scrollbar-thin overflow-y-auto overscroll-contain px-5 py-6 text-[0.9375rem] leading-relaxed sm:px-8 sm:py-8"
			>
				{edit ? (
					<>
						<SheetTitle className="sr-only">Edit {plan.title}</SheetTitle>
						<Editor draft={draft} change={change} />
					</>
				) : (
					<Reader plan={plan} />
				)}
			</article>
			<div className="bg-muted/40 flex shrink-0 items-center justify-end gap-2 border-t px-5 py-3.5 sm:px-8 print:hidden">
				{edit ? (
					<Button key="cancel" variant="ghost" onClick={cancel}>
						Cancel
					</Button>
				) : (
					<Button key="edit" variant="outline" onClick={() => setEdit(true)}>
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

function Reader({ plan }: { plan: Plan }) {
	return (
		<div className="flex flex-col gap-7">
			<header>
				<p className="text-muted-foreground text-sm">
					{gradeName(plan.grade)} · {states[plan.state]} · {minutes(plan)}{" "}
					minutes
					{plan.preview ? " · Local template" : ""}
				</p>
				<SheetTitle className="mt-1.5 text-3xl leading-tight tracking-tight text-balance">
					{plan.title}
				</SheetTitle>
				{plan.standards.length > 0 && (
					<ul aria-label="Standards" className="mt-3 flex flex-wrap gap-1.5">
						{plan.standards.map((code) => (
							<li key={code}>
								<Badge variant="secondary">{code}</Badge>
							</li>
						))}
					</ul>
				)}
			</header>
			<section className="bg-brand-soft/60 rounded-lg px-4.5 py-4 print:border">
				<h3 className="text-brand-strong text-sm font-medium">
					{fields.objective}
				</h3>
				<p className="font-heading mt-1 text-lg leading-snug text-pretty whitespace-pre-line">
					{plan.objective}
				</p>
			</section>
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
									{step.detail}
								</p>
							</div>
						</li>
					))}
				</ol>
			</section>
			<Section title={fields.support}>{plan.support}</Section>
			<Section title={fields.assessment}>{plan.assessment}</Section>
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
