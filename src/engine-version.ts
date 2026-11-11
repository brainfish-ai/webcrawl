/**
 * Installed `webcrawl` engine version for /health.
 *
 * On Next/Vercel builds, `next.config.mjs` inlines `WEBCRAWL_ENGINE_VERSION`
 * so the serverless bundle does not need to read node_modules at runtime.
 * Local unit tests (tsx) fall back to resolving the package on disk.
 */
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";

function readEngineVersionFromDisk(): string {
  try {
    const require = createRequire(import.meta.url);
    const entry = require.resolve("webcrawl");
    const pkgJson = path.join(path.dirname(entry), "..", "package.json");
    const raw = JSON.parse(fs.readFileSync(pkgJson, "utf8")) as { version?: string };
    return String(raw.version || "").trim();
  } catch {
    return "";
  }
}

function resolveEngineVersion(): string {
  // Next replaces process.env.WEBCRAWL_ENGINE_VERSION with a string literal at build time.
  const fromEnv = (process.env.WEBCRAWL_ENGINE_VERSION || "").trim();
  if (fromEnv) return fromEnv;
  return readEngineVersionFromDisk() || "unknown";
}

export const ENGINE_VERSION = resolveEngineVersion();
