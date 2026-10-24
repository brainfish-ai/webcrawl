/**
 * Browser driver for interact runs. Node-only: called from workflow steps.
 *
 * Two backends share one step runner (STEP_SCRIPT):
 * - sandbox: Chromium inside a Vercel Sandbox, reached by sandboxId so any
 *   step invocation (on any function instance) can reattach.
 * - local:   Chromium on this machine for dev (INTERACT_LOCAL_PLAYWRIGHT=true).
 *            Only works while steps run in the same long-lived process
 *            (Local World / `next dev`).
 */
import { execFile, spawn } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { Sandbox } from "@vercel/sandbox";
import {
  CDP_PORT,
  SETUP_SCRIPT,
  STEP_SCRIPT,
  STEP_SCRIPT_PATH,
  VM_ROOT,
  WAIT_FOR_CDP_SCRIPT,
  chromeArgs,
  parseStepOutput,
  type StepResultLine,
} from "./vm.js";

export type BrowserHandle =
  | { kind: "sandbox"; sandboxId: string }
  | { kind: "local"; cdp: string; pid: number; scriptPath: string; playwright: string };

export type StepAction = Record<string, unknown> & { type: string };

const snapshotId = () => process.env.WEBCRAWL_INTERACT_SNAPSHOT_ID || process.env.INTERACT_SNAPSHOT_ID || "";
const localMode = () => process.env.INTERACT_LOCAL_PLAYWRIGHT === "true";

/**
 * True when some browser backend can run. Checked before starting a run so we never fake success.
 * On Vercel (VERCEL=1) the OIDC token is not in env at request time: it arrives in the
 * `x-vercel-oidc-token` request header, which @vercel/sandbox reads via @vercel/oidc.
 */
export function interactBrowserAvailable(): boolean {
  if (localMode()) return true;
  return Boolean(
    process.env.VERCEL === "1" ||
      process.env.VERCEL_OIDC_TOKEN ||
      (process.env.VERCEL_TOKEN && process.env.VERCEL_TEAM_ID && process.env.VERCEL_PROJECT_ID)
  );
}

export function interactBackend(): "local" | "sandbox" | "none" {
  if (localMode()) return "local";
  return interactBrowserAvailable() ? "sandbox" : "none";
}

/* ----------------------------- sandbox backend ---------------------------- */

async function sh(sandbox: Sandbox, script: string, sudo = true) {
  const r = await sandbox.runCommand({ cmd: "bash", args: ["-lc", script], sudo });
  return { exitCode: r.exitCode, stdout: await r.stdout(), stderr: await r.stderr() };
}

const SANDBOX_RESOURCES = { vcpus: 2 } as const;

/**
 * Boots from the prebuilt snapshot (Chromium + Playwright already installed,
 * see scripts/build-interact-snapshot.ts). If the snapshot is unset, expired
 * or deleted, falls back to a cold VM and runs the full setup.
 */
async function createBrowserSandbox(timeoutMs: number): Promise<{ sandbox: Sandbox; fromSnapshot: boolean }> {
  const snap = snapshotId();
  if (snap) {
    try {
      const sandbox = await Sandbox.create({
        source: { type: "snapshot", snapshotId: snap },
        timeout: timeoutMs,
        resources: SANDBOX_RESOURCES,
      });
      return { sandbox, fromSnapshot: true };
    } catch (err) {
      console.warn("[interact] snapshot boot failed, using cold setup", {
        snapshotId: snap,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }
  const sandbox = await Sandbox.create({ runtime: "node22", timeout: timeoutMs, resources: SANDBOX_RESOURCES });
  return { sandbox, fromSnapshot: false };
}

async function startSandboxBrowser(opts: { timeoutMs: number; userAgent?: string }): Promise<BrowserHandle> {
  const { sandbox, fromSnapshot } = await createBrowserSandbox(opts.timeoutMs);
  try {
    if (!fromSnapshot) {
      const setup = await sh(sandbox, SETUP_SCRIPT);
      if (setup.exitCode !== 0) throw new Error(`Browser setup failed: ${(setup.stderr || setup.stdout).slice(-300)}`);
    }
    // Always write the current step runner so a snapshot built from older code
    // never runs a stale copy. It is a few KB, so this costs one round trip.
    await sandbox.writeFiles([{ path: STEP_SCRIPT_PATH, content: Buffer.from(STEP_SCRIPT) }]);
    const exe = (await sh(sandbox, `cat ${VM_ROOT}/chrome-path`)).stdout.trim().split("\n").pop();
    if (!exe) throw new Error("Browser binary not found in sandbox");
    await sandbox.runCommand({ cmd: exe, args: chromeArgs({ userAgent: opts.userAgent }), detached: true, sudo: true });
    const ready = await sh(sandbox, WAIT_FOR_CDP_SCRIPT, false);
    if (ready.exitCode !== 0) throw new Error("Browser did not start");
    return { kind: "sandbox", sandboxId: sandbox.sandboxId };
  } catch (err) {
    await sandbox.stop().catch(() => {});
    throw err;
  }
}

/* ------------------------------ local backend ----------------------------- */

async function resolveLocalPlaywright(): Promise<{ playwright: string; chrome: string }> {
  const candidates = [
    process.env.WC_PLAYWRIGHT,
    path.join(process.cwd(), "node_modules/playwright/index.mjs"),
    path.join(process.cwd(), "../node_modules/playwright/index.mjs"),
  ].filter(Boolean) as string[];
  for (const p of candidates) {
    try {
      const mod = (await import(/* webpackIgnore: true */ p)) as {
        chromium: { executablePath(): string };
      };
      const chrome = process.env.INTERACT_CHROME_PATH || mod.chromium.executablePath();
      return { playwright: p, chrome };
    } catch {
      /* try next */
    }
  }
  throw new Error("Local browser unavailable: install playwright or set WC_PLAYWRIGHT");
}

async function startLocalBrowser(opts: { userAgent?: string }): Promise<BrowserHandle> {
  const { playwright, chrome } = await resolveLocalPlaywright();
  const port = 9300 + Math.floor(Math.random() * 600);
  const dir = mkdtempSync(path.join(tmpdir(), "wc-interact-"));
  const args = chromeArgs({ userAgent: opts.userAgent })
    .map((a) => (a.startsWith("--remote-debugging-port=") ? `--remote-debugging-port=${port}` : a))
    .map((a) => (a.startsWith("--user-data-dir=") ? `--user-data-dir=${dir}/profile` : a));
  args.unshift("--disable-crash-reporter", "--disable-breakpad");
  const child = spawn(chrome, args, { detached: true, stdio: "ignore" });
  child.unref();
  const cdp = `http://127.0.0.1:${port}`;
  // A cold first launch (new profile) can take over 10s on macOS.
  for (let i = 0; i < 75; i++) {
    try {
      const r = await fetch(`${cdp}/json/version`);
      if (r.ok) break;
    } catch {
      /* not up yet */
    }
    if (i === 74) {
      try { process.kill(child.pid!); } catch { /* gone */ }
      throw new Error("Local browser did not start");
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  const scriptPath = path.join(dir, "step.mjs");
  writeFileSync(scriptPath, STEP_SCRIPT);
  return { kind: "local", cdp, pid: child.pid!, scriptPath, playwright };
}

/* --------------------------------- public --------------------------------- */

export async function startBrowser(opts: { timeoutMs?: number; userAgent?: string } = {}): Promise<BrowserHandle> {
  if (localMode()) return startLocalBrowser(opts);
  if (!interactBrowserAvailable()) throw new Error("browser_unavailable");
  return startSandboxBrowser({ timeoutMs: opts.timeoutMs ?? 5 * 60_000, userAgent: opts.userAgent });
}

export async function runBrowserStep(handle: BrowserHandle, action: StepAction): Promise<StepResultLine> {
  const json = JSON.stringify(action);
  if (handle.kind === "local") {
    return new Promise((resolve) => {
      execFile(
        process.execPath,
        [handle.scriptPath, json],
        {
          env: { ...process.env, WC_PLAYWRIGHT: handle.playwright, WC_CDP: handle.cdp },
          // A stealth fetchMany reads many documents in one step.
          timeout: action.type === "fetchMany" ? 300_000 : 45_000,
          maxBuffer: 16 * 1024 * 1024,
        },
        (_err, stdout, stderr) => resolve(parseStepOutput(String(stdout ?? ""), String(stderr ?? "")))
      );
    });
  }
  const sandbox = await Sandbox.get({ sandboxId: handle.sandboxId });
  const r = await sandbox.runCommand({ cmd: "node", args: [STEP_SCRIPT_PATH, json], sudo: true });
  return parseStepOutput(await r.stdout(), await r.stderr());
}

export async function stopBrowser(handle: BrowserHandle): Promise<void> {
  if (handle.kind === "local") {
    try {
      process.kill(handle.pid);
    } catch {
      /* already gone */
    }
    return;
  }
  try {
    const sandbox = await Sandbox.get({ sandboxId: handle.sandboxId });
    await sandbox.stop();
  } catch {
    /* already stopped or expired */
  }
}

export { CDP_PORT };
