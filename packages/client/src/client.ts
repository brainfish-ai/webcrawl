import { DEFAULT_BASE_URL } from "./config.js";
import { WebcrawlError, kindForStatus } from "./errors.js";
import type {
  ApiResponse,
  CrawlParams,
  ExtractParams,
  MapParams,
  ParseParams,
  ParseResponse,
  RerankParams,
  ScrapeParams,
  SearchParams,
  SearchResponse,
} from "./types.js";

export interface ClientOptions {
  apiKey?: string;
  baseUrl?: string;
  /** Per-request timeout in ms. Default 60s. */
  timeoutMs?: number;
  fetch?: typeof fetch;
  userAgent?: string;
  /** IANA timezone sent as `X-User-Timezone` so results are local. Defaults to this machine's. */
  timezone?: string;
}

function localTimezone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return undefined;
  }
}

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== "undefined") {return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString("base64");}
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));}
  return btoa(s);
}

const compact = <T extends Record<string, unknown>>(o: T): Partial<T> =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Partial<T>;

export class WebcrawlClient {
  readonly baseUrl: string;
  private readonly apiKey?: string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;
  private readonly userAgent: string;
  private readonly timezone?: string;

  constructor(opts: ClientOptions = {}) {
    this.baseUrl = (opts.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiKey = opts.apiKey;
    this.timeoutMs = opts.timeoutMs ?? 60_000;
    this.fetchImpl = opts.fetch ?? globalThis.fetch;
    this.userAgent = opts.userAgent ?? "webcrawl-client/0.1";
    this.timezone = opts.timezone ?? localTimezone();
  }

  async request<T = ApiResponse>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
    const headers: Record<string, string> = {
      accept: "application/json",
      "user-agent": this.userAgent,
    };
    if (this.apiKey) {headers.authorization = `Bearer ${this.apiKey}`;}
    if (this.timezone) {headers["x-user-timezone"] = this.timezone;}
    if (body !== undefined) {headers["content-type"] = "application/json";}

    let res: Response;
    try {
      res = await this.fetchImpl(`${this.baseUrl}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (e) {
      const name = e instanceof Error ? e.name : "";
      if (name === "TimeoutError" || name === "AbortError") {
        throw new WebcrawlError("timeout", `Request to ${path} timed out after ${this.timeoutMs}ms`);
      }
      throw new WebcrawlError("network", e instanceof Error ? e.message : String(e));
    }

    const text = await res.text();
    let json: unknown;
    try {
      json = text ? JSON.parse(text) : {};
    } catch {
      json = { error: text.slice(0, 300) };
    }

    if (!res.ok) {
      const obj = (json && typeof json === "object" ? json : {}) as Record<string, unknown>;
      const retry = Number(res.headers.get("retry-after"));
      throw new WebcrawlError(
        kindForStatus(res.status),
        typeof obj.error === "string" ? obj.error : `HTTP ${res.status}`,
        { status: res.status, retryAfter: Number.isFinite(retry) && retry > 0 ? retry : undefined, body: json }
      );
    }
    return json as T;
  }

  search(p: SearchParams): Promise<SearchResponse> {
    const { sites, scrapeContent, ...rest } = p;
    return this.request("POST", "/v1/search", {
      ...compact(rest),
      ...(sites?.length ? { filters: { sites } } : {}),
      ...(scrapeContent ? { scrapeOptions: { formats: ["markdown"] } } : {}),
    });
  }

  scrape(p: ScrapeParams): Promise<ApiResponse> {
    return this.request("POST", "/v1/scrape", compact({ url: p.url, formats: p.formats, noCache: p.noCache }));
  }

  /** PDF, DOCX/XLSX/PPTX, image or audio/video to Markdown. Long files: pass `async: true` and poll `run()`. */
  parse(p: ParseParams): Promise<ParseResponse> {
    const { bytes, noCache, ...rest } = p;
    if (!p.url && !bytes && !p.base64) {
      throw new WebcrawlError("bad_request", "parse needs `url`, `bytes` or `base64`");
    }
    const base64 = bytes ? bytesToBase64(bytes) : p.base64;
    return this.request("POST", "/v1/parse", compact({ ...rest, base64, ...(noCache ? { noCache: true } : {}) }));
  }

  /** Status, trace and (when finished) result of an async run. */
  run(id: string): Promise<ApiResponse> {
    return this.request("GET", `/v1/runs/${encodeURIComponent(id)}`);
  }

  map(p: MapParams): Promise<ApiResponse> {
    return this.request("POST", "/v1/map", compact({ ...p }));
  }

  crawl(p: CrawlParams): Promise<ApiResponse> {
    return this.request("POST", "/v1/crawl", compact({ ...p, maxPages: p.maxPages === undefined ? undefined : Math.min(25, Math.max(1, p.maxPages)) }));
  }

  extract(p: ExtractParams): Promise<ApiResponse> {
    return this.request("POST", "/v1/extract", compact({ ...p }));
  }

  rerank(p: RerankParams): Promise<ApiResponse> {
    return this.request("POST", "/v1/rerank", compact({ ...p }));
  }

  categories(): Promise<ApiResponse> {
    return this.request("GET", "/v1/search/categories");
  }

  targets(): Promise<ApiResponse> {
    return this.request("GET", "/v1/targets");
  }

  usage(): Promise<ApiResponse> {
    return this.request("GET", "/v1/account/usage");
  }
}

export function createClient(opts: ClientOptions = {}): WebcrawlClient {
  return new WebcrawlClient(opts);
}
