import { Button } from "@lesson-planner/ui/components/button";
import {
	Field,
	FieldDescription,
	FieldError,
	FieldLabel,
	FieldTitle,
} from "@lesson-planner/ui/components/field";
import { Input } from "@lesson-planner/ui/components/input";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupInput,
	InputGroupText,
} from "@lesson-planner/ui/components/input-group";
import {
	Item,
	ItemActions,
	ItemContent,
	ItemDescription,
	ItemTitle,
} from "@lesson-planner/ui/components/item";
import { Skeleton } from "@lesson-planner/ui/components/skeleton";
import { Textarea } from "@lesson-planner/ui/components/textarea";
import {
	ToggleGroup,
	ToggleGroupItem,
} from "@lesson-planner/ui/components/toggle-group";
import {
	Brain,
	ChevronRight,
	FileText,
	type LucideIcon,
	Monitor,
	Moon,
	Pencil,
	Sun,
	Trash2,
} from "lucide-react";
import Link from "next/link";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";
import {
	type Course,
	gradeName,
	type Mode,
	type Note,
	type Panel,
	type Profile,
	states,
} from "./data";
import { newCourse } from "./preview";
import {
	GradePicker,
	Hint,
	PanelBody,
	PanelFooter,
	PanelForm,
	PanelHeader,
	Picker,
	StatePicker,
} from "./ui";

/* A row that leads from one dialog to another. */
function LinkRow({
	icon: Icon,
	title,
	detail,
	...props
}: {
	icon: LucideIcon;
	title: string;
	detail: string;
	disabled?: boolean;
	onClick: (event: React.MouseEvent<HTMLButtonElement>) => void;
}) {
	return (
		<Item
			variant="outline"
			size="sm"
			className="hover:bg-muted/60 flex-nowrap text-left disabled:opacity-50"
			render={<button type="button" {...props} />}
		>
			<Icon className="text-muted-foreground size-4 shrink-0" />
			<ItemContent className="min-w-0 gap-0">
				<ItemTitle>{title}</ItemTitle>
				<ItemDescription className="line-clamp-1 text-xs">
					{detail}
				</ItemDescription>
			</ItemContent>
			<ChevronRight className="text-muted-foreground size-4 shrink-0" />
		</Item>
	);
}

export function ClassForm({
	course,
	create,
	save,
	panel,
}: {
	course: Course;
	create: boolean;
	save: (course: Course) => void;
	panel: (p: Panel) => void;
}) {
	const [data, set] = useState(() =>
		create ? newCourse("", "", course.grade, course.state) : course,
	);
	return (
		<PanelForm
			onSubmit={(e) => {
				e.preventDefault();
				const id = data.id || "cls-" + crypto.randomUUID();
				save({
					...data,
					id,
					draft: create
						? {
								...data.draft,
								id: id + "-first",
								grade: data.grade,
								state: data.state,
							}
						: data.draft,
					name: data.name.trim() || gradeName(data.grade),
				});
			}}
		>
			<PanelHeader title={create ? "New class" : "Class settings"}>
				{create
					? "Each class keeps its own chats, lessons, syllabus and memory."
					: "Chalk uses these details in every chat for this class."}
			</PanelHeader>
			<PanelBody>
				<Field>
					<FieldLabel htmlFor="name">Class name</FieldLabel>
					<Input
						id="name"
						value={data.name}
						maxLength={60}
						placeholder={gradeName(data.grade) + " Science"}
						onChange={(e) => set({ ...data, name: e.target.value })}
					/>
				</Field>
				<div className="grid grid-cols-2 gap-3">
					<Field>
						<FieldLabel htmlFor="class-grade">Grade</FieldLabel>
						<GradePicker
							grade={data.grade}
							change={(grade) =>
								set({
									...data,
									grade,
									name:
										data.name === gradeName(data.grade)
											? gradeName(grade)
											: data.name,
								})
							}
						/>
					</Field>
					<Field>
						<FieldLabel htmlFor="class-state">State</FieldLabel>
						<StatePicker
							state={data.state}
							change={(state) => set({ ...data, state })}
						/>
					</Field>
				</div>
				{(data.state !== course.state || data.grade !== course.grade) &&
					!create && (
						<p className="text-muted-foreground -mt-2 text-sm">
							Changing state or grade clears the standards selected in this
							class. Saved lessons stay in the library.
						</p>
					)}
				<Field>
					<FieldLabel htmlFor="duration">Class length</FieldLabel>
					<InputGroup className="max-w-36">
						<InputGroupInput
							id="duration"
							type="number"
							inputMode="numeric"
							required
							min={10}
							max={180}
							value={data.duration || ""}
							onChange={(e) =>
								set({ ...data, duration: Number(e.target.value) })
							}
						/>
						<InputGroupAddon align="inline-end">
							<InputGroupText>minutes</InputGroupText>
						</InputGroupAddon>
					</InputGroup>
				</Field>
				<Field>
					<FieldLabel htmlFor="instructions">About this class</FieldLabel>
					<Textarea
						id="instructions"
						maxLength={5000}
						rows={4}
						className="min-h-28"
						placeholder="What does this group already know? Include routines, resources and learning needs."
						value={data.instructions}
						onChange={(e) => set({ ...data, instructions: e.target.value })}
					/>
				</Field>
				{!create && (
					<LinkRow
						icon={FileText}
						title={course.syllabus ? "Manage syllabus" : "Add a syllabus"}
						detail={
							course.syllabus?.name ?? "Keep lessons in step with your course"
						}
						onClick={(event) => {
							if (!event.currentTarget.form?.reportValidity()) return;
							save({
								...data,
								name: data.name.trim() || gradeName(data.grade),
							});
							panel("syllabus");
						}}
					/>
				)}
			</PanelBody>
			<PanelFooter>
				<Button type="submit">
					{create ? "Create class" : "Save changes"}
				</Button>
			</PanelFooter>
		</PanelForm>
	);
}

const themes = [
	{ value: "light", label: "Light", icon: Sun },
	{ value: "dark", label: "Dark", icon: Moon },
	{ value: "system", label: "System", icon: Monitor },
];

export function Preferences({
	profile,
	save,
	panel,
	account,
	mode,
}: {
	profile: Profile;
	save: (p: Profile) => void;
	panel: (panel: Panel) => void;
	account: boolean;
	mode: Mode;
}) {
	const [data, set] = useState(profile);
	const { theme, setTheme } = useTheme();
	return (
		<PanelForm
			onSubmit={(e) => {
				e.preventDefault();
				save(data);
			}}
		>
			<PanelHeader title="Settings">
				{account
					? "Your workspace syncs with your account."
					: mode === "guest"
						? "Your setup is saved only in this tab. Sign in to keep it and start planning."
						: "Workspace changes are saved only in this browser."}
			</PanelHeader>
			<PanelBody>
				<Field>
					<FieldLabel htmlFor="display-name">Display name</FieldLabel>
					<Input
						id="display-name"
						required
						maxLength={60}
						value={data.name}
						onChange={(e) => set({ ...data, name: e.target.value })}
					/>
				</Field>
				<Field>
					<FieldLabel htmlFor="preferences">Teaching preferences</FieldLabel>
					<Textarea
						id="preferences"
						rows={4}
						className="min-h-28"
						maxLength={3000}
						value={data.notes}
						onChange={(e) => set({ ...data, notes: e.target.value })}
						placeholder="I like to begin with a hands-on question…"
					/>
					<FieldDescription>Applied to all of your classes.</FieldDescription>
				</Field>
				<LinkRow
					icon={Brain}
					title="Memory"
					detail="Routines and preferences Chalk remembers"
					disabled={!data.name.trim()}
					onClick={() => {
						save(data);
						panel("memory");
					}}
				/>
				<Field>
					<FieldTitle id="appearance">Appearance</FieldTitle>
					<ToggleGroup
						aria-labelledby="appearance"
						variant="outline"
						spacing={0}
						className="w-full"
						value={[theme ?? "light"]}
						onValueChange={([next]) => {
							if (next) setTheme(next);
						}}
					>
						{themes.map(({ value, label, icon: Icon }) => (
							<ToggleGroupItem
								key={value}
								value={value}
								className="flex-1 text-muted-foreground aria-pressed:bg-brand-soft aria-pressed:text-brand-strong"
							>
								<Icon />
								{label}
							</ToggleGroupItem>
						))}
					</ToggleGroup>
				</Field>
				{mode === "preview" && (
					<p className="text-muted-foreground text-xs">
						This local preview uses editable examples and templates. Connect
						Vercel to plan with the AI models.
					</p>
				)}
			</PanelBody>
			<PanelFooter className="justify-between sm:justify-between">
				{account ? (
					<Button
						variant="ghost"
						className="-ml-2.5"
						onClick={() =>
							void authClient.signOut({
								fetchOptions: { onSuccess: () => location.reload() },
							})
						}
					>
						Sign out
					</Button>
				) : (
					<Button
						nativeButton={false}
						variant="ghost"
						className="-ml-2.5"
						render={<Link href="/login" />}
					>
						Sign in
					</Button>
				)}
				<Button type="submit" disabled={!data.name.trim()}>
					Save changes
				</Button>
			</PanelFooter>
		</PanelForm>
	);
}

export function Memory({
	course,
	online,
	local,
	update,
}: {
	course: Course;
	online: boolean;
	local: Record<string, Note[]>;
	update: (scope: string, notes: Note[]) => void;
}) {
	const [scope, setScope] = useState(course.id);
	return (
		<>
			<PanelHeader title="Memory">
				Routines and preferences Chalk keeps in mind. Leave out names and
				details about individual students.
			</PanelHeader>
			<div className="shrink-0 px-5 pb-4 sm:px-6">
				<Picker
					id="scope"
					label="Remember for"
					value={scope}
					change={setScope}
					options={[
						{
							value: course.id,
							label: course.name + " only · " + states[course.state],
						},
						{ value: "profile", label: "All my classes" },
					]}
				/>
			</div>
			<Notes
				key={scope}
				scope={scope}
				online={online}
				local={local[scope] ?? []}
				update={update}
			/>
		</>
	);
}

function Notes({
	scope,
	online,
	local,
	update,
}: {
	scope: string;
	online: boolean;
	local: Note[];
	update: (scope: string, notes: Note[]) => void;
}) {
	const [rows, setRows] = useState(local);
	const [loading, setLoading] = useState(online);
	const [saving, setSaving] = useState(false);
	const busy = loading || saving;
	const [error, setError] = useState("");
	const [editing, setEditing] = useState(false);
	const [name, setName] = useState("");
	const [note, setNote] = useState("");
	const url = "/api/planner/memory?scope=" + encodeURIComponent(scope);
	useEffect(() => {
		if (!online) return;
		const ctrl = new AbortController();
		fetch(url, { signal: ctrl.signal })
			.then(async (res) => {
				if (!res.ok) throw Error();
				setRows(await res.json());
			})
			.catch(() => {
				if (!ctrl.signal.aborted) setError("Couldn’t load memories.");
			})
			.finally(() => {
				if (!ctrl.signal.aborted) setLoading(false);
			});
		return () => ctrl.abort();
	}, [url, online]);
	function reset() {
		setEditing(false);
		setName("");
		setNote("");
	}
	async function change(item: Note, remove = false) {
		setError("");
		setSaving(true);
		try {
			let next = rows.filter((n) => n.name !== item.name);
			if (online) {
				const res = await fetch(url, {
					method: remove ? "DELETE" : "PUT",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify(item),
				});
				if (!res.ok) throw Error();
				next = await res.json();
			} else {
				if (!remove) next.unshift(item);
				update(scope, next);
			}
			setRows(next);
			reset();
		} catch {
			setError("Couldn’t save memories. Please try again.");
		} finally {
			setSaving(false);
		}
	}
	return (
		<PanelForm
			onSubmit={(e) => {
				e.preventDefault();
				void change({ name: name.trim(), note: note.trim() });
			}}
		>
			<PanelBody>
				{error && <FieldError>{error}</FieldError>}
				{loading ? (
					<div role="status" className="space-y-2.5 rounded-lg border p-4">
						<span className="sr-only">Loading memories…</span>
						<Skeleton className="h-3.5 w-32" />
						<Skeleton className="h-3.5 w-4/5" />
					</div>
				) : rows.length ? (
					<ul className="shrink-0 divide-y overflow-hidden rounded-lg border">
						{rows.map((item) => (
							<Item
								key={item.name}
								size="sm"
								className="flex-nowrap items-start rounded-none border-0"
								render={<li />}
							>
								<ItemContent className="min-w-0 gap-0.5">
									<ItemTitle>{item.name}</ItemTitle>
									<ItemDescription className="line-clamp-none">
										{item.note}
									</ItemDescription>
								</ItemContent>
								<ItemActions className="text-muted-foreground -mr-1 gap-0">
									<Hint label="Edit">
										<Button
											variant="ghost"
											size="icon-sm"
											aria-label={"Edit " + item.name}
											onClick={() => {
												setName(item.name);
												setNote(item.note);
												setEditing(true);
											}}
										>
											<Pencil />
										</Button>
									</Hint>
									<Hint label="Delete">
										<Button
											variant="ghost"
											size="icon-sm"
											disabled={busy}
											aria-label={"Delete " + item.name}
											onClick={() => void change(item, true)}
										>
											<Trash2 />
										</Button>
									</Hint>
								</ItemActions>
							</Item>
						))}
					</ul>
				) : (
					!error && (
						<p className="text-muted-foreground rounded-lg border border-dashed px-4 py-5 text-center text-sm">
							Nothing remembered here yet.
						</p>
					)
				)}
				<Field>
					<FieldLabel htmlFor="memory-name">
						{editing ? "Editing" : "Add a memory"}
					</FieldLabel>
					<Input
						id="memory-name"
						value={name}
						readOnly={editing}
						className="read-only:bg-muted read-only:text-muted-foreground"
						required
						maxLength={70}
						onChange={(e) => setName(e.target.value)}
						placeholder="Opening routine"
					/>
					<Textarea
						id="memory-note"
						aria-label="What to remember"
						value={note}
						rows={3}
						required
						maxLength={500}
						onChange={(e) => setNote(e.target.value)}
						placeholder="Leave five minutes for a warm-up."
					/>
				</Field>
			</PanelBody>
			<PanelFooter>
				{editing && (
					<Button variant="ghost" onClick={reset}>
						Cancel
					</Button>
				)}
				<Button type="submit" disabled={busy || !name.trim() || !note.trim()}>
					{editing ? "Save memory" : "Add memory"}
				</Button>
			</PanelFooter>
		</PanelForm>
	);
}
