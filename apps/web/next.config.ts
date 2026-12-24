import { varlockNextConfigPlugin } from "@varlock/nextjs-integration/plugin";
import { withEve } from "eve/next";
import type { NextConfig } from "next";

const config: NextConfig = {
	typedRoutes: true,
	reactCompiler: true,
	devIndicators: false,
};

// Vercel routes directly to the peer service in the root vercel.ts.
// For a standalone local Next dev server, start the same Eve agent beside it.
const localLive =
	process.env.NODE_ENV === "development" &&
	!process.env.VERCEL &&
	(process.env.VERCEL_OIDC_TOKEN || process.env.EVE_BASE_URL);
export default varlockNextConfigPlugin()(
	localLive ? withEve(config, { eveRoot: "../.." }) : config,
);
