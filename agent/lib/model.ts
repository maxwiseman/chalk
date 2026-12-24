import { defineDynamic } from "eve/models";
import { chooseModel } from "./planning";

// Eve forwards the initiating caller to local child sessions. Resolve per turn,
// so a model change applies to revisions as well as the first set of drafts.
export const model = defineDynamic((ctx) =>
	chooseModel(ctx.session.auth.current?.attributes.model),
);
