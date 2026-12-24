import { defineAgent } from "eve";
import { model } from "./lib/model";

export default defineAgent({
	model,
	reasoning: "medium",
	defaultTools: false,
	tool: false,
});
