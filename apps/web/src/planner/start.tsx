"use client";

import { Spinner } from "@lesson-planner/ui/components/spinner";
import { type ComponentProps, useEffect, useState } from "react";
import type { Store } from "./data";
import { Workspace } from "./workspace";

// Only a newly created account can adopt this tab's signed-out setup.
// Wait for it before mounting Thread so it reads a pending prompt just once.
export function Start(props: ComponentProps<typeof Workspace>) {
	const [setup, setSetup] = useState<Store | null>();
	useEffect(() => {
		if (!props.account || props.initial) return;
		let imported: Store | null = null;
		try {
			if (sessionStorage.getItem("chalk.import") === "yes") {
				sessionStorage.removeItem("chalk.import");
				const raw = sessionStorage.getItem("chalk.workspace.v1");
				if (raw) {
					const saved = JSON.parse(raw) as Store;
					if (
						saved.courses?.length &&
						saved.profile &&
						saved.courses.every((c) => !c.chats.length)
					) {
						imported = {
							...saved,
							profile: { ...saved.profile, name: props.account.name },
						};
						sessionStorage.removeItem("chalk.workspace.v1");
					}
				}
			}
		} catch {
			// A fresh workspace is still usable if browser storage is blocked.
		}
		setSetup((current) => current ?? imported);
	}, [props.account, props.initial]);
	if (props.account && !props.initial && setup === undefined) {
		return (
			<main className="grid min-h-dvh place-items-center">
				<Spinner aria-label="Loading classes" />
			</main>
		);
	}
	return <Workspace {...props} initial={props.initial ?? setup ?? undefined} />;
}
