import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const KEY = "da0a89d50ad04be9a697106023b53be8";

describe("IndexNow key file", () => {
  it("is served from public/ with the exact key body", () => {
    const body = readFileSync(path.join(ROOT, "public", `${KEY}.txt`), "utf8");
    assert.equal(body, KEY);
  });
});

describe("robots.txt", () => {
  it("references llms.txt and allows crawl of noindex app/auth pages", () => {
    const robots = readFileSync(path.join(ROOT, "public", "robots.txt"), "utf8");
    assert.match(robots, /# LLM-readable summary: https:\/\/webcrawl\.app\/llms\.txt/);
    assert.match(robots, /Sitemap:\s*https:\/\/webcrawl\.app\/sitemap\.xml/);
    assert.match(robots, /Disallow:\s*\/api\//);
    assert.match(robots, /Disallow:\s*\/oauth\//);
    assert.match(robots, /Content-Signal:\s*search=yes,\s*ai-input=yes,\s*ai-train=yes/);
    // Google must be able to fetch /app, /login, /signup to honor noindex.
    assert.equal(/Disallow:\s*\/app\/?/m.test(robots), false);
    assert.equal(/Disallow:\s*\/login/m.test(robots), false);
    assert.equal(/Disallow:\s*\/signup/m.test(robots), false);
  });
});

describe("noindex headers config", () => {
  it("sets X-Robots-Tag for app, auth, and oauth paths", () => {
    const config = readFileSync(path.join(ROOT, "next.config.mjs"), "utf8");
    assert.match(config, /X-Robots-Tag/);
    assert.match(config, /source:\s*"\/app"/);
    assert.match(config, /source:\s*"\/app\/:path\*"/);
    assert.match(config, /source:\s*"\/login"/);
    assert.match(config, /source:\s*"\/signup"/);
    assert.match(config, /source:\s*"\/oauth\/:path\*"/);
  });
});
