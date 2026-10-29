import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebcrawlClient, describeError } from "@webcrawl/client";
import { z } from "zod";
import { formatCredits, formatCrawl, formatMap, formatParse, formatScrape, formatSearch, truncate } from "./format.js";

const INSTRUCTIONS = `Webcrawl gives you live web access.
- web_search: find pages or structured results. Set category for flights, hotels, real-estate, shopping, news, local business, security (CVEs), academic or tech. Results are localised to the user.
- web_scrape: read one URL as clean markdown.
- web_parse: read a PDF, Office file, image, or audio/video at a URL as markdown (OCR and transcripts included). For long files set background and poll web_parse_status.
- web_map: list the URLs on a site before deciding what to scrape.
- web_crawl: read several pages of one site (max 25).
- web_extract: pull structured JSON from one URL with a prompt or schema.
- web_rerank: order your own documents by relevance to a query.
- search_categories: list valid categories and filters.`;

type ToolResult = { content: Array<{ type: "text"; text: string }>; isError?: boolean };

const ok = (text: string): ToolResult => ({ content: [{ type: "text", text: truncate(text) }] });

/**
 * Builds the webcrawl MCP server around an API client. Shared by the stdio
 * binary and the hosted Streamable HTTP endpoint (webcrawl.app/mcp).
 */
export function createWebcrawlMcpServer(client: WebcrawlClient, version = "0.1.0"): McpServer {
  const server = new McpServer({ name: "webcrawl", version }, { instructions: INSTRUCTIONS });

  const run = async (fn: () => Promise<string>): Promise<ToolResult> => {
    try {
      return ok(await fn());
    } catch (e) {
      return { isError: true, content: [{ type: "text", text: describeError(e, client.baseUrl) }] };
    }
  };

  server.registerTool(
    "web_search",
    {
      title: "Web search",
      description:
        "Search the web. Use `category` for structured results (flights, hotels, real-estate, shopping with prices, news, local business, security: CVE records with CVSS, affected and fixed versions). Results are localised to the user unless a place is given.",
      inputSchema: {
        query: z.string().min(1).describe("What to search for"),
        category: z.string().optional().describe("e.g. general, news, shopping, flights, hotels, real-estate, business, security, academic, tech. See search_categories."),
        subcategory: z.string().optional().describe("e.g. buy or rent for real-estate, cve for security"),
        limit: z.number().int().min(1).max(20).optional().describe("Max results, default 5"),
        country: z.string().optional().describe("ISO country code, e.g. AU"),
        city: z.string().optional(),
        sites: z.array(z.string()).optional().describe("Only these domains, e.g. [\"booking.com\"]"),
        include_content: z.boolean().optional().describe("Also fetch page markdown for each result (slower, more credits)"),
      },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    ({ query, category, subcategory, limit, country, city, sites, include_content }) =>
      run(async () => {
        const res = await client.search({ query, category, subcategory, limit, country, city, sites, scrapeContent: include_content });
        return formatSearch(res) + formatCredits(res);
      })
  );

  server.registerTool(
    "web_scrape",
    {
      title: "Scrape a page",
      description: "Fetch one URL and return its main content as markdown. Handles JavaScript-heavy and bot-protected pages.",
      inputSchema: { url: z.string().url(), no_cache: z.boolean().optional().describe("Skip cached copy") },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    ({ url, no_cache }) =>
      run(async () => {
        const res = await client.scrape({ url, formats: ["markdown"], noCache: no_cache });
        return formatScrape(res) + formatCredits(res);
      })
  );

  server.registerTool(
    "web_parse",
    {
      title: "Read a file",
      description:
        "Read a PDF, Word/Excel/PowerPoint file, image, or audio/video file at a URL and return Markdown. Scanned PDF pages are OCR'd; audio/video is transcribed with timestamps. Pages it could not read are listed, never guessed.",
      inputSchema: {
        url: z.string().url(),
        ocr: z.enum(["auto", "force", "off"]).optional().describe("auto (default) OCRs only scanned pages"),
        pages: z.array(z.number().int().min(1)).max(2000).optional().describe("1-indexed PDF pages to read"),
        language: z.string().max(8).optional().describe("Spoken language hint, e.g. en"),
        background: z.boolean().optional().describe("Run as a background job for long files; returns a run id"),
      },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    ({ url, ocr, pages, language, background }) =>
      run(async () => {
        const res = await client.parse({ url, ocr, pages, language, async: background });
        return formatParse(res) + formatCredits(res);
      })
  );

  server.registerTool(
    "web_parse_status",
    {
      title: "Check a file read",
      description: "Check a background web_parse run and return its Markdown when it has finished.",
      inputSchema: { id: z.string().min(1) },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    ({ id }) =>
      run(async () => {
        const res = await client.run(id);
        const result = res.result && typeof res.result === "object" ? (res.result as Record<string, unknown>) : null;
        if (!result) {return `Run ${id} is ${String(res.status ?? "running")}.`;}
        return formatParse(result) + formatCredits(result);
      })
  );

  server.registerTool(
    "web_map",
    {
      title: "Map a site",
      description: "List the URLs on a website (sitemap, robots and links). Use before scraping to pick the right pages.",
      inputSchema: {
        url: z.string().url(),
        search: z.string().optional().describe("Only URLs matching this text"),
        limit: z.number().int().min(1).max(5000).optional(),
      },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    ({ url, search, limit }) =>
      run(async () => {
        const res = await client.map({ url, search, limit });
        return formatMap(res) + formatCredits(res);
      })
  );

  server.registerTool(
    "web_crawl",
    {
      title: "Crawl a site",
      description: "Read several pages starting from a URL and return each as markdown. Capped at 25 pages.",
      inputSchema: { url: z.string().url(), max_pages: z.number().int().min(1).max(25).optional().describe("Default 5") },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    ({ url, max_pages }) =>
      run(async () => {
        const res = await client.crawl({ url, maxPages: max_pages });
        return formatCrawl(res) + formatCredits(res);
      })
  );

  server.registerTool(
    "web_extract",
    {
      title: "Extract structured data",
      description: "Pull structured JSON from one URL. Describe what you want with `prompt`, or pass a JSON `schema`.",
      inputSchema: {
        url: z.string().url(),
        prompt: z.string().optional(),
        schema: z.record(z.string(), z.any()).optional().describe("JSON Schema for the output"),
      },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    ({ url, prompt, schema }) =>
      run(async () => {
        const res = await client.extract({ url, prompt, schema });
        return JSON.stringify(res.data ?? res, null, 2) + formatCredits(res);
      })
  );

  server.registerTool(
    "web_rerank",
    {
      title: "Rerank documents",
      description: "Order your own documents by relevance to a query. Returns the best matches first.",
      inputSchema: {
        query: z.string().min(1),
        documents: z.array(z.string()).min(1).max(200),
        top_k: z.number().int().min(1).optional(),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    ({ query, documents, top_k }) =>
      run(async () => {
        const res = await client.rerank({ query, documents, topK: top_k });
        const items = Array.isArray(res.results) ? res.results : Array.isArray(res.data) ? res.data : [];
        const lines = items.map((r, i) => {
          const o = (r ?? {}) as Record<string, unknown>;
          const text = String(o.description ?? o.markdown ?? o.title ?? "").slice(0, 200);
          const score = typeof o.score === "number" ? ` [${o.score.toFixed(3)}]` : "";
          return `${i + 1}.${score} ${text}`;
        });
        return (lines.length ? lines.join("\n") : JSON.stringify(res, null, 2)) + formatCredits(res);
      })
  );

  server.registerTool(
    "search_categories",
    {
      title: "Search categories",
      description: "List the search categories, subcategories and filters web_search supports.",
      inputSchema: {},
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    () => run(async () => JSON.stringify(await client.categories(), null, 2))
  );

  return server;
}

/** Back-compat alias used by the stdio binary. */
export const createServer = createWebcrawlMcpServer;
