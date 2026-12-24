import { type AuthFn, localDev, TooManyRequestsError } from "eve/channels/auth";
import { defaultEveAuth, eveChannel } from "eve/channels/eve";
import { jwtVerify } from "jose";
import { classKey, plannerDb } from "../../packages/db/src/planner";
import { singlePeriod } from "../lib/period";
import { chooseFxModel, chooseModel } from "../lib/planning";

const local = localDev();
const teacher: AuthFn<Request> = async (request) => {
	const model = chooseModel(request.headers.get("x-chalk-model"));
	const fxModel = chooseFxModel(model, request.headers.get("x-chalk-fx-model"));
	const token = request.headers
		.get("authorization")
		?.match(/^Bearer (.+)$/i)?.[1];
	const secret = process.env.BETTER_AUTH_SECRET;
	if (!token) {
		const dev = await local(request);
		return (
			dev && {
				...dev,
				attributes: { ...dev.attributes, model, fxModel } as Record<
					string,
					string | readonly string[]
				>,
			}
		);
	}
	if (!secret) return null;
	try {
		const { payload } = await jwtVerify(
			token,
			new TextEncoder().encode(secret),
			{
				algorithms: ["HS256"],
				audience: "chalk-agent",
				issuer: "chalk-web",
				requiredClaims: ["sub", "exp"],
			},
		);
		const classId = classKey.safeParse(payload.classId);
		if (!payload.sub || !classId.success) return null;
		if (
			!process.env.DATABASE_URL ||
			(await plannerDb(process.env.DATABASE_URL, payload.sub).learnerOnly())
		)
			return null;
		return {
			authenticator: "chalk",
			principalId: JSON.stringify([payload.sub, classId.data]),
			principalType: "user",
			attributes: { model, fxModel, owner: payload.sub, classId: classId.data },
		};
	} catch {
		return null;
	}
};
export default eveChannel({
	auth: teacher,
	async onMessage(ctx, message) {
		const owner = ctx.eve.caller?.attributes?.owner;
		if (typeof owner === "string") {
			if (!process.env.DATABASE_URL) throw Error("Missing database connection");
			if (!(await plannerDb(process.env.DATABASE_URL, owner).allowMessage()))
				throw new TooManyRequestsError({ retryAfter: 300 });
		}
		const auth = defaultEveAuth(ctx);
		const text =
			typeof message === "string"
				? message
				: message
						.map((part) => (part.type === "text" ? part.text : ""))
						.join(" ");
		const period = singlePeriod(text);
		if (!auth || !period) return { auth };
		return {
			auth: {
				...auth,
				attributes: { ...auth.attributes, period: JSON.stringify(period) },
			},
		};
	},
});
