import { Button } from "@lesson-planner/ui/components/button";
import { DialogFooter } from "@lesson-planner/ui/components/dialog";
import {
	Field,
	FieldGroup,
	FieldLabel,
} from "@lesson-planner/ui/components/field";
import { Input } from "@lesson-planner/ui/components/input";
import { Textarea } from "@lesson-planner/ui/components/textarea";
import {
	ArrowRight,
	BookOpen,
	Check,
	FileText,
	Pencil,
	Plus,
	Trash2,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { Grades, Picker, States } from "./controls";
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
		<form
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
			<FieldGroup className="form-section scroll">
				<Field>
					<FieldLabel htmlFor="name">Class name</FieldLabel>
					<Input
						id="name"
						value={data.name}
						maxLength={60}
						placeholder="e.g. 5th Grade Science"
						onChange={(e) => set({ ...data, name: e.target.value })}
					/>
				</Field>
				<div className="filter-row">
					<Field>
						<FieldLabel htmlFor="class-grade">Grade</FieldLabel>
						<Grades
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
						<States
							state={data.state}
							change={(state) => set({ ...data, state })}
						/>
					</Field>
				</div>
				<Field>
					<FieldLabel htmlFor="duration">Class length in minutes</FieldLabel>
					<Input
						id="duration"
						type="number"
						required
						min={10}
						max={180}
						value={data.duration || ""}
						onChange={(e) => set({ ...data, duration: Number(e.target.value) })}
					/>
				</Field>
				<Field>
					<FieldLabel htmlFor="instructions">Class instructions</FieldLabel>
					<Textarea
						id="instructions"
						maxLength={5000}
						rows={4}
						placeholder="What does this group already know? Include routines, resources, and learning needs."
						value={data.instructions}
						onChange={(e) => set({ ...data, instructions: e.target.value })}
					/>
				</Field>
				{(data.state !== course.state || data.grade !== course.grade) &&
					!create && (
						<p className="meta">
							Changing state or grade clears the selected standards for this
							class. Saved lessons stay in the library.
						</p>
					)}
				{create ? (
					<p className="meta">
						Each class has its own chats, lessons, syllabus, and memories. Add a
						syllabus after creating the class.
					</p>
				) : (
					<Button
						type="button"
						variant="outline"
						onClick={(event) => {
							if (!event.currentTarget.form?.reportValidity()) return;
							save({
								...data,
								name: data.name.trim() || gradeName(data.grade),
							});
							panel("syllabus");
						}}
					>
						<FileText />
						{course.syllabus ? "Manage syllabus" : "Add syllabus"}
						<ArrowRight />
					</Button>
				)}
			</FieldGroup>
			<DialogFooter className="actions">
				<Button type="submit">
					{create ? "Create class" : "Save changes"}
				</Button>
			</DialogFooter>
		</form>
	);
}

export function Settings({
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
	return (
		<form
			onSubmit={(e) => {
				e.preventDefault();
				save(data);
			}}
		>
			<FieldGroup className="form-section scroll">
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
					<FieldLabel htmlFor="preferences">
						Preferences for all classes
					</FieldLabel>
					<Textarea
						id="preferences"
						rows={4}
						maxLength={3000}
						value={data.notes}
						onChange={(e) => set({ ...data, notes: e.target.value })}
						placeholder="I like to begin with a hands-on question…"
					/>
				</Field>
				<Button
					type="button"
					variant="outline"
					disabled={!data.name.trim()}
					onClick={() => {
						save(data);
						panel("memory");
					}}
				>
					<BookOpen />
					Manage memory
					<ArrowRight />
				</Button>
				<p className="meta">
					{mode === "preview"
						? "Local preview uses editable examples and templates. Connect Vercel to use the AI models. "
						: mode === "guest"
							? "Sign in to use the planning agent. "
							: "Live planning uses Eve, Vercel AI Gateway and Sandbox. "}
					{account
						? "Your workspace syncs with your account."
						: mode === "guest"
							? "Your setup is saved only in this tab."
							: "Workspace changes are saved only in this browser."}
				</p>
			</FieldGroup>
			<DialogFooter className="actions spread">
				{account ? (
					<Button
						type="button"
						variant="ghost"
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
						render={<Link href="/login" />}
					>
						Sign in
					</Button>
				)}
				<Button type="submit" disabled={!data.name.trim()}>
					Save changes
				</Button>
			</DialogFooter>
		</form>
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
			<div className="form-section">
				<Field>
					<FieldLabel htmlFor="scope">Remember for</FieldLabel>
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
				</Field>
				<p className="meta">
					Keep shared routines and preferences here. Leave out names and
					individual student details. Removing a memory leaves existing chats
					intact.
				</p>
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
	const [busy, setBusy] = useState(online);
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
			.finally(() => setBusy(false));
		return () => ctrl.abort();
	}, [url, online]);
	async function change(item: Note, remove = false) {
		setError("");
		setBusy(true);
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
			setEditing(false);
			setName("");
			setNote("");
		} catch {
			setError("Couldn’t save memories. Please try again.");
		} finally {
			setBusy(false);
		}
	}
	return (
		<form
			onSubmit={(e) => {
				e.preventDefault();
				void change({ name: name.trim(), note: note.trim() });
			}}
		>
			<FieldGroup className="form-section scroll">
				{error && (
					<p role="alert" className="error">
						{error}
					</p>
				)}
				{!rows.length && !busy && !error && (
					<p className="meta">No memories yet.</p>
				)}
				{rows.map((item) => (
					<div className="memory" key={item.name}>
						<div>
							<b>{item.name}</b>
							<p>{item.note}</p>
						</div>
						<Button
							type="button"
							variant="ghost"
							size="icon"
							aria-label={"Edit " + item.name}
							onClick={() => {
								setName(item.name);
								setNote(item.note);
								setEditing(true);
							}}
						>
							<Pencil />
						</Button>
						<Button
							type="button"
							variant="ghost"
							size="icon"
							disabled={busy}
							aria-label={"Delete " + item.name}
							onClick={() => void change(item, true)}
						>
							<Trash2 />
						</Button>
					</div>
				))}
				<Field>
					<FieldLabel htmlFor="memory-name">Title</FieldLabel>
					<Input
						id="memory-name"
						value={name}
						readOnly={editing}
						required
						maxLength={70}
						onChange={(e) => setName(e.target.value)}
						placeholder="Opening routine"
					/>
				</Field>
				<Field>
					<FieldLabel htmlFor="memory-note">Memory</FieldLabel>
					<Textarea
						id="memory-note"
						value={note}
						rows={3}
						required
						maxLength={500}
						onChange={(e) => setNote(e.target.value)}
						placeholder="Leave five minutes for a warm-up."
					/>
				</Field>
			</FieldGroup>
			<DialogFooter className="actions">
				{editing && (
					<Button
						type="button"
						variant="outline"
						onClick={() => {
							setName("");
							setNote("");
							setEditing(false);
						}}
					>
						Cancel
					</Button>
				)}
				<Button type="submit" disabled={busy || !name.trim() || !note.trim()}>
					{editing ? <Check /> : <Plus />}
					{editing ? "Save memory" : "Add memory"}
				</Button>
			</DialogFooter>
		</form>
	);
}
