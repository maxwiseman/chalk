import type { TeacherLesson } from "@lesson-planner/db/materials";
import { Button } from "@lesson-planner/ui/components/button";
import { Presentation, RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

// Keep the presenter window available if a teacher switches tabs, visits
// chat for a revision, or closes and reopens this lesson.
const screens = new Map<string, Window>();
export function Projector({ item }: { item: TeacherLesson }) {
	const screen = useRef<Window | null>(screens.get(item.id) ?? null);
	const [opened, show] = useState(
		() => !!screen.current && !screen.current.closed,
	);
	const [sending, wait] = useState(false);
	useEffect(() => {
		if (!sending) return;
		const timer = setTimeout(() => {
			wait(false);
			toast.error("Couldn’t reach the projector. Open it again.");
		}, 8000);
		function receive(event: MessageEvent) {
			if (
				event.origin !== location.origin ||
				event.source !== screen.current ||
				event.data?.type !== "chalk-stage-result" ||
				event.data.id !== item.id
			)
				return;
			wait(false);
			if (event.data.ok) toast.success("Projector updated");
			else
				toast.error(
					"The screen kept the previous deck. Reload your draft and try again.",
				);
		}
		window.addEventListener("message", receive);
		screen.current?.postMessage(
			{ type: "chalk-stage-update", id: item.id, version: item.version },
			location.origin,
		);
		return () => {
			clearTimeout(timer);
			window.removeEventListener("message", receive);
		};
	}, [sending, item.id, item.version]);
	return (
		<div className="flex flex-wrap items-center gap-2 border-t pt-4">
			<Button
				size="sm"
				variant="outline"
				onClick={() => {
					const win = window.open(
						"/stage/index.html#" + item.id + "/preview",
						"chalk-stage-" + item.id,
					);
					if (!win) {
						toast.error("Allow pop-ups to open a projector window.");
						return;
					}
					screen.current = win;
					screens.set(item.id, win);
					show(true);
				}}
			>
				<Presentation />
				Open projector
			</Button>
			{opened && (
				<Button
					variant="outline"
					disabled={sending}
					onClick={() => {
						if (!screen.current || screen.current.closed) {
							show(false);
							screens.delete(item.id);
							toast.error("Open the projector again.");
							return;
						}
						wait(true);
					}}
				>
					<RefreshCw />
					Update projector
				</Button>
			)}
			<p className="text-muted-foreground text-xs sm:ml-auto sm:max-w-sm">
				Changes made in chat stay off the projector until you send an update.
			</p>
		</div>
	);
}
