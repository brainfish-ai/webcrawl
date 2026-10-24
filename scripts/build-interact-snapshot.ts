/**
 * Builds the Vercel Sandbox snapshot used by /v1/interact.
 *
 * It installs Chromium, its system libraries and the Playwright client, writes
 * the step runner and snapshots the VM, so each run starts in about 3.5s
 * instead of the ~32s cold setup. The driver rewrites the step runner on every
 * boot, so rebuild only when SETUP_SCRIPT (libraries, Playwright) changes.
 *
 *   npx tsx scripts/build-interact-snapshot.ts
 *
 * Then set WEBCRAWL_INTERACT_SNAPSHOT_ID=<printed id> in Vercel env.
 * Requires VERCEL_OIDC_TOKEN (vercel env pull) or VERCEL_TOKEN/TEAM/PROJECT.
 */
import { Sandbox } from "@vercel/sandbox";
import { SETUP_SCRIPT, STEP_SCRIPT, STEP_SCRIPT_PATH } from "../src/interact/vm.js";

const t0 = Date.now();
const log = (msg: string) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s] ${msg}`);

const sandbox = await Sandbox.create({
  runtime: "node22",
  timeout: 15 * 60_000,
  resources: { vcpus: 2 },
});
log(`sandbox ${sandbox.sandboxId}`);

try {
  const setup = await sandbox.runCommand({ cmd: "bash", args: ["-lc", SETUP_SCRIPT], sudo: true });
  const setupOut = (await setup.stdout()) + (await setup.stderr());
  if (setup.exitCode !== 0) {
    throw new Error(`setup failed (${setup.exitCode}): ${setupOut.slice(-2000)}`);
  }
  log(`setup ok, chrome at ${setupOut.trim().split("\n").pop()}`);

  await sandbox.writeFiles([{ path: STEP_SCRIPT_PATH, content: Buffer.from(STEP_SCRIPT) }]);
  log("step runner written");

  const snapshot = await sandbox.snapshot({ expiration: 0 });
  log(`snapshot ${snapshot.snapshotId}`);
  console.log(`\nWEBCRAWL_INTERACT_SNAPSHOT_ID=${snapshot.snapshotId}`);
} catch (err) {
  await sandbox.stop().catch(() => {});
  throw err;
}
