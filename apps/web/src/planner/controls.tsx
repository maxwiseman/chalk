import { Button } from "@lesson-planner/ui/components/button";
import { Checkbox } from "@lesson-planner/ui/components/checkbox";
import {
	Combobox,
	ComboboxContent,
	ComboboxEmpty,
	ComboboxInput,
	ComboboxItem,
	ComboboxList,
	ComboboxTrigger,
	ComboboxValue,
} from "@lesson-planner/ui/components/combobox";
import {
	DialogContent,
	DialogFooter,
	DialogHeader,
	Dialog as DialogRoot,
	DialogTitle,
} from "@lesson-planner/ui/components/dialog";
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
} from "@lesson-planner/ui/components/empty";
import {
	Field,
	FieldError,
	FieldGroup,
	FieldLabel,
} from "@lesson-planner/ui/components/field";
import { Input } from "@lesson-planner/ui/components/input";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupInput,
} from "@lesson-planner/ui/components/input-group";
import {
	Select,
	SelectContent,
	SelectGroup,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@lesson-planner/ui/components/select";
import { Spinner } from "@lesson-planner/ui/components/spinner";
import { Textarea } from "@lesson-planner/ui/components/textarea";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@lesson-planner/ui/components/tooltip";
import {
	Check,
	ExternalLink,
	FileText,
	MapPin,
	Search,
	Trash2,
	Upload,
} from "lucide-react";
import {
	type ReactElement,
	type ReactNode,
	useDeferredValue,
	useEffect,
	useRef,
	useState,
} from "react";
import {
	type Course,
	gradeName,
	grades,
	loadStandards,
	type Standard,
	type Syllabus,
	states,
} from "./data";
import { extractText } from "./files";

export function Dialog({
	title,
	close,
	children,
	wide = false,
}: {
	title: string;
	close: () => void;
	children: ReactNode;
	wide?: boolean;
}) {
	return (
		<DialogRoot
			open
			onOpenChange={(open) => {
				if (!open) close();
			}}
		>
			<DialogContent className={wide ? "chalk-modal wide" : "chalk-modal"}>
				<DialogHeader>
					<DialogTitle>{title}</DialogTitle>
				</DialogHeader>
				{children}
			</DialogContent>
		</DialogRoot>
	);
}

export function Hint({
	label,
	children,
}: {
	label: string;
	children: ReactElement;
}) {
	return (
		<Tooltip>
			<TooltipTrigger render={children} />
			<TooltipContent className="rounded-lg">{label}</TooltipContent>
		</Tooltip>
	);
}

type Choice = { value: string; label: string };
export function Picker({
	id,
	label,
	value,
	options,
	change,
}: {
	id?: string;
	label: string;
	value: string;
	options: Choice[];
	change: (value: string) => void;
}) {
	return (
		<Select
			items={options}
			value={value}
			onValueChange={(next) => {
				if (next !== null) change(next);
			}}
		>
			<SelectTrigger id={id} aria-label={label} className="w-full">
				<SelectValue className="truncate" />
			</SelectTrigger>
			<SelectContent className="chalk-popup" alignItemWithTrigger={false}>
				<SelectGroup>
					{options.map(({ label, value }) => (
						<SelectItem key={value} value={value}>
							{label}
						</SelectItem>
					))}
				</SelectGroup>
			</SelectContent>
		</Select>
	);
}

const levels = grades.map((value) => ({ value, label: gradeName(value) }));
export function Grades({
	grade,
	change,
}: {
	grade: string;
	change: (grade: string) => void;
}) {
	return (
		<Picker
			id="class-grade"
			label="Grade level"
			value={grade}
			options={levels}
			change={change}
		/>
	);
}

const places = Object.entries(states).map(([value, label]) => ({
	value,
	label,
}));
export function States({
	id = "class-state",
	state,
	change,
}: {
	id?: string;
	state: string;
	change: (state: string) => void;
}) {
	const header = id === "location";
	return (
		<Combobox
			items={places}
			value={places.find((place) => place.value === state)}
			onValueChange={(place) => {
				if (place) change(place.value);
			}}
			autoHighlight
		>
			<ComboboxTrigger
				id={id}
				aria-label={"State, " + states[state]}
				render={
					<Button
						variant={header ? "ghost" : "outline"}
						className={header ? "location" : "state-select"}
					/>
				}
			>
				{header && <MapPin />}
				<span className="truncate">
					<ComboboxValue />
				</span>
				{header && <span className="short-state">{state.toUpperCase()}</span>}
			</ComboboxTrigger>
			<ComboboxContent className="chalk-popup places">
				<ComboboxInput
					showTrigger={false}
					placeholder="Find a state"
					aria-label="Find a state"
				>
					<InputGroupAddon>
						<Search />
					</InputGroupAddon>
				</ComboboxInput>
				<ComboboxEmpty>No states found.</ComboboxEmpty>
				<ComboboxList>
					{(place) => (
						<ComboboxItem key={place.value} value={place}>
							{place.label}
						</ComboboxItem>
					)}
				</ComboboxList>
			</ComboboxContent>
		</Combobox>
	);
}

export function SearchField({
	placeholder,
	value,
	change,
}: {
	placeholder: string;
	value: string;
	change: (s: string) => void;
}) {
	return (
		<InputGroup>
			<InputGroupInput
				type="search"
				aria-label={placeholder}
				placeholder={placeholder}
				value={value}
				onChange={(e) => change(e.target.value)}
			/>
			<InputGroupAddon>
				<Search />
			</InputGroupAddon>
		</InputGroup>
	);
}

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
	const [limit, setLimit] = useState(50);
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
	return (
		<>
			<div className="form-section">
				<div className="filter-row">
					<Grades
						grade={level}
						change={(v) => {
							setLevel(v);
							setOnly(false);
						}}
					/>
					<Picker
						label="Subject"
						value={subject}
						options={subjects}
						change={(v) => {
							setSubject(v);
							setOnly(false);
						}}
					/>
				</div>
				<SearchField
					placeholder="Search by keyword or code"
					value={query}
					change={(v) => {
						setQuery(v);
						setOnly(false);
					}}
				/>
				<div className="spread meta">
					<span>
						{matches?.length.toLocaleString() ?? "…"}{" "}
						{matches?.length === 1 ? "entry" : "entries"}
					</span>
					<Button
						size="sm"
						variant="ghost"
						aria-pressed={only}
						onClick={() => setOnly(!only)}
					>
						{only ? "Show all" : "Selected (" + selected.length + "/12)"}
					</Button>
				</div>
			</div>
			<div className="results" key={query + subject + level + only}>
				{failed && <p>Couldn’t load standards. Reopen to try again.</p>}
				{!failed && !matches && (
					<p className="flex items-center gap-2" role="status">
						<Spinner /> Loading standards…
					</p>
				)}
				{matches?.length === 0 && (
					<Empty>
						<EmptyHeader>
							<EmptyDescription>
								{only
									? "No standards selected yet."
									: "No matches. Try another term or grade."}
							</EmptyDescription>
						</EmptyHeader>
					</Empty>
				)}
				{matches?.slice(0, limit).map((item) => {
					const checked = selected.some((s) => s.id === item.id);
					return (
						<div
							key={item.id}
							className={checked ? "standard selected" : "standard"}
						>
							<FieldLabel className="choice">
								<Checkbox
									checked={checked}
									disabled={!checked && selected.length >= 12}
									onCheckedChange={() =>
										setSelected(
											checked
												? selected.filter((s) => s.id !== item.id)
												: [...selected, item],
										)
									}
								/>
								<span>
									<strong>
										{item.code === "Uncoded" ? "No code" : item.code}
									</strong>
									<small>{item.subject}</small>
									<span>{item.text}</span>
								</span>
							</FieldLabel>
							<a
								href={item.source}
								target="_blank"
								rel="noreferrer"
								aria-label={"Source for " + item.code}
								title="View source"
							>
								<ExternalLink />
							</a>
						</div>
					);
				})}
				{matches && matches.length > limit && (
					<Button
						type="button"
						variant="outline"
						onClick={() => setLimit(limit + 50)}
					>
						Show more
					</Button>
				)}
			</div>
			<DialogFooter className="actions spread">
				<a
					className="meta"
					href="/standards/credits.txt"
					target="_blank"
					rel="noreferrer"
				>
					Sources & licenses
				</a>
				<Button type="button" onClick={() => save(selected)}>
					<Check />{" "}
					{selected.length
						? "Use " +
							selected.length +
							(selected.length === 1 ? " standard" : " standards")
						: "Done"}
				</Button>
			</DialogFooter>
		</>
	);
}

export function SyllabusForm({
	course,
	save,
}: {
	course: Course;
	save: (file?: Syllabus) => void;
}) {
	const [name, setName] = useState(course.syllabus?.name ?? "");
	const [text, setText] = useState(course.syllabus?.text ?? "");
	const [position, setPosition] = useState(course.syllabus?.position ?? "");
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);
	const ref = useRef<HTMLInputElement>(null);
	async function upload(file: File) {
		setBusy(true);
		setError("");
		try {
			setText(await extractText(file));
			setName(file.name);
		} catch (e) {
			setError(
				e instanceof Error
					? e.message
					: "Couldn’t read this file. Paste the text below.",
			);
		} finally {
			setBusy(false);
		}
	}
	return (
		<form
			onSubmit={(e) => {
				e.preventDefault();
				save({
					name: name.trim() || course.name + " syllabus",
					text: text.trim(),
					position: position.trim(),
					id: course.syllabus?.id ?? crypto.randomUUID(),
				});
			}}
		>
			<FieldGroup className="form-section scroll">
				<p className="meta">
					The syllabus is included in every {course.name} chat. Review the
					extracted text and remove student information before saving.
				</p>
				<input
					type="file"
					ref={ref}
					hidden
					accept=".pdf,.docx,.txt,.md,.csv"
					onChange={(e) => {
						const file = e.target.files?.[0];
						if (file) void upload(file);
						e.target.value = "";
					}}
				/>
				<Button
					type="button"
					disabled={busy}
					className="upload"
					variant="outline"
					onDragOver={(e) => e.preventDefault()}
					onDrop={(e) => {
						e.preventDefault();
						if (e.dataTransfer.files[0] && !busy)
							void upload(e.dataTransfer.files[0]);
					}}
					onClick={() => ref.current?.click()}
				>
					{busy ? <Spinner /> : name ? <FileText /> : <Upload />}
					<strong>
						{busy ? "Reading file…" : name || "Upload a syllabus"}
					</strong>
					<span>
						{name
							? "Choose another file"
							: "PDF, DOCX, TXT, MD or CSV · up to 10 MB"}
					</span>
				</Button>
				{error && <FieldError>{error}</FieldError>}
				<Field>
					<FieldLabel htmlFor="syllabus-text">Syllabus text</FieldLabel>
					<Textarea
						id="syllabus-text"
						required
						value={text}
						rows={6}
						maxLength={60000}
						placeholder="Or paste your course outline here…"
						onChange={(e) => setText(e.target.value)}
					/>
				</Field>
				<Field>
					<FieldLabel htmlFor="position">
						Where are you in the course?
					</FieldLabel>
					<Input
						id="position"
						value={position}
						maxLength={500}
						placeholder="Week 4 · We just finished equivalent fractions"
						onChange={(e) => setPosition(e.target.value)}
					/>
				</Field>
			</FieldGroup>
			<DialogFooter className="actions">
				{course.syllabus && (
					<Button type="button" variant="destructive" onClick={() => save()}>
						<Trash2 />
						Remove
					</Button>
				)}
				<Button type="submit" disabled={!text.trim() || busy}>
					Save syllabus
				</Button>
			</DialogFooter>
		</form>
	);
}
