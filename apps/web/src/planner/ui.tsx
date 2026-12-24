import { Button } from "@lesson-planner/ui/components/button";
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
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@lesson-planner/ui/components/dialog";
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
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@lesson-planner/ui/components/tooltip";
import { cn } from "@lesson-planner/ui/lib/utils";
import { MapPin, Search } from "lucide-react";
import type { ComponentProps, ReactElement, ReactNode } from "react";
import { gradeName, grades, states } from "./data";

/* Dialog layout: a fixed header, one scrolling body and a fixed footer. */
export function PanelHeader({
	title,
	children,
}: {
	title: string;
	children?: ReactNode;
}) {
	return (
		<DialogHeader className="shrink-0 gap-1.5 px-5 pt-5 pb-4 sm:px-6 sm:pt-6">
			<DialogTitle className="pr-10 text-xl leading-snug tracking-tight">
				{title}
			</DialogTitle>
			{children && (
				<DialogDescription className="leading-normal text-pretty">
					{children}
				</DialogDescription>
			)}
		</DialogHeader>
	);
}

export function PanelForm({ className, ...props }: ComponentProps<"form">) {
	return (
		<form
			className={cn("flex min-h-0 flex-1 flex-col", className)}
			{...props}
		/>
	);
}

export function PanelBody({ className, ...props }: ComponentProps<"div">) {
	return (
		<div
			className={cn(
				"flex min-h-0 flex-1 scrollbar-thin flex-col gap-5 overflow-y-auto overscroll-contain px-5 pt-1 pb-6 sm:px-6",
				className,
			)}
			{...props}
		/>
	);
}

export function PanelFooter({
	className,
	...props
}: ComponentProps<typeof DialogFooter>) {
	return (
		<DialogFooter
			className={cn(
				"bg-muted/40 shrink-0 flex-row items-center justify-end border-t px-5 py-3.5 sm:px-6",
				className,
			)}
			{...props}
		/>
	);
}

export function Hint({
	label,
	children,
	side,
}: {
	label: string;
	children: ReactElement;
	side?: ComponentProps<typeof TooltipContent>["side"];
}) {
	return (
		<Tooltip>
			<TooltipTrigger render={children} />
			<TooltipContent side={side}>{label}</TooltipContent>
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
	className,
}: {
	id?: string;
	label: string;
	value: string;
	options: Choice[];
	change: (value: string) => void;
	className?: string;
}) {
	return (
		<Select
			items={options}
			value={value}
			onValueChange={(next) => {
				if (next !== null) change(next);
			}}
		>
			<SelectTrigger
				id={id}
				aria-label={label}
				className={cn("w-full min-w-0", className)}
			>
				<SelectValue className="truncate" />
			</SelectTrigger>
			<SelectContent alignItemWithTrigger={false}>
				<SelectGroup>
					{options.map((option) => (
						<SelectItem key={option.value} value={option.value}>
							{option.label}
						</SelectItem>
					))}
				</SelectGroup>
			</SelectContent>
		</Select>
	);
}

const levels = grades.map((value) => ({ value, label: gradeName(value) }));
export function GradePicker({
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
export function StatePicker({
	id = "class-state",
	state,
	change,
	compact = false,
}: {
	id?: string;
	state: string;
	change: (state: string) => void;
	/** The quiet version in the top bar. */
	compact?: boolean;
}) {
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
						variant={compact ? "ghost" : "outline"}
						className={
							compact
								? "text-muted-foreground min-w-0 font-normal"
								: "border-input w-full min-w-0 justify-between bg-transparent font-normal"
						}
					/>
				}
			>
				{compact && <MapPin className="@max-md/main:hidden" />}
				<span className={cn("truncate", compact && "@max-md/main:hidden")}>
					<ComboboxValue />
				</span>
				{compact && (
					<span className="@md/main:hidden">{state.toUpperCase()}</span>
				)}
			</ComboboxTrigger>
			<ComboboxContent className="w-60 min-w-0" align="start">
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
					{(place: Choice) => (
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
	className,
}: {
	placeholder: string;
	value: string;
	change: (value: string) => void;
	className?: string;
}) {
	return (
		<InputGroup className={className}>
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
