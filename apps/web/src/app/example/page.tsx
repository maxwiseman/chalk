"use client";

import { TooltipProvider } from "@lesson-planner/ui/components/tooltip";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { examplePlan } from "@/planner/example-resources";
import { LessonDialog } from "@/planner/lesson-dialog";
import { newCourse } from "@/planner/preview";

const course = newCourse("cls-sample", "Physical science", "5", "tn");

export default function Example() {
	const [plan, set] = useState(examplePlan);
	const router = useRouter();
	return (
		<TooltipProvider delay={400}>
			<LessonDialog
				open
				online={false}
				course={course}
				plan={plan}
				save={(next) => {
					set(next);
					toast.success("Example updated for this visit");
				}}
				close={() => router.push("/")}
			/>
		</TooltipProvider>
	);
}
