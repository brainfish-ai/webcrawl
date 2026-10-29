import { readFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { parseArgs } from "node:util";
import {
  WebcrawlClient,
  WebcrawlError,
  configPath,
  describeError,
  readConfigFile,
  resolveConfig,
  writeConfigFile,
} from "@webcrawl/client";
import {
  formatCrawl,
  formatCredits,
  formatMap,
  formatRerank,
  formatScrape,
  formatSearch,
} from "./format.js";

export interface Io {
  out: (s: string) => void;
  err: (s: string) => void;
  /** Whole stdin as text (only called when needed). */
  readStdin: () => Promise<string>;
  isTTY: boolean;
}

export interface Deps {
  env?: NodeJS.ProcessEnv;
  fetch?: typeof fetch;
  /** Config file path override (tests). */
  configFile?: string;
}

export const HELP = `Webcrawl: search, scrape and crawl the web

Usage: webcrawl <command> [options]

Commands
  search <query>      Search. -c category, --sub, -n limit, --site <domain> (repeatable)
  scrape <url>        Print a page as markdown
  map <url>           List a site's URLs. --filter <text>, -n limit
  crawl <url>         Read several pages. -n max pages (default 5, max 25)
  extract <url>       Structured JSON. --prompt <text> or --schema <file.json>
  rerank <query>      Rank documents. --doc <text> (repeatable), --file <path>, or lines on stdin. -n top
  categories          List search categories
  login               Save your API key (--key <key>, or paste when asked)
  whoami              Show key source, endpoint and credit usage

Options
  --json              Print the raw API response
  --api-key <key>     Override WEBCRAWL_API_KEY
  --url <base>        Override WEBCRAWL_URL (default https://webcrawl.app)
  --country, --city   Where to search from (default: this machine's timezone)
  --no-cache          Skip cached pages (scrape)
  -h, --help

Config order: flags, then WEBCRAWL_API_KEY / WEBCRAWL_URL, then ~/.config/webcrawl/config.json`;

const OPTIONS = {
  json: { type: "boolean" },
  help: { type: "boolean", short: "h" },
  "api-key": { type: "string" },
  url: { type: "string" },
  category: { type: "string", short: "c" },
  sub: { type: "string" },
  limit: { type: "string", short: "n" },
  site: { type: "string", multiple: true },
  country: { type: "string" },
  city: { type: "string" },
  filter: { type: "string" },
  prompt: { type: "string" },
  schema: { type: "string" },
  doc: { type: "string", multiple: true },
  file: { type: "string" },
  key: { type: "string" },
  "no-cache": { type: "boolean" },
  content: { type: "boolean" },
} as const;

class UsageError extends Error {}

function int(v: string | undefined, name: string): number | undefined {
  if (v === undefined) {return undefined;}
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1) {throw new UsageError(`${name} must be a positive whole number`);}
  return n;
}

async function readKeyInteractively(io: Io): Promise<string> {
  if (!io.isTTY) {return (await io.readStdin()).trim();}
  const rl = createInterface({ input: process.stdin, output: process.stderr });
  return new Promise((resolve) => {
    rl.question("Paste your API key (wc_live_…): ", (a) => {
      rl.close();
      resolve(a.trim());
    });
  });
}

export async function main(argv: string[], io: Io, deps: Deps = {}): Promise<number> {
  const env = deps.env ?? process.env;
  let parsed;
  try {
    parsed = parseArgs({ args: argv, options: OPTIONS, allowPositionals: true });
  } catch (e) {
    io.err(`${e instanceof Error ? e.message : String(e)}\nRun \`webcrawl --help\`.\n`);
    return 2;
  }
  const { values: v, positionals } = parsed;
  const [cmd, ...rest] = positionals;
  if (v.help || !cmd || cmd === "help") {
    io.out(`${HELP}\n`);
    return cmd || v.help ? 0 : 2;
  }

  const file = deps.configFile ?? configPath(env);
  const cfg = resolveConfig({ apiKey: v["api-key"], baseUrl: v.url }, env, readConfigFile(file));
  const client = new WebcrawlClient({
    apiKey: cfg.apiKey,
    baseUrl: cfg.baseUrl,
    fetch: deps.fetch,
    userAgent: "webcrawl-cli/0.1",
  });
  const arg = rest.join(" ").trim();
  const need = (what: string) => {
    if (!arg) {throw new UsageError(`Missing ${what}. Usage: webcrawl ${cmd} <${what}>`);}
    return arg;
  };
  const emit = (res: Record<string, unknown>, pretty: string) => {
    if (v.json) {
      io.out(`${JSON.stringify(res, null, 2)}\n`);
      return;
    }
    io.out(`${pretty}\n`);
    const credits = formatCredits(res);
    if (credits) {io.err(`[${credits}]\n`);}
  };

  try {
    switch (cmd) {
      case "search": {
        const res = await client.search({
          query: need("query"),
          category: v.category,
          subcategory: v.sub,
          limit: int(v.limit, "--limit"),
          sites: v.site,
          country: v.country,
          city: v.city,
          scrapeContent: v.content,
        });
        emit(res, formatSearch(res));
        return 0;
      }
      case "scrape": {
        const res = await client.scrape({ url: need("url"), formats: ["markdown"], noCache: v["no-cache"] });
        emit(res, formatScrape(res));
        return 0;
      }
      case "map": {
        const res = await client.map({ url: need("url"), search: v.filter, limit: int(v.limit, "--limit") });
        emit(res, formatMap(res));
        return 0;
      }
      case "crawl": {
        const res = await client.crawl({ url: need("url"), maxPages: int(v.limit, "--limit") });
        emit(res, formatCrawl(res));
        return 0;
      }
      case "extract": {
        let schema: Record<string, unknown> | undefined;
        if (v.schema) {
          try {
            schema = JSON.parse(readFileSync(v.schema, "utf8")) as Record<string, unknown>;
          } catch (e) {
            throw new UsageError(`Could not read schema ${v.schema}: ${e instanceof Error ? e.message : String(e)}`);
          }
        }
        const res = await client.extract({ url: need("url"), prompt: v.prompt, schema });
        emit(res, JSON.stringify(res.data ?? res, null, 2));
        return 0;
      }
      case "rerank": {
        const query = need("query");
        let docs = v.doc ?? [];
        if (v.file) {
          docs = docs.concat(readFileSync(v.file, "utf8").split(/\r?\n/).filter(Boolean));
        }
        if (!docs.length && !io.isTTY) {
          docs = (await io.readStdin()).split(/\r?\n/).filter(Boolean);
        }
        if (!docs.length) {throw new UsageError("No documents. Pass --doc, --file, or pipe lines on stdin.");}
        const res = await client.rerank({ query, documents: docs, topK: int(v.limit, "--limit") });
        emit(res, formatRerank(res));
        return 0;
      }
      case "categories": {
        const res = await client.categories();
        emit(res, JSON.stringify(res, null, 2));
        return 0;
      }
      case "login": {
        const key = (v.key ?? (await readKeyInteractively(io))).trim();
        if (!key) {throw new UsageError("No key provided.");}
        const existing = readConfigFile(file);
        writeConfigFile({ ...existing, apiKey: key, ...(v.url ? { baseUrl: v.url } : {}) }, file);
        io.out(`Saved your key to ${file}\n`);
        return 0;
      }
      case "whoami": {
        const lines = [
          `endpoint  ${cfg.baseUrl} (${cfg.source.baseUrl})`,
          `api key   ${cfg.apiKey ? `${cfg.apiKey.slice(0, 12)}… (${cfg.source.apiKey})` : "none. Run `webcrawl login`."}`,
        ];
        if (cfg.apiKey) {
          try {
            const u = await client.usage();
            const used = u.creditsUsed ?? u.used;
            const limit = u.creditsLimit ?? u.limit;
            if (used !== undefined || limit !== undefined) {
              lines.push(`credits   ${String(used ?? "?")} used of ${String(limit ?? "?")}`);
            }
            if (v.json) {
              io.out(`${JSON.stringify(u, null, 2)}\n`);
              return 0;
            }
          } catch (e) {
            // Usage is a dashboard route and may need a session; do not fail whoami over it.
            if (e instanceof WebcrawlError && e.kind === "auth") {
              lines.push("credits   unavailable with an API key; see your account page");
            } else {
              throw e;
            }
          }
        }
        io.out(`${lines.join("\n")}\n`);
        return 0;
      }
      default:
        io.err(`Unknown command "${cmd}". Run \`webcrawl --help\`.\n`);
        return 2;
    }
  } catch (e) {
    if (e instanceof UsageError) {
      io.err(`${e.message}\n`);
      return 2;
    }
    io.err(`Error: ${describeError(e, cfg.baseUrl)}\n`);
    return 1;
  }
}
