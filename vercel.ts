import { withEve } from "eve/vercel";

export default await withEve({
	services: {
		web: {
			root: "apps/web",
			framework: "nextjs",
			installCommand: "cd ../.. && bun install",
			buildCommand: "bun run build",
		},
	},
	routes: [{ src: "^(.*)$", destination: { type: "service", service: "web" } }],
});
