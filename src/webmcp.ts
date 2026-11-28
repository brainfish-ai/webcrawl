export interface WebMcpToolInputSchema {
  type: "object";
  properties: Record<string, { type: string; description: string; enum?: string[] }>;
  required?: string[];
}

export interface WebMcpToolResult {
  content: Array<{ type: "text"; text: string }>;
}

export interface WebMcpTool {
  name: string;
  description: string;
  inputSchema: WebMcpToolInputSchema;
  execute: (args: Record<string, unknown>) => Promise<WebMcpToolResult> | WebMcpToolResult;
}

export interface ModelContextLike {
  registerTool: (tool: WebMcpTool, options?: { signal?: AbortSignal }) => void;
  unregisterTool?: (name: string) => void;
}

export interface NavigatorWithModelContext {
  modelContext?: ModelContextLike;
}

export interface WebMcpRuntimeDeps {
  navigate?: (path: string) => void;
  fetchFn?: typeof fetch;
  origin?: string;
}

const KNOWN_ROUTES: Record<string, string> = {
  home: "/",
  docs: "/docs",
  pricing: "/pricing",
  tools: "/tools",
  scrape: "/scrape",
  crawl: "/crawl",
  map: "/map",
  search: "/search",
  blog: "/blog",
  app: "/app",
  auth: "/auth.md",
};

function textResult(text: string): WebMcpToolResult {
  return { content: [{ type: "text", text }] };
}

export function buildWebMcpTools(deps: WebMcpRuntimeDeps = {}): WebMcpTool[] {
  const fetchImpl = deps.fetchFn ?? ((...args: Parameters<typeof fetch>) => fetch(...args));
  const origin =
    deps.origin ?? (typeof window !== "undefined" ? window.location.origin : "https://webcrawl.app");
  const navigateImpl =
    deps.navigate ??
    ((path: string) => {
      if (typeof window !== "undefined") {
        window.location.assign(path);
      }
    });

  return [
    {
      name: "webcrawl_navigate",
      description:
        "Navigate to a Webcrawl page such as docs, pricing, free tools, scrape, crawl, map, search, blog, or dashboard.",
      inputSchema: {
        type: "object",
        properties: {
          page: {
            type: "string",
            description: "Target section or path (e.g. docs, pricing, tools, scrape, /docs/quickstart).",
          },
        },
        required: ["page"],
      },
      execute: async (args) => {
        const raw = typeof args.page === "string" ? args.page.trim() : "";
        if (!raw) {
          return textResult("Missing required parameter: page");
        }
        const target = KNOWN_ROUTES[raw.toLowerCase()] ?? (raw.startsWith("/") ? raw : `/${raw}`);
        navigateImpl(target);
        return textResult(`Navigated to ${target}`);
      },
    },
    {
      name: "webcrawl_get_page_markdown",
      description:
        "Retrieve the clean Markdown representation of any Webcrawl page (including /docs, /pricing, /auth.md, or /).",
      inputSchema: {
        type: "object",
        properties: {
          path: {
            type: "string",
            description: "Site-relative path to fetch as Markdown, e.g. /docs or /pricing.",
          },
        },
        required: ["path"],
      },
      execute: async (args) => {
        const rawPath = typeof args.path === "string" ? args.path.trim() : "/";
        const path = rawPath.startsWith("/") ? rawPath : `/${rawPath}`;
        const url = new URL(path, origin).toString();
        const res = await fetchImpl(url, {
          headers: { Accept: "text/markdown, text/plain;q=0.9" },
        });
        if (!res.ok) {
          return textResult(`Failed to fetch ${path}: HTTP ${res.status}`);
        }
        const body = await res.text();
        return textResult(body);
      },
    },
    {
      name: "webcrawl_search_tools_and_docs",
      description:
        "Search Webcrawl documentation topics, API endpoints, and free developer tools by keyword.",
      inputSchema: {
        type: "object",
        properties: {
          query: {
            type: "string",
            description: "Keyword to search for (e.g. scrape, crawl, mcp, markdown, pricing, oauth).",
          },
        },
        required: ["query"],
      },
      execute: async (args) => {
        const query = (typeof args.query === "string" ? args.query : "").trim().toLowerCase();
        const catalog = [
          { title: "Scrape API", path: "/docs", summary: "Extract clean Markdown/HTML/JSON from any URL via POST /api/v1/scrape." },
          { title: "Crawl API", path: "/crawl", summary: "Crawl entire websites asynchronously via POST /api/v1/crawl." },
          { title: "Map API", path: "/map", summary: "Discover all URLs on a domain via POST /api/v1/map." },
          { title: "Search API", path: "/search", summary: "Web search with full Markdown content extraction via POST /api/v1/search." },
          { title: "MCP Server", path: "/.well-known/mcp/server-card.json", summary: "Streamable HTTP MCP server at /mcp with webcrawl tools." },
          { title: "Agent Authentication", path: "/auth.md", summary: "API key, Bearer token, and OAuth 2.1 registration instructions for agents." },
          { title: "Free Web Tools", path: "/tools", summary: "HTML/PDF/DOCX to Markdown, sitemap generator, and URL extractor." },
          { title: "Pricing", path: "/pricing", summary: "Plans, credit usage, and rate limits." },
        ];
        const matches = query
          ? catalog.filter(
              (item) =>
                item.title.toLowerCase().includes(query) ||
                item.summary.toLowerCase().includes(query) ||
                item.path.toLowerCase().includes(query)
            )
          : catalog;
        return textResult(JSON.stringify(matches, null, 2));
      },
    },
  ];
}

export function registerWebMcpTools(
  nav: NavigatorWithModelContext | undefined,
  deps: WebMcpRuntimeDeps = {}
): () => void {
  const modelContext = nav?.modelContext;
  if (!modelContext || typeof modelContext.registerTool !== "function") {
    return () => {};
  }

  const controller = new AbortController();
  const tools = buildWebMcpTools(deps);

  for (const tool of tools) {
    modelContext.registerTool(tool, { signal: controller.signal });
  }

  return () => {
    controller.abort();
  };
}
