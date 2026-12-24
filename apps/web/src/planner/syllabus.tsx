import { Button } from "@lesson-planner/ui/components/button";
import {
	Field,
	FieldError,
	FieldLabel,
} from "@lesson-planner/ui/components/field";
import { Input } from "@lesson-planner/ui/components/input";
import { Spinner } from "@lesson-planner/ui/components/spinner";
import { Textarea } from "@lesson-planner/ui/components/textarea";
import { cn } from "@lesson-planner/ui/lib/utils";
import { FileText, Upload } from "lucide-react";
import { useRef, useState } from "react";
import type { Course, Syllabus } from "./data";
import { extractText } from "./files";
import { PanelBody, PanelFooter, PanelForm, PanelHeader } from "./ui";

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
	const [over, setOver] = useState(false);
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
		<PanelForm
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
			<PanelHeader title="Class syllabus">
				Included in every {course.name} chat. Check the text and remove student
				information before you save.
			</PanelHeader>
			<PanelBody>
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
				<div className="flex flex-col gap-2">
					<button
						type="button"
						disabled={busy}
						className={cn(
							"border-input bg-background hover:bg-muted/60 focus-visible:border-ring focus-visible:ring-ring/50 flex w-full items-center gap-3.5 rounded-lg border border-dashed p-4 text-left transition-colors outline-none focus-visible:ring-3",
							over && "border-primary bg-brand-soft/50",
						)}
						onDragOver={(e) => {
							e.preventDefault();
							setOver(true);
						}}
						onDragLeave={() => setOver(false)}
						onDrop={(e) => {
							e.preventDefault();
							setOver(false);
							if (e.dataTransfer.files[0] && !busy)
								void upload(e.dataTransfer.files[0]);
						}}
						onClick={() => ref.current?.click()}
					>
						<span className="bg-brand-soft text-brand-strong grid size-10 shrink-0 place-items-center rounded-md [&_svg]:size-5">
							{busy ? <Spinner /> : name ? <FileText /> : <Upload />}
						</span>
						<span className="min-w-0">
							<span className="block truncate font-medium">
								{busy ? "Reading file…" : name || "Upload a syllabus"}
							</span>
							<span className="text-muted-foreground block text-xs">
								{name
									? "Choose or drop another file to replace it"
									: "Choose or drop a PDF, DOCX, TXT, MD or CSV, up to 10 MB"}
							</span>
						</span>
					</button>
					{error && <FieldError>{error}</FieldError>}
				</div>
				<Field>
					<FieldLabel htmlFor="syllabus-text">Syllabus text</FieldLabel>
					<Textarea
						id="syllabus-text"
						required
						value={text}
						className="field-sizing-fixed min-h-36 resize-y"
						rows={7}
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
						placeholder="Week 4. We just finished equivalent fractions."
						onChange={(e) => setPosition(e.target.value)}
					/>
				</Field>
			</PanelBody>
			<PanelFooter>
				{course.syllabus && (
					<Button
						variant="ghost"
						className="text-destructive hover:bg-destructive/10 hover:text-destructive mr-auto -ml-2.5"
						onClick={() => save()}
					>
						Remove syllabus
					</Button>
				)}
				<Button type="submit" disabled={!text.trim() || busy}>
					Save syllabus
				</Button>
			</PanelFooter>
		</PanelForm>
	);
}
