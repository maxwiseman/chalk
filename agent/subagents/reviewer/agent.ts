import { defineAgent } from "eve";
import { model } from "../../lib/model";

export default defineAgent({
	description:
		"Independently check a whole sequence from the perspective of a learner.",
	model,
	reasoning: "medium",
	defaultTools: false,
	tool: false,
});
