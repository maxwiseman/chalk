import { useEffect, useRef, useState } from "react";
import type { Mode, Store } from "./data";
import { sameWorkspaceContent } from "./navigation";
import { initialStore } from "./preview";

export type WorkspaceProps = {
	account: { id: string; name: string } | null;
	initial?: Store;
	version: number;
	mode: Mode;
};
const storage = "chalk.workspace.v1";

export function useWorkspace({
	account,
	initial,
	version,
	mode,
}: WorkspaceProps) {
	const [store, set] = useState(
		() =>
			initial ?? initialStore(account?.name ?? "Teacher", mode === "preview"),
	);
	const [ready, enable] = useState(false);
	const revision = useRef(version);
	const savedStore = useRef(version > 0 ? initial : undefined);
	const queue = useRef(Promise.resolve());
	const [failed, fail] = useState("");
	useEffect(() => {
		if (!account) {
			try {
				const saved = (
					mode === "guest" ? sessionStorage : localStorage
				).getItem(storage);
				if (saved) set(JSON.parse(saved));
			} catch {
				fail("Browser storage is unavailable. Changes may not persist.");
			}
		}
		enable(true);
	}, [account, mode]);
	useEffect(() => {
		if (!ready) return;
		if (!account) {
			try {
				(mode === "guest" ? sessionStorage : localStorage).setItem(
					storage,
					JSON.stringify(store),
				);
			} catch {
				fail("Browser storage is full. Recent changes haven’t been saved.");
			}
			return;
		}
		if (failed || sameWorkspaceContent(savedStore.current, store)) return;
		const timer = setTimeout(() => {
			queue.current = queue.current
				.then(async () => {
					if (sameWorkspaceContent(savedStore.current, store)) return;
					const res = await fetch("/api/planner/workspace", {
						method: "PUT",
						headers: { "Content-Type": "application/json" },
						body: JSON.stringify({ version: revision.current, content: store }),
					});
					if (res.status === 409) {
						fail(
							"This workspace changed in another tab. Reload before editing further.",
						);
						return;
					}
					if (!res.ok) throw Error();
					revision.current = (await res.json()).version;
					savedStore.current = store;
				})
				.catch(() =>
					fail("Workspace sync failed. Check your connection, then retry."),
				);
		}, 300);
		return () => clearTimeout(timer);
	}, [ready, store, account, failed, mode]);
	return { store, set, ready, failed, retry: () => fail("") };
}
