import { defineAgent } from "eve";
import { model } from "../../lib/model";

export default defineAgent({
	description: "Write and revise one classroom-ready lesson in a sequence.",
	model,
	reasoning: "high",
	defaultTools: false,
	tool: false,
});
