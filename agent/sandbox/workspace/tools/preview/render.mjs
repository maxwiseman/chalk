// The only browser origin is virtual. Serve the same web player as the classroom,
// including its WASM worker, font measurement, GL renderer and DOM controls.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const [
	project,
	output,
	first = "1",
	limit = "6",
	encoded = "",
	delay = "1000",
] = process.argv.slice(2);
const interaction = Buffer.from(encoded, "base64url").toString("utf8");
const start = Number(first);
const end = start + Number(limit) - 1;
if (!Number.isInteger(start) || start < 1 || end < start || end > start + 5)
	throw Error("Request one to six slides starting at slide 1 or later.");
const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../..");
const bundle = readFileSync(
	join(
		root,
		project.startsWith("references/")
			? project + ".stage"
			: project + "/stage.gz",
	),
);
const mime = {
	js: "text/javascript",
	html: "text/html",
	css: "text/css",
	gz: "application/octet-stream",
};
const origin = "http://localhost";
const browser = await chromium.launch({
	...(process.platform === "darwin" ? { channel: "chrome" } : {}),
	args: [
		"--enable-unsafe-swiftshader",
		"--disable-dev-shm-usage",
		"--no-first-run",
	],
	timeout: 12000,
});
try {
	const page = await browser.newPage({
		viewport: { width: 960, height: 540 },
		serviceWorkers: "block",
	});
	const errors = [];
	page.on("pageerror", (e) => errors.push(e.message.slice(0, 300)));
	await page.context().route("**/*", (route) => {
		const url = new URL(route.request().url());
		if (url.origin !== origin) return route.abort();
		if (url.pathname === "/api/classroom")
			return route.fulfill({
				body: bundle,
				contentType: "application/x-chalk-stage",
			});
		if (!/^\/stage\/[\w.-]+\.(js|html|css|gz)$/.test(url.pathname))
			return route.abort();
		return route.fulfill({
			path: join(here, "player", url.pathname.slice(7)),
			contentType: mime[url.pathname.split(".").pop()],
		});
	});
	page.setDefaultTimeout(35000);
	await page.goto(origin + "/stage/index.html#inspection");
	const notice = page.locator("output");
	async function arrive(n) {
		await page.waitForFunction((i) => {
			const status = document.querySelector("output").textContent;
			if (status && !status.startsWith("Loading")) throw Error(status);
			return (
				!status &&
				document.querySelector("nav span").textContent.startsWith(i + " / ")
			);
		}, n);
	}
	await arrive(1);
	const total = Number(
		(await page.locator("nav span").textContent()).split(" / ")[1],
	);
	if (start > total) throw Error("This deck has " + total + " slides.");
	const shots = [];
	mkdirSync(output, { recursive: true });
	async function capture(n, after) {
		await page.waitForTimeout(Number(delay));
		if (errors.length || (await notice.textContent()))
			throw Error(errors[0] || (await notice.textContent()));
		const file = join(output, shots.length + ".jpg");
		const controls = (await page.locator("#ui button").allTextContents())
			.slice(0, 12)
			.map((s) => s.slice(0, 80));
		await page.screenshot({
			path: file,
			type: "jpeg",
			quality: 80,
			timeout: 40000,
		});
		if (errors.length || (await notice.textContent()))
			throw Error(errors[0] || (await notice.textContent()));
		shots.push({
			slide: n,
			title: (await page.title()).slice(0, 220),
			controls,
			after,
		});
	}
	for (let n = 1; n <= Math.min(end, total); n++) {
		if (n !== 1) {
			await page.keyboard.press("ArrowRight");
			await arrive(n);
		}
		if (n < start) continue;
		await capture(n, false);
		if (interaction && n === start) {
			await page
				.locator("#ui")
				.getByRole("button", { name: interaction, exact: true })
				.click({ timeout: 2200 });
			await capture(n, true);
		}
	}
	writeFileSync(
		join(output, "index.json"),
		JSON.stringify({
			total,
			shots,
			digest: createHash("sha256").update(bundle).digest("hex"),
		}),
	);
	console.log(JSON.stringify({ total, shots }));
} finally {
	await browser.close();
}
