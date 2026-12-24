import { createAuth } from "@lesson-planner/auth";
import { createDb } from "@lesson-planner/db";

import { ENV } from "./env.server";

export const db = createDb(ENV);
export const auth = createAuth(ENV, db);
