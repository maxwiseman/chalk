import { afterEach, beforeEach } from "node:test";

// Simulate the durable clock while running the workflow as an async generator.
const host = Symbol.for("eve.in-process-workflow-shim");
const previous = globalThis[host];
export const pending = () => new Promise(() => {});
beforeEach(() => {
	globalThis[host] = { hasHost: () => true, sleep: pending };
});
afterEach(() => {
	globalThis[host] = previous;
});

export function elapse(ms) {
	globalThis[host].sleep = (duration) =>
		duration === ms ? Promise.resolve() : pending();
}
