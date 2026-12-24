import { Avatar, AvatarFallback } from "@lesson-planner/ui/components/avatar";
import { Kbd } from "@lesson-planner/ui/components/kbd";
import {
	Sidebar,
	SidebarContent,
	SidebarFooter,
	SidebarGroup,
	SidebarGroupContent,
	SidebarGroupLabel,
	SidebarHeader,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarRail,
} from "@lesson-planner/ui/components/sidebar";
import { cn } from "@lesson-planner/ui/lib/utils";
import {
	FileText,
	LibraryBig,
	ListChecks,
	Settings,
	SquarePen,
} from "lucide-react";
import Image from "next/image";
import { useSyncExternalStore } from "react";
import type { Course, Mode, Panel } from "./data";

const subscribe = () => () => {};
function useShortcut() {
	const mac = useSyncExternalStore(
		subscribe,
		() => /mac|iphone|ipad/i.test(navigator.platform),
		() => true,
	);
	return mac ? "⇧⌘O" : "Ctrl+Shift+O";
}

const item = "h-9 gap-2.5 px-2.5";

export function AppSidebar({
	course,
	active,
	library,
	name,
	mode,
	account,
	start,
	open,
	select,
}: {
	course: Course;
	/** The chat on screen, or nothing for a new chat. */
	active?: string;
	library: boolean;
	name: string;
	mode: Mode;
	account: boolean;
	start: () => void;
	open: (panel: Panel) => void;
	select: (chat: string) => void;
}) {
	const shortcut = useShortcut();
	const initials = name
		.trim()
		.split(/\s+/)
		.slice(0, 2)
		.map((n) => n.slice(0, 1))
		.join("")
		.toUpperCase();
	return (
		<Sidebar collapsible="icon">
			<SidebarHeader className="h-14 justify-center px-3 group-data-[collapsible=icon]:items-center group-data-[collapsible=icon]:px-0">
				<div className="font-heading flex items-center gap-2.5 px-1.5 text-[1.375rem] leading-none font-semibold tracking-tight">
					<Image
						unoptimized
						loading="eager"
						src="/book.svg"
						alt=""
						width={26}
						height={22}
						className="shrink-0"
					/>
					<span className="group-data-[collapsible=icon]:hidden">Chalk</span>
				</div>
			</SidebarHeader>
			<SidebarContent>
				<SidebarGroup>
					<SidebarGroupContent role="navigation" aria-label="Class tools">
						<SidebarMenu className="gap-0.5">
							<SidebarMenuItem>
								<SidebarMenuButton
									tooltip="New chat"
									className={cn(
										item,
										"data-active:bg-brand-soft data-active:text-brand-strong data-active:hover:bg-brand-soft data-active:hover:text-brand-strong",
									)}
									isActive={!active && !library}
									onClick={start}
								>
									<SquarePen />
									<span>New chat</span>
									<Kbd
										aria-hidden="true"
										className="ml-auto bg-transparent text-current opacity-60 group-data-[collapsible=icon]:hidden max-md:hidden"
									>
										{shortcut}
									</Kbd>
								</SidebarMenuButton>
							</SidebarMenuItem>
							<SidebarMenuItem>
								<SidebarMenuButton
									tooltip="Lesson library"
									className={item}
									isActive={library}
									onClick={() => open("library")}
								>
									<LibraryBig />
									<span>Lesson library</span>
								</SidebarMenuButton>
							</SidebarMenuItem>
							<SidebarMenuItem>
								<SidebarMenuButton
									tooltip="Standards"
									className={item}
									onClick={() => open("standards")}
								>
									<ListChecks />
									<span>Standards</span>
								</SidebarMenuButton>
							</SidebarMenuItem>
							<SidebarMenuItem>
								<SidebarMenuButton
									tooltip="Syllabus"
									className={item}
									onClick={() => open("syllabus")}
								>
									<FileText />
									<span>Syllabus</span>
								</SidebarMenuButton>
							</SidebarMenuItem>
						</SidebarMenu>
					</SidebarGroupContent>
				</SidebarGroup>
				<SidebarGroup className="group-data-[collapsible=icon]:hidden">
					<SidebarGroupLabel className="px-2.5">Recent chats</SidebarGroupLabel>
					<SidebarGroupContent>
						{!course.chats.length && (
							<p className="text-muted-foreground px-2.5 py-1 text-sm">
								Chats for {course.name} will appear here.
							</p>
						)}
						<SidebarMenu className="gap-0.5">
							{course.chats.map((chat) => (
								<SidebarMenuItem key={chat.id}>
									<SidebarMenuButton
										className="px-2.5 data-active:font-normal"
										isActive={active === chat.id && !library}
										title={chat.title}
										onClick={() => select(chat.id)}
									>
										<span>{chat.title}</span>
									</SidebarMenuButton>
								</SidebarMenuItem>
							))}
						</SidebarMenu>
					</SidebarGroupContent>
				</SidebarGroup>
			</SidebarContent>
			<SidebarFooter className="pb-[max(0.5rem,env(safe-area-inset-bottom))]">
				<SidebarMenu>
					<SidebarMenuItem>
						<SidebarMenuButton
							size="lg"
							tooltip="Settings"
							className="gap-2.5"
							onClick={() => open("settings")}
							aria-label="Teacher settings"
						>
							<Avatar className="size-8 after:hidden">
								<AvatarFallback className="bg-brand-soft text-brand-strong text-xs font-medium">
									{initials}
								</AvatarFallback>
							</Avatar>
							<span className="grid min-w-0 flex-1 leading-tight">
								<span className="truncate font-medium">{name}</span>
								<span className="text-muted-foreground truncate text-xs">
									{account
										? "Synced to your account"
										: mode === "guest"
											? "Not signed in"
											: "Local preview"}
								</span>
							</span>
							<Settings className="text-muted-foreground" />
						</SidebarMenuButton>
					</SidebarMenuItem>
				</SidebarMenu>
			</SidebarFooter>
			<SidebarRail />
		</Sidebar>
	);
}
