/** Catalog and copy for free SEO tool pages. */

export type ToolFaq = { question: string; answer: string };

export type ToolDef = {
  slug: string;
  href: string;
  title: string;
  shortTitle: string;
  /** Primary search intent phrase for H1 / meta. */
  intent: string;
  description: string;
  blurb: string;
  endpoint: string;
  faqs: ToolFaq[];
};

export const TOOLS: ToolDef[] = [
  {
    slug: "agent-readiness-checker",
    href: "/tools/agent-readiness-checker",
    title: "Agent Readiness Checker",
    shortTitle: "Agent readiness checker",
    intent: "agent readiness checker",
    description:
      "Test any public website for AI agent readiness across robots.txt, Content Signals, llms.txt, Markdown negotiation, MCP, A2A, WebMCP, and DNS-AID.",
    blurb: "Audit any domain's AI agent readiness level and protocol checks for free.",
    endpoint: "POST /api/tools/agent-readiness",
    faqs: [
      {
        question: "What does the Agent Readiness Checker test?",
        answer:
          "It scans a public domain across five categories: Discoverability (robots.txt, sitemap, Link headers, DNS-AID), Content Accessibility (Markdown for Agents, Search), Bot Access Control (AI crawler rules, Content Signals, Web Bot Auth), Discovery (API Catalog, OAuth, Auth.md, MCP Server Card, A2A Agent Card, Agent Skills, WebMCP), and Commerce protocols.",
      },
      {
        question: "How are the readiness levels scored?",
        answer:
          "Sites are graded on the Cloudflare Is It Agent Ready rubric from Level 0 to Level 5 (such as Bot-Aware, Agent-Readable, and Agent-Native), showing which checks pass, fail, or are neutral, plus actionable next-level requirements.",
      },
      {
        question: "How does Webcrawl help improve my agent readiness score?",
        answer:
          "Webcrawl turns any site into clean Markdown for agents, builds llms.txt indexes, and exposes a hosted MCP server so agents can search, scrape, and crawl your content without custom glue.",
      },
      {
        question: "Is there a rate limit on the free checker?",
        answer:
          "Yes. To keep the free tool fast and fair, scans are capped per IP and browser session. Create a free Webcrawl account for 1,000 monthly credits to scrape, map, and crawl via API or MCP.",
      },
    ],
  },
  {
    slug: "html-to-markdown",
    href: "/tools/html-to-markdown",
    title: "HTML to Markdown converter",
    shortTitle: "HTML to Markdown",
    intent: "html to markdown converter",
    description:
      "Convert HTML to clean Markdown in your browser with Turndown GFM. No server upload, instant preview, copy or download the result.",
    blurb: "Paste HTML, get Markdown in the browser. Free, instant, no upload.",
    endpoint: "Browser only (Turndown + GFM)",
    faqs: [
      {
        question: "Does this HTML to Markdown converter upload my HTML?",
        answer:
          "No. All conversion runs in your browser with Turndown and GFM plugins. Nothing leaves your machine.",
      },
      {
        question: "What HTML tags are converted?",
        answer:
          "Turndown converts headings, paragraphs, lists, links, images, code blocks, tables, and more to Markdown. GFM adds strikethrough and task lists. See /glossary/html-to-markdown for what we keep and strip.",
      },
      {
        question: "Can I convert a URL to Markdown?",
        answer:
          "Yes. Use /tools/website-to-markdown for URL input, which calls our scrape API and handles JavaScript rendering. This HTML tool is for raw HTML you already have.",
      },
      {
        question: "Is there an API for HTML to Markdown?",
        answer:
          "Yes. POST /v1/scrape accepts URLs or raw HTML in the request body. For the full API guide see /url-to-markdown and /docs/scrape. Looking for a Jina Reader alternative for URL to markdown? See /alternatives/jina-reader.",
      },
    ],
  },
  {
    slug: "website-to-markdown",
    href: "/tools/website-to-markdown",
    title: "Website to Markdown converter",
    shortTitle: "Website to Markdown",
    intent: "website to markdown converter",
    description:
      "Convert any public URL to clean Markdown for LLMs. Free preview via Webcrawl scrape, with copy, download, size comparison, curl and MCP snippets.",
    blurb: "Paste a URL, get LLM-ready Markdown from our scrape API.",
    endpoint: "POST /v1/scrape",
    faqs: [
      {
        question: "Is this website to Markdown converter free?",
        answer:
          "Yes for a capped daily preview on this page. Create a free Webcrawl account for 1,000 credits a month, or self-host the MIT engine.",
      },
      {
        question: "What does Webcrawl return?",
        answer:
          "Clean page Markdown from POST /v1/scrape, plus a title when available. The free tool shows a preview and HTML vs Markdown size when the upstream response includes enough data.",
      },
      {
        question: "Can I use this from an agent?",
        answer:
          "Yes. Point your MCP client at https://webcrawl.app/mcp, run npx @webcrawl/mcp with WEBCRAWL_API_KEY, or call POST /v1/scrape with your API key. For the full URL to Markdown API guide see /url-to-markdown. For what HTML to Markdown keeps and strips, see /glossary/html-to-markdown.",
      },
      {
        question: "Do you claim JavaScript rendering or anti-bot bypass here?",
        answer:
          "No. This free tool converts publicly reachable pages to Markdown through our scrape path. For tougher sites, sign up and use the full hosted API or self-host.",
      },
    ],
  },
  {
    slug: "llms-txt-generator",
    href: "/tools/llms-txt-generator",
    title: "llms.txt generator",
    shortTitle: "llms.txt generator",
    intent: "llms.txt generator",
    description:
      "Generate llms.txt and llms-full.txt for a site: map URLs, scrape titles, and build agent-readable indexes. Free preview with Webcrawl map and scrape.",
    blurb: "Map a site, scrape titles, and build llms.txt plus llms-full.txt.",
    endpoint: "POST /v1/map + POST /v1/scrape",
    faqs: [
      {
        question: "What is llms.txt?",
        answer:
          "llms.txt is a proposed convention for a Markdown index that helps language models find the important pages on a site. See /glossary/llms-txt and our own /llms.txt.",
      },
      {
        question: "How does this generator work?",
        answer:
          "We call /v1/map to discover URLs, scrape a small set of pages for titles, then assemble a short llms.txt and a longer llms-full.txt preview.",
      },
      {
        question: "Is the free generator capped?",
        answer:
          "Yes. URL discovery and title scrapes are limited per IP and by a daily global budget. Sign up for 1,000 free credits a month for larger jobs.",
      },
    ],
  },
  {
    slug: "website-url-extractor",
    href: "/tools/website-url-extractor",
    title: "Find All URLs on a Website (Free URL Extractor)",
    shortTitle: "URL extractor",
    intent: "find all urls on a website",
    description:
      "Free tool to find all URLs on a website. Get every public URL as a table or CSV, then automate with POST /v1/map and MCP web_map for agents.",
    blurb:
      "Find all URLs on a website with POST /v1/map. Preview the public URL list as a table, download CSV, then reuse the same map call from curl or MCP.",
    endpoint: "POST /v1/map",
    faqs: [
      {
        question: "How do I find all URLs on a website?",
        answer:
          "Check /sitemap.xml and any sitemap index files, read Sitemap lines in robots.txt, or call Webcrawl map (this free tool, POST /v1/map, or MCP web_map) for a fast public URL list. Use POST /v1/crawl when you also need page bodies.",
      },
      {
        question: "How do I get all page URLs from a website?",
        answer:
          "Paste a public start URL above. We call POST /v1/map to discover reachable pages and show them in a table you can download as CSV. For production, use the same map endpoint or the web_map MCP tool with your API key.",
      },
      {
        question: "Can I export all URLs to CSV?",
        answer:
          "Yes. After a successful map run, download the previewed URL list as CSV from this page. With an API key, call POST /v1/map and write the links array to CSV in your own script.",
      },
      {
        question: "What is the difference between map and crawl?",
        answer:
          "Map discovers public URLs without reading every page body. Crawl reads pages and returns content such as Markdown. Map first when you only need the URL list; crawl when you need bodies for many URLs.",
      },
      {
        question: "Does map find pages that are not in the sitemap?",
        answer:
          "Yes when discovery needs it. Map reads sitemaps and robots.txt Sitemap lines when they exist, and can follow the public link graph (including when a sitemap is missing) so orphaned or shallow linked pages can still appear in the list.",
      },
      {
        question: "Can I crawl a website for all URLs via API or MCP?",
        answer:
          "Yes. Call POST /v1/map with curl or @webcrawl/client, or use the web_map tool in @webcrawl/mcp (url required; optional limit and search). Point MCP clients at https://webcrawl.app/mcp or run npx @webcrawl/mcp with WEBCRAWL_API_KEY.",
      },
    ],
  },
  {
    slug: "pdf-to-markdown",
    href: "/tools/pdf-to-markdown",
    title: "PDF to Markdown converter",
    shortTitle: "PDF to Markdown",
    intent: "pdf to markdown converter",
    description:
      "Convert PDF to Markdown in the browser or via API. Upload a file for instant browser conversion with PDF.js, or paste a URL for server-side parsing.",
    blurb: "Upload a PDF for instant browser conversion, or parse a URL with our API.",
    endpoint: "Browser (PDF.js) + POST /v1/parse",
    faqs: [
      {
        question: "Does the browser upload send my PDF to a server?",
        answer:
          "No. Browser uploads are converted locally with PDF.js and Turndown. Only the API path sends PDFs to our server.",
      },
      {
        question: "What is the difference between browser and API conversion?",
        answer:
          "Browser conversion is instant and free but limited to text PDFs. The API path supports scanned PDFs with OCR, extracts tables, and handles larger files. Sign up for 1,000 free API credits a month.",
      },
      {
        question: "Can I use this from an agent?",
        answer:
          "Yes. POST /v1/parse accepts PDF URLs or multipart uploads. Use curl, @webcrawl/mcp, or the hosted MCP at https://webcrawl.app/mcp.",
      },
      {
        question: "Is the preview limited?",
        answer:
          "Browser conversion has no limit. API preview runs are capped and rate limited. Sign up for full access.",
      },
    ],
  },
  {
    slug: "docx-to-markdown",
    href: "/tools/docx-to-markdown",
    title: "DOCX to Markdown converter",
    shortTitle: "DOCX to Markdown",
    intent: "word to markdown",
    description:
      "Convert Word documents to Markdown in your browser with Mammoth and Turndown. Upload a .docx file, get clean Markdown instantly.",
    blurb: "Upload a .docx file, get Markdown in the browser. Free, instant, no upload to servers.",
    endpoint: "Browser only (Mammoth + Turndown)",
    faqs: [
      {
        question: "Does this upload my Word document to a server?",
        answer:
          "No. All conversion happens in your browser with Mammoth and Turndown. Your file never leaves your machine.",
      },
      {
        question: "What Word features are supported?",
        answer:
          "Mammoth converts headings, paragraphs, lists, tables, bold, italic, links, and images to Markdown. Complex formatting like comments and track changes are skipped.",
      },
      {
        question: "Can I convert older .doc files?",
        answer:
          "This tool supports .docx (Office 2007+). For .doc or other formats, save as .docx first or use the API after signup.",
      },
      {
        question: "Is there an API for Office documents?",
        answer:
          "Yes. POST /v1/parse accepts .docx, .pptx, and .xlsx via multipart upload or URL. Sign up for 1,000 free credits a month.",
      },
      {
        question: "Does this work with Google Docs?",
        answer:
          "Download your Google Doc as .docx (File > Download > Microsoft Word), then upload here. For live URLs, use the API path.",
      },
    ],
  },
  {
    slug: "youtube-transcript",
    href: "/tools/youtube-transcript",
    title: "YouTube transcript to Markdown",
    shortTitle: "YouTube transcript",
    intent: "youtube transcript",
    description:
      "Fetch a YouTube video transcript as Markdown with Webcrawl scrape/parse. Free capped preview when captions are available.",
    blurb: "Pull caption-based YouTube transcripts as Markdown.",
    endpoint: "POST /v1/scrape (YouTube URL)",
    faqs: [
      {
        question: "How do YouTube transcripts work in Webcrawl?",
        answer:
          "When you scrape or parse a YouTube URL, Webcrawl reads available caption tracks and returns timestamped transcript Markdown.",
      },
      {
        question: "What if a video has no captions?",
        answer:
          "Without caption tracks the free tool cannot invent a transcript. Sign up and use media parse flows if you need speech-to-text on uploaded media.",
      },
      {
        question: "Is this free?",
        answer:
          "This page offers a capped preview. Hosted YouTube caption parses use credits on your account after signup.",
      },
    ],
  },
  {
    slug: "sitemap-generator",
    href: "/tools/sitemap-generator",
    title: "XML Sitemap Generator",
    shortTitle: "Sitemap generator",
    intent: "sitemap generator",
    description:
      "Generate a valid sitemap.xml for any public website using Webcrawl /v1/map. Preview URLs, set changefreq and lastmod, and copy or download sitemap.xml.",
    blurb: "Discover public URLs on a site with /v1/map and export a valid sitemap.xml.",
    endpoint: "POST /v1/map",
    faqs: [
      {
        question: "How does this XML sitemap generator work?",
        answer:
          "Enter a public website URL. We call POST /v1/map to discover reachable pages on that domain, then format them into a standard sitemaps.org XML urlset you can copy or download as sitemap.xml.",
      },
      {
        question: "Does the generated sitemap follow the sitemaps.org schema?",
        answer:
          "Yes. Every URL is XML-escaped inside a standard <urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\"> document with optional <lastmod> and <changefreq> tags.",
      },
      {
        question: "How many URLs can the free sitemap generator include?",
        answer:
          "The free preview discovers up to 100 public URLs per run under a per-IP and daily budget. Create a free account for 1,000 credits a month or run /v1/map and /v1/crawl at higher limits.",
      },
      {
        question: "Can I automate sitemap discovery via API or MCP?",
        answer:
          "Yes. Call POST /v1/map with your API key or use the web_map tool in @webcrawl/mcp to fetch URL lists programmatically.",
      },
    ],
  },
  {
    slug: "broken-link-checker",
    href: "/tools/broken-link-checker",
    title: "Broken Link Checker API and Online Tool",
    shortTitle: "Broken link checker",
    intent: "broken link checker api",
    description:
      "Broken link checker API and online tool. Map a site with /v1/map, check 404s and 5xx via /v1/status-batch, or call from Node with @webcrawl/client. CSV export.",
    blurb:
      "Find broken links (404s, 5xx errors) and redirects across a whole public site, online or from your code. Paste a URL to map pages and check statuses, then reuse the same path with POST /v1/map and POST /v1/status-batch from Node, curl, or any API client.",
    endpoint: "POST /v1/map + POST /v1/status-batch",
    faqs: [
      {
        question: "Is there a broken link checker API?",
        answer:
          "Yes. Discover public URLs with POST /v1/map, then check HTTP statuses with POST /v1/status-batch. The free tool on this page uses the same map path and returns CSV you can download.",
      },
      {
        question: "How do I check broken links with npm/Node.js?",
        answer:
          "Install @webcrawl/client, call client.map({ url, limit }) to list pages, then POST the links array to /v1/status-batch with your API key. You can also use curl or any HTTP client in other languages.",
      },
      {
        question: "Can I check broken links on a whole site, not just one page?",
        answer:
          "Yes. Map the origin (or a path) with /v1/map to collect public URLs across the site, then run /v1/status-batch on that list. The free preview checks up to 30 discovered URLs per run.",
      },
      {
        question: "How does the broken link checker find and test URLs?",
        answer:
          "First it discovers public URLs on your site via POST /v1/map, then it checks up to 30 discovered URLs with HEAD (falling back to GET when servers reject HEAD) and reports each HTTP status code.",
      },
      {
        question: "What counts as a broken link or redirect?",
        answer:
          "Status codes 400 and above (such as 404 Not Found or 500 Server Error) and network timeouts are flagged as broken. 3xx responses are listed as redirects with their target location.",
      },
      {
        question: "Is there a URL limit on the free checker?",
        answer:
          "Yes. To keep the free tool fast and fair, each run checks up to 30 discovered URLs per request. Sign up for 1,000 free credits a month to map or status-check larger sites via the API.",
      },
      {
        question: "Is the link checker safe against internal network probing?",
        answer:
          "Yes. Every discovered URL is validated to be a public http(s) host before any request is sent, blocking private IP ranges and localhost.",
      },
    ],
  },
];

export function getTool(slug: string): ToolDef | undefined {
  return TOOLS.find((t) => t.slug === slug);
}

export const TOOLS_HUB = {
  title: "Free web scraping tools",
  description:
    "Free Webcrawl tools for website to Markdown, llms.txt generation, URL extraction, PDF to Markdown, and YouTube transcripts. Same MIT engine as the hosted API.",
  intro:
    "Try high-intent scrapers in the browser, then graduate to the API, CLI, or MCP with 1,000 free credits a month.",
} as const;
