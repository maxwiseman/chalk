import { defineSandbox } from "eve/sandbox";
import { VercelSandbox } from "eve/sandbox/vercel";

// Only the fx workflow temporarily leases access to AI Gateway.
export const environment = VercelSandbox.environment({
	prepare: async (sandbox) => {
		const result = await sandbox.run({
			command: `set -eu
mkdir -p /tmp/blood
cd /tmp/blood
curl -fsSL --retry 2 https://github.com/anomalyco/blood/releases/download/v0.0.19/blood-0.0.19-linux-x86_64.tar.gz -o release.tgz
echo '1ed9c1a22f26a5de04901a0cd2ac4e5dc86fc74dc1151231d30cc01f88a1b9c8  release.tgz' | sha256sum -c -
tar -xzf release.tgz
./blood --version
sudo apt-get update -qq && sudo env DEBIAN_FRONTEND=noninteractive apt-get install --no-install-recommends -y -qq clang lld >/dev/null
curl -fsSL --retry 2 https://github.com/vercel-labs/fx/releases/download/v0.0.21/fx-linux-x86_64.tar.gz -o /tmp/fx.tar.gz
echo '60aed37d851e524c262187e4b7a3403ed6a85581f0dbf735a1f71b01467a22b1  /tmp/fx.tar.gz' | sha256sum -c -
mkdir -p /tmp/fx
tar -xzf /tmp/fx.tar.gz -C /tmp/fx
/tmp/fx/fx --version
cd /workspace
/tmp/blood/blood --no-color pkg fetch
npm ci --prefix tools/latex --ignore-scripts --no-audit --no-fund
npm ci --prefix tools/preview --ignore-scripts --no-audit --no-fund
node tools/preview/install.mjs
node tools/preview/node_modules/playwright-core/cli.js install --with-deps --only-shell chromium
timeout 80 node tools/preview/render.mjs references/calculus /tmp/stage-check 1 1`,
		});
		if (result.exitCode)
			throw Error(result.stderr.slice(-1400) || result.stdout.slice(-500));
	},
});
export default defineSandbox(() =>
	environment.open({
		networkPolicy: "deny-all",
		resources: { vcpus: 2 },
		// Cover drafting, review and repairs. Eve still stops idle sessions.
		timeout: 25 * 60_000,
	}),
);
