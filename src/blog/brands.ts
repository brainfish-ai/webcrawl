import {
  siAnthropic,
  siClaude,
  siCloudflare,
  siCursor,
  siGithub,
  siGithubcopilot,
  siGoogle,
  siLangchain,
  siMarkdown,
  siMintlify,
  siModelcontextprotocol,
  siPerplexity,
  siPython,
  siShopify,
  siVercel,
  siWindsurf,
  siZyte,
  type SimpleIcon,
} from "simple-icons";

export type BrandDef = {
  key: string;
  name: string;
  url: string;
  icon?: SimpleIcon;
  /** Official logo asset served from /public (used when Simple Icons has no entry). */
  logo?: string;
  monogram?: string;
  accent?: string;
};

export const BRANDS: Record<string, BrandDef> = {
  webcrawl: {
    key: "webcrawl",
    name: "Webcrawl",
    url: "https://webcrawl.app",
    monogram: "W",
    accent: "#4d7c0f",
  },
  firecrawl: {
    key: "firecrawl",
    name: "Firecrawl",
    url: "https://firecrawl.dev",
    logo: "/blog/brands/firecrawl.png",
    monogram: "FC",
    accent: "#ff4d00",
  },
  apify: {
    key: "apify",
    name: "Apify",
    url: "https://apify.com",
    logo: "/blog/brands/apify.svg",
    monogram: "AP",
    accent: "#00a7e1",
  },
  tavily: {
    key: "tavily",
    name: "Tavily",
    url: "https://tavily.com",
    logo: "/blog/brands/tavily.svg",
    monogram: "TV",
    accent: "#2563eb",
  },
  serpapi: {
    key: "serpapi",
    name: "SerpAPI",
    url: "https://serpapi.com",
    monogram: "SP",
    accent: "#456ced",
  },
  brave: {
    key: "brave",
    name: "Brave Search API",
    url: "https://brave.com/search/api/",
    monogram: "BR",
    accent: "#fb542b",
  },
  exa: {
    key: "exa",
    name: "Exa",
    url: "https://exa.ai",
    logo: "/blog/brands/exa.png",
    monogram: "EX",
    accent: "#1f40ff",
  },
  jina: {
    key: "jina",
    name: "Jina Reader",
    url: "https://jina.ai/reader",
    logo: "/blog/brands/jina.png",
    monogram: "JN",
    accent: "#009191",
  },
  crawl4ai: {
    key: "crawl4ai",
    name: "Crawl4AI",
    url: "https://crawl4ai.com",
    logo: "/blog/brands/crawl4ai.png",
    monogram: "C4",
    accent: "#0d9488",
  },
  scrapingbee: {
    key: "scrapingbee",
    name: "ScrapingBee",
    url: "https://scrapingbee.com",
    logo: "/blog/brands/scrapingbee.svg",
    monogram: "SB",
    accent: "#d97706",
  },
  scrapling: {
    key: "scrapling",
    name: "Scrapling",
    url: "https://github.com/D4Vinci/Scrapling",
    monogram: "SL",
    accent: "#4338ca",
  },
  anthropic: {
    key: "anthropic",
    name: "Anthropic",
    url: "https://anthropic.com",
    icon: siAnthropic,
  },
  claude: {
    key: "claude",
    name: "Claude",
    url: "https://claude.ai",
    icon: siClaude,
  },
  cursor: {
    key: "cursor",
    name: "Cursor",
    url: "https://cursor.com",
    icon: siCursor,
  },
  openai: {
    key: "openai",
    name: "OpenAI",
    url: "https://openai.com",
    logo: "/blog/brands/openai.svg",
    monogram: "OA",
    accent: "#10a37f",
  },
  perplexity: {
    key: "perplexity",
    name: "Perplexity",
    url: "https://perplexity.ai",
    icon: siPerplexity,
  },
  vercel: {
    key: "vercel",
    name: "Vercel",
    url: "https://vercel.com",
    icon: siVercel,
  },
  github: {
    key: "github",
    name: "GitHub",
    url: "https://github.com",
    icon: siGithub,
  },
  cloudflare: {
    key: "cloudflare",
    name: "Cloudflare",
    url: "https://cloudflare.com",
    icon: siCloudflare,
  },
  google: {
    key: "google",
    name: "Google",
    url: "https://google.com",
    icon: siGoogle,
  },
  langchain: {
    key: "langchain",
    name: "LangChain",
    url: "https://langchain.com",
    icon: siLangchain,
  },
  mintlify: {
    key: "mintlify",
    name: "Mintlify",
    url: "https://mintlify.com",
    icon: siMintlify,
  },
  markdown: {
    key: "markdown",
    name: "Markdown",
    url: "https://commonmark.org",
    icon: siMarkdown,
  },
  mcp: {
    key: "mcp",
    name: "Model Context Protocol",
    url: "https://modelcontextprotocol.io",
    icon: siModelcontextprotocol,
  },
  python: {
    key: "python",
    name: "Python",
    url: "https://python.org",
    icon: siPython,
  },
  windsurf: {
    key: "windsurf",
    name: "Windsurf",
    url: "https://windsurf.com",
    icon: siWindsurf,
  },
  copilot: {
    key: "copilot",
    name: "GitHub Copilot",
    url: "https://github.com/features/copilot",
    icon: siGithubcopilot,
  },
  zyte: {
    key: "zyte",
    name: "Zyte",
    url: "https://zyte.com",
    icon: siZyte,
  },
  brightdata: {
    key: "brightdata",
    name: "Bright Data",
    url: "https://brightdata.com",
    logo: "/blog/brands/brightdata.png",
    monogram: "BD",
    accent: "#3d7ffc",
  },
  shopify: {
    key: "shopify",
    name: "Shopify",
    url: "https://shopify.com",
    icon: siShopify,
  },
};

const ALIASES: Record<string, string> = {
  "jina reader": "jina",
  "github copilot": "copilot",
  "model context protocol": "mcp",
  "webcrawl mcp": "webcrawl",
  "firecrawl mcp": "firecrawl",
  "apify mcp": "apify",
  "bright data": "brightdata",
  "bright data mcp": "brightdata",
  "claude code": "anthropic",
  claude: "anthropic",
  chatgpt: "openai",
};

export function resolveBrand(input: string): BrandDef | null {
  const norm = input.trim().toLowerCase();
  if (!norm) return null;
  if (BRANDS[norm]) return BRANDS[norm];
  const alias = ALIASES[norm];
  if (alias && BRANDS[alias]) return BRANDS[alias];
  return null;
}

/** Match a shortlist H3 such as `1. Firecrawl (open-core)` or `Webcrawl MCP`. */
export function findBrandInHeading(headingText: string): BrandDef | null {
  const clean = headingText.replace(/^\d+\.\s*/, "").replace(/\s*\([^)]*\)\s*$/, "").trim();
  const direct = resolveBrand(clean);
  if (direct) return direct;
  const firstWord = clean.split(/[\s:/-]+/)[0] ?? "";
  return resolveBrand(firstWord);
}
