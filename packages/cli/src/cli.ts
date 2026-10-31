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
  formatTargets,
} from "./format.js";
import {
  SUPPORTED_AGENTS,
  runDoctor,
  runSetup,
  type SupportedAgentId,
} from "./setup.js";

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
  /** Home directory override for `webcrawl setup` tests. */
  homeDir?: string;
  /** Working directory override for `webcrawl setup` tests. */
  cwd?: string;
}

export const HELP = `Webcrawl Anything: search, scrape, parse and crawl any target on the internet

Usage: webcrawl <command> [options]

Commands
  search <query>      Search the web or verticals. -c category, --sub, -n limit, --site <domain>
  scrape <url>        Inspect a URL (website, SPA, PDF, Office, YouTube, GitHub, ArXiv, llms.txt)
  map <url>           List a site's URLs. --filter <text>, -n limit
  crawl <url>         Read several pages. -n max pages (default 5, max 25)
  extract <url>       Structured JSON. --prompt <text> or --schema <file.json>
  rerank <query>      Rank documents. --doc <text> (repeatable), --file <path>, or lines on stdin. -n top
  targets             List all supported crawl & search targets and their requirements
  categories          List search categories and vertical filters
  setup               Register Webcrawl MCP server and Agent Skill (Claude, Cursor, Codex, Gemini, Windsurf)
  doctor              Check local crawl engine, parsers, stealth browser, and cloud configuration
  login               Save your webcrawl.app API key (--key <key>, or paste when asked)
  whoami              Show execution mode (local vs cloud), key source, endpoint and credit usage

Options
  --mode <m>          Execution mode: auto (default: local without key, cloud with key), local, or cloud
  --json              Print the raw JSON response
  --api-key <key>     Override WEBCRAWL_API_KEY
  --url <base>        Override WEBCRAWL_URL (default https://webcrawl.app)
  --country, --city   Where to search from (default: this machine's timezone)
  --no-cache          Skip cached pages (scrape)
  --agent <name>      Target agent for setup: claude, cursor, codex, gemini, windsurf, or all (repeatable)
  --schema-profile    MCP schema profile for setup: compact (default) or full
  -h, --help

Config order: flags, then WEBCRAWL_API_KEY / WEBCRAWL_URL / WEBCRAWL_MODE, then ~/.config/webcrawl/config.json`;

const OPTIONS = {
  json: { type: "boolean" },
  help: { type: "boolean", short: "h" },
  "api-key": { type: "string" },
  url: { type: "string" },
  mode: { type: "string" },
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
  agent: { type: "string", multiple: true },
  "schema-profile": { type: "string" },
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

type BackendClient = Pick<
  WebcrawlClient,
  "baseUrl" | "search" | "scrape" | "parse" | "run" | "map" | "crawl" | "extract" | "rerank" | "categories" | "targets" | "usage"
>;

async function resolveBackendClient(
  cfg: ReturnType<typeof resolveConfig>,
  deps: Deps
): Promise<BackendClient> {
  // When a custom fetch mock is injected (e.g. unit tests) or effectiveMode is cloud, use WebcrawlClient
  if (cfg.effectiveMode === "cloud" || deps.fetch) {
    return new WebcrawlClient({
      apiKey: cfg.apiKey,
      baseUrl: cfg.baseUrl,
      fetch: deps.fetch,
      userAgent: "webcrawl-cli/0.1",
    });
  }
  try {
    const localEngineSpec = ["..", "..", "..", "src", "local-engine.js"].join("/");
    const localMod = (await import(localEngineSpec)) as {
      createLocalEngineClient: () => BackendClient;
    };
    return localMod.createLocalEngineClient();
  } catch {
    return new WebcrawlClient({
      apiKey: cfg.apiKey,
      baseUrl: cfg.baseUrl,
      fetch: deps.fetch,
      userAgent: "webcrawl-cli/0.1",
    });
  }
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
  const cfg = resolveConfig(
    { apiKey: v["api-key"], baseUrl: v.url, mode: v.mode },
    env,
    readConfigFile(file)
  );
  const client = await resolveBackendClient(cfg, deps);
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
      case "targets": {
        const res = await client.targets();
        emit(res, formatTargets(res));
        return 0;
      }
      case "setup": {
        const rawAgents = v.agent ?? [];
        let agents: SupportedAgentId[] | undefined;
        if (rawAgents.includes("all")) {
          agents = SUPPORTED_AGENTS.map((a) => a.id);
        } else if (rawAgents.length) {
          const valid = new Set<string>(SUPPORTED_AGENTS.map((a) => a.id));
          for (const a of rawAgents) {
            if (!valid.has(a)) {
              throw new UsageError(
                `Unknown agent "${a}". Supported: ${SUPPORTED_AGENTS.map((x) => x.id).join(", ")}, all`
              );
            }
          }
          agents = rawAgents as SupportedAgentId[];
        }
        const schemaProfile = v["schema-profile"] === "full" ? "full" : "compact";
        const setupRes = runSetup({
          agents,
          schemaProfile,
          apiKey: cfg.apiKey,
          baseUrl: cfg.source.baseUrl !== "default" ? cfg.baseUrl : undefined,
          homeDir: deps.homeDir,
          cwd: deps.cwd,
        });
        const prettyLines = [
          `Webcrawl Anything agent setup complete (MCP schema profile: ${setupRes.schemaProfile}):`,
          ...setupRes.configuredAgents.map(
            (a) =>
              `  ✓ ${a.name}\n    MCP:   ${a.mcpConfigPath}${a.backupPath ? ` (backup: ${a.backupPath})` : ""}\n    Skill: ${a.skillPath}`
          ),
          "",
          "Restart your agent to load the `webcrawl` MCP server and `webcrawl-anything` skill.",
        ].join("\n");
        emit({ success: true, ...setupRes }, prettyLines);
        return 0;
      }
      case "doctor": {
        const report = runDoctor(env, cfg.effectiveMode, cfg.source.apiKey);
        const prettyLines = [
          `Webcrawl Anything Doctor (mode: ${report.mode})`,
          ...report.checks.map((c) => {
            const badge = c.status === "ok" ? "✓" : c.status === "optional" ? "○" : "!";
            return `  ${badge} ${c.name.padEnd(26)} ${c.detail}`;
          }),
        ].join("\n");
        emit({ success: true, ...report }, prettyLines);
        return 0;
      }
      case "login": {
        const key = (v.key ?? (await readKeyInteractively(io))).trim();
        if (!key) {throw new UsageError("No key provided.");}
        const existing = readConfigFile(file);
        writeConfigFile({ ...existing, apiKey: key, ...(v.url ? { baseUrl: v.url } : {}) }, file);
        io.out(`Saved your key to ${file}.\n`);
        return 0;
      }
      case "whoami": {
        const masked = cfg.apiKey ? `${cfg.apiKey.slice(0, 8)}…${cfg.apiKey.slice(-4)}` : "none";
        const lines = [
          `endpoint: ${cfg.baseUrl} (${cfg.source.baseUrl})`,
          `mode:     ${cfg.effectiveMode} (${cfg.source.mode})`,
          `key:      ${masked}${cfg.apiKey ? ` (${cfg.source.apiKey})` : ". Run `webcrawl login` or set WEBCRAWL_API_KEY (local mode works with zero key)."}`,
        ];
        if (cfg.apiKey) {
          const u = await client.usage();
          if (v.json) {
            io.out(`${JSON.stringify({ endpoint: cfg.baseUrl, mode: cfg.effectiveMode, keySource: cfg.source.apiKey, usage: u }, null, 2)}\n`);
            return 0;
          }
          const credits = (u.credits ?? u) as Record<string, unknown>;
          if (typeof credits.remaining === "number") {
            lines.push(`credits:  ${credits.remaining} remaining of ${credits.limit ?? "?"}`);
          }
        }
        io.out(`${lines.join("\n")}\n`);
        return 0;
      }
      default:
        throw new UsageError(`Unknown command "${cmd}".`);
    }
  } catch (e) {
    if (e instanceof UsageError) {
      io.err(`${e.message}\nRun \`webcrawl --help\`.\n`);
      return 2;
    }
    if (e instanceof WebcrawlError) {
      io.err(`webcrawl: ${describeError(e, cfg.baseUrl)}\n`);
      return 1;
    }
    io.err(`webcrawl: ${e instanceof Error ? e.message : String(e)}\n`);
    return 1;
  }
}
