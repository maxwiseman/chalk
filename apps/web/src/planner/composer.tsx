import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuLabel,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuSeparator,
	DropdownMenuSub,
	DropdownMenuSubContent,
	DropdownMenuSubTrigger,
	DropdownMenuTrigger,
} from "@lesson-planner/ui/components/dropdown-menu";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
	InputGroupTextarea,
} from "@lesson-planner/ui/components/input-group";
import { cn } from "@lesson-planner/ui/lib/utils";
import {
	ArrowUp,
	ChevronDown,
	FileText,
	ListChecks,
	Paperclip,
	Square,
	X,
} from "lucide-react";
import type { RefObject } from "react";
import {
	type Chat,
	chooseFxModel,
	type Mode,
	type Model,
	models,
	openAIModels,
	type Panel,
	type Standard,
	type Syllabus,
	tokenPassModels,
} from "./data";
import { Hint } from "./ui";

const chip =
	"h-7 max-w-full min-w-0 gap-1.5 rounded-md px-2 font-normal text-xs";

export function Composer({
	ref,
	text,
	setText,
	send,
	stop,
	busy,
	blocked,
	home,
	mode,
	model,
	setModel,
	fxModel,
	setFxModel,
	panel,
	syllabus,
	standards,
	removeStandard,
}: {
	ref: RefObject<HTMLTextAreaElement | null>;
	text: string;
	setText: (text: string) => void;
	send: () => void;
	stop: () => void;
	busy: boolean;
	blocked: boolean;
	home: boolean;
	mode: Mode;
	model: Model;
	fxModel: keyof typeof tokenPassModels | undefined;
	setFxModel: (value: Chat["fxModel"]) => void;
	setModel: (model: Model) => void;
	panel: (panel: Panel) => void;
	syllabus?: Syllabus;
	standards: Standard[];
	removeStandard: (id: string) => void;
}) {
	return (
		<InputGroup className="bg-card has-[[data-slot=input-group-control]:focus-visible]:border-ring/60 has-[[data-slot=input-group-control]:focus-visible]:ring-ring/15 dark:bg-card rounded-3xl shadow-lg shadow-black/4">
			{(syllabus || standards.length > 0) && (
				<InputGroupAddon
					align="block-start"
					className="max-h-24 scrollbar-thin flex-wrap justify-start gap-1.5 overflow-y-auto px-3.5 pt-3.5 pb-0"
				>
					{syllabus && (
						<InputGroupButton
							variant="secondary"
							className={chip}
							onClick={() => panel("syllabus")}
						>
							<FileText className="text-muted-foreground" />
							<span className="truncate">{syllabus.name}</span>
						</InputGroupButton>
					)}
					{standards.map((s) => (
						<InputGroupButton
							variant="secondary"
							className={cn(chip, "group/chip pr-1.5")}
							key={s.id}
							title={"Remove " + s.text}
							onClick={() => removeStandard(s.id)}
						>
							<span className="truncate">
								{s.code === "Uncoded" ? s.text.slice(0, 30) : s.code}
							</span>
							<X className="text-muted-foreground group-hover/chip:text-foreground size-3" />
						</InputGroupButton>
					))}
				</InputGroupAddon>
			)}
			<InputGroupTextarea
				ref={ref}
				aria-label="Message Chalk"
				rows={2}
				className={cn(
					"field-sizing-content max-h-[30dvh] px-5 pt-4 pb-2 text-base leading-relaxed md:text-base",
					home ? "min-h-20" : "min-h-14",
				)}
				placeholder={
					home
						? "Describe a lesson, a topic, or your whole week…"
						: "Ask a follow-up or request changes…"
				}
				maxLength={10000}
				value={text}
				onChange={(e) => setText(e.target.value)}
				onKeyDown={(e) => {
					if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
						e.preventDefault();
						send();
					}
				}}
			/>
			<InputGroupAddon
				align="block-end"
				className="text-foreground gap-1 px-3 pt-1 pb-3"
			>
				<Hint label={syllabus ? "Edit syllabus" : "Attach syllabus"}>
					<InputGroupButton
						size="icon-sm"
						className="text-muted-foreground rounded-full"
						aria-label={syllabus ? "Edit syllabus" : "Attach syllabus"}
						onClick={() => panel("syllabus")}
					>
						<Paperclip className="size-4" />
					</InputGroupButton>
				</Hint>
				<InputGroupButton
					size="sm"
					className="text-muted-foreground rounded-full px-2.5 text-sm"
					onClick={() => panel("standards")}
				>
					<ListChecks className="size-4" />
					Standards
				</InputGroupButton>
				<DropdownMenu>
					<DropdownMenuTrigger
						render={
							<InputGroupButton
								size="sm"
								aria-label={"Model, " + models[model]}
								className="text-muted-foreground ml-auto min-w-0 rounded-full px-2.5 text-sm font-normal"
							/>
						}
					>
						<span className="truncate">{models[model]}</span>
						<ChevronDown />
					</DropdownMenuTrigger>
					<DropdownMenuContent className="w-60" align="end" side="top">
						{(
							[
								[
									mode === "preview" ? "OpenAI · Live planning" : "OpenAI",
									openAIModels,
								],
								["Token Pass · Experimental", tokenPassModels],
							] as const
						).map(([group, options]) => (
							<DropdownMenuGroup key={group}>
								<DropdownMenuLabel>{group}</DropdownMenuLabel>
								<DropdownMenuRadioGroup
									value={model}
									onValueChange={(key) => setModel(key as Model)}
								>
									{Object.entries(options).map(([key, name]) => (
										<DropdownMenuRadioItem key={key} value={key} closeOnClick>
											{name}
										</DropdownMenuRadioItem>
									))}
								</DropdownMenuRadioGroup>
							</DropdownMenuGroup>
						))}
						<DropdownMenuSeparator />
						<DropdownMenuSub>
							<DropdownMenuSubTrigger>
								<span className="flex flex-col">
									Stage · fx
									<span className="text-muted-foreground text-xs">
										{fxModel
											? models[fxModel]
											: "Auto · " + models[chooseFxModel(model, undefined)]}
									</span>
								</span>
							</DropdownMenuSubTrigger>
							<DropdownMenuSubContent className="w-56">
								<DropdownMenuRadioGroup
									value={fxModel ?? "auto"}
									onValueChange={(key) =>
										setFxModel(
											key === "auto" ? undefined : (key as Chat["fxModel"]),
										)
									}
								>
									<DropdownMenuRadioItem value="auto" closeOnClick>
										Auto
									</DropdownMenuRadioItem>
									{Object.entries(tokenPassModels).map(([key, name]) => (
										<DropdownMenuRadioItem key={key} value={key} closeOnClick>
											{name}
										</DropdownMenuRadioItem>
									))}
								</DropdownMenuRadioGroup>
							</DropdownMenuSubContent>
						</DropdownMenuSub>
					</DropdownMenuContent>
				</DropdownMenu>
				<Hint label={busy ? "Stop generating" : "Send message"}>
					<InputGroupButton
						variant="default"
						size="icon-sm"
						className="disabled:bg-muted disabled:text-muted-foreground ml-1 size-8 rounded-full disabled:opacity-100"
						aria-label={busy ? "Stop generating" : "Send message"}
						disabled={blocked || (!busy && !text.trim())}
						onClick={() => (busy ? stop() : send())}
					>
						{busy ? (
							<Square className="size-3" fill="currentColor" />
						) : (
							<ArrowUp className="size-4.5" />
						)}
					</InputGroupButton>
				</Hint>
			</InputGroupAddon>
		</InputGroup>
	);
}
