/** Glossary terms for SEO definition pages. */

export type GlossaryTerm = {
  slug: string;
  href: string;
  term: string;
  title: string;
  description: string;
  /** Plain definition copy (no em dashes). Target ~150–700 words. */
  body: string;
  exampleTitle: string;
  example: string;
  related: { term: string; href: string }[];
};

export const GLOSSARY: GlossaryTerm[] = [
  {
    slug: "llms-txt",
    href: "/glossary/llms-txt",
    term: "llms.txt",
    title: "What is llms.txt?",
    description:
      "llms.txt is a Markdown index that helps language models and agents find the important pages on a website. Learn the format and see Webcrawl examples.",
    body: `llms.txt is a proposed convention for publishing a concise, Markdown-formatted index of a website for large language models and AI agents. The file usually lives at the site root (for example https://example.com/llms.txt) and lists the pages that matter most: product docs, API references, pricing, policy pages, and other high-signal URLs.

Unlike robots.txt, which tells crawlers what they may fetch, llms.txt is written for readers that want orientation. A short llms.txt often contains a one-line site summary and a curated link list. A longer companion file, commonly named llms-full.txt, expands those entries with more context so an agent can cite the right page without scraping the entire domain first.

Teams adopt llms.txt when agents keep missing the canonical docs, confusing marketing pages with API references, or burning crawl credits on low-value URLs. Publishing an explicit index is cheaper than hoping a general crawl ranks pages the way humans would. Webcrawl publishes our own index at /llms.txt and /llms-full.txt, and the free llms.txt generator can draft both files from a public site map.

The format is intentionally simple Markdown rather than a new binary protocol. That makes the file easy to review in git, serve as a static asset, and open in any editor. You can generate a first draft with Webcrawl map plus a few scrapes for titles, then edit the list by hand so agents see the same information architecture you would give a new teammate.`,
    exampleTitle: "Minimal llms.txt",
    example: `# Example Corp

> Example Corp builds billing APIs for developers.

## Docs

- [Getting started](https://example.com/docs): Install and first request
- [API reference](https://example.com/docs/api): Endpoints and auth
- [Pricing](https://example.com/pricing): Plans and credits`,
    related: [
      { term: "llms.txt generator", href: "/tools/llms-txt-generator" },
      { term: "LLM-ready Markdown", href: "/glossary/llm-ready-markdown" },
      { term: "robots.txt", href: "/glossary/robots-txt" },
      { term: "Documentation ingestion", href: "/use-cases/documentation-ingestion" },
    ],
  },
  {
    slug: "web-crawling-vs-web-scraping",
    href: "/glossary/web-crawling-vs-web-scraping",
    term: "Web crawling vs web scraping",
    title: "Web crawling vs web scraping",
    description:
      "Crawling discovers and walks many URLs; scraping extracts content from a page. How Webcrawl splits map, crawl, and scrape for agents.",
    body: `Web crawling and web scraping are related but not the same job. Crawling is the process of discovering URLs and walking a site (or a set of sites) according to rules: start URL, depth, path filters, and budgets. Scraping is the act of fetching a specific URL and turning the response into structured or cleaned content such as Markdown, JSON fields, or links.

In practice, products blur the words because agents usually need both. You crawl (or map) to learn which pages exist, then scrape the ones that matter. A sitemap-style map may list URLs without reading every body. A crawl reads many pages in sequence. A single scrape targets one URL you already know.

Why the distinction matters for AI stacks: discovery without extraction wastes less money when you only need a URL list; extraction without discovery fails when you do not know the right paths. Webcrawl exposes both shapes explicitly. POST /v1/map discovers links. POST /v1/crawl reads multiple pages from a start URL. POST /v1/scrape fetches one URL as clean Markdown (and related parse paths handle PDFs and captioned YouTube URLs). Search finds pages across the public web before you scrape them.

If you are comparing vendors, ask whether “crawl” means URL discovery, multi-page fetch, browser automation, or all three. Clear endpoint names keep credit estimates honest and make MCP tool calls easier for agents to choose correctly.`,
    exampleTitle: "Typical agent sequence",
    example: `# 1) Discover
curl -s -X POST https://webcrawl.app/v1/map -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" -d '{"url":"https://example.com"}'

# 2) Scrape one page
curl -s -X POST https://webcrawl.app/v1/scrape -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" -d '{"url":"https://example.com/docs"}'`,
    related: [
      { term: "Web crawling", href: "/glossary/web-crawling" },
      { term: "Web scraping", href: "/glossary/web-scraping" },
      { term: "URL extractor", href: "/tools/website-url-extractor" },
      { term: "MCP server", href: "/glossary/mcp-server" },
    ],
  },
  {
    slug: "mcp-server",
    href: "/glossary/mcp-server",
    term: "MCP server",
    title: "What is an MCP server?",
    description:
      "An MCP server exposes tools and resources to AI clients over the Model Context Protocol. How Webcrawl MCP works hosted and locally.",
    body: `MCP stands for Model Context Protocol. An MCP server is a process (or HTTP endpoint) that advertises tools and resources an AI client can call during a conversation. Instead of pasting API docs into a prompt, the client discovers operations such as scrape URL or search the web and invokes them with structured arguments.

For web access, an MCP server is often the difference between an agent that guesses from training data and one that can fetch a live page. Clients like Claude Code, Cursor, Codex, and other MCP-capable apps can attach servers. The server handles auth, validation, and the underlying HTTP calls to your API so the model never needs raw curl in the system prompt.

A useful MCP server for scraping exposes clear verbs that match product endpoints: search, scrape, crawl, map, extract, and related helpers. Vague tools that only say “browse” force the model to guess parameters. Named tools with typed inputs make retries and logging easier for developers who review agent traces later.

Webcrawl ships MCP in two ways. Hosted MCP lives at https://webcrawl.app/mcp and is meant for interactive sign-in from supported clients. Local MCP runs with npx -y @webcrawl/mcp and typically uses WEBCRAWL_API_KEY against the hosted API or your self-hosted base URL. The webcrawl CLI setup command can register those configs for Claude, Cursor, Codex, Gemini, and Windsurf so you do not hand-edit JSON unless you want to.

Hosted and local MCP should call the same engine behavior. That matters when you prototype on the free hosted tier (1,000 credits a month) and later self-host the MIT engine from the webcrawl-anything repo. Your agent prompts stay the same; only the transport and auth change.

When you evaluate “MCP for web scraping,” check whether the server is official, whether tools map cleanly to scrape/crawl/search, whether rate limits and pricing are published, and whether you can self-host. Prefer servers that document both a hosted URL and a local npx package. Webcrawl’s engine is MIT licensed; the same tools are available over REST with @webcrawl/client if your runtime does not speak MCP, including LangChain, LlamaIndex, Mastra, CrewAI, Make, and Zapier wrappers you maintain yourself.

MCP is not magic. You still need sensible tool choice, URL allowlists for sensitive environments, and credit budgets. It is the cleanest way to give coding agents live web access without reinventing auth for every IDE.
Choosing MCP over raw REST is mostly about ergonomics in IDEs and chat clients. MCP discovery means the model sees tool names and JSON schemas without you pasting OpenAPI into every prompt. That reduces tool-calling mistakes when an agent must pick between search and scrape. It also centralizes auth: the client holds the MCP connection while your key or interactive login stays with the server process.

Operationally, treat MCP like any other production dependency. Pin package versions when you run local npx @webcrawl/mcp in CI-like agent sandboxes. Prefer hosted MCP for interactive developer laptops where sign-in is fine. Prefer API keys when headless agents run overnight. Log tool arguments (especially URLs) so you can audit what the agent fetched. Combine MCP with credit budgets and backoff when tools return rate-limit errors.

Finally, remember MCP does not replace product judgment. A scrapes-everything agent still wastes money. Pair MCP with map-first workflows, allowlists for sensitive corpuses, and human review when enrichment writes into a CRM. The protocol is the socket; your tool policy is still the product.
`,
    exampleTitle: "Hosted MCP config",
    example: `{
  "mcpServers": {
    "webcrawl": { "url": "https://webcrawl.app/mcp" }
  }
}`,
    related: [
      { term: "Best MCP servers for web scraping", href: "/blog/best-mcp-servers-for-web-scraping" },
      { term: "AI agent web access", href: "/use-cases/ai-agent-web-access" },
      { term: "Cursor integration", href: "/integrations/cursor" },
      { term: "Claude Code integration", href: "/integrations/claude-code" },
      { term: "Rate limiting", href: "/glossary/rate-limiting" },
    ],
  },
  {
    slug: "llm-ready-markdown",
    href: "/glossary/llm-ready-markdown",
    term: "LLM-ready Markdown",
    title: "What is LLM-ready Markdown?",
    description:
      "LLM-ready Markdown is cleaned page text with headings, lists, and links preserved for models. How Webcrawl scrape output is shaped for agents.",
    body: `LLM-ready Markdown is web content converted into Markdown that language models can read without wading through raw HTML, scripts, or layout noise. The goal is not pixel-perfect visual fidelity. The goal is stable headings, paragraphs, lists, tables when present, and links that still point at real URLs.

Agents prefer Markdown because it compresses better than HTML, preserves hierarchy, and matches how many prompts already present documentation. A good converter removes navigation chrome when possible, keeps code fences intact, and avoids dumping every attribute from the DOM into the prompt.

Webcrawl’s scrape path returns Markdown suited for that workflow. Feed a public URL to POST /v1/scrape (or the free website to Markdown tool) and you get text an agent can quote, chunk for RAG, or pass into an extractor. Related parse endpoints turn PDFs and captioned YouTube videos into Markdown as well, so the same downstream chunking logic can handle more than HTML pages.

“LLM-ready” does not mean the model will always answer correctly. It means the input is shaped for reasoning: fewer tokens wasted on boilerplate, clearer section boundaries, and links you can crawl next. Pair Markdown scrape output with map/crawl for coverage, and with extract when you need strict JSON fields instead of prose.`,
    exampleTitle: "Scrape to Markdown",
    example: `curl -s -X POST https://webcrawl.app/v1/scrape \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"url":"https://example.com/docs"}'`,
    related: [
      { term: "HTML to Markdown", href: "/glossary/html-to-markdown" },
      { term: "Website to Markdown", href: "/tools/website-to-markdown" },
      { term: "PDF to Markdown", href: "/tools/pdf-to-markdown" },
      { term: "RAG knowledge base", href: "/use-cases/rag-knowledge-base" },
    ],
  },
  {
    slug: "web-crawling",
    href: "/glossary/web-crawling",
    term: "Web crawling",
    title: "What is web crawling?",
    description:
      "Web crawling discovers and walks URLs across a site or the public web under budgets and rules. How Webcrawl map and crawl fit agent workflows.",
    body: `Web crawling is the practice of discovering URLs and visiting them according to rules. A crawler starts from one or more seed URLs, follows links (or sitemap entries), and keeps going until it hits depth limits, path filters, page budgets, or stop conditions you define. Search engines made crawling famous, but product teams now crawl docs sites, changelogs, and knowledge bases so agents and RAG pipelines stay current.

Crawling is about coverage and discovery. It answers “which pages exist?” and “which of those should we read?” It is not the same as scraping. Scraping focuses on extracting clean content from a URL you already chose. Many systems combine both: crawl or map to build a URL list, then scrape the subset that matters.

Classic crawlers track a frontier queue, normalize URLs, avoid loops, and respect robots.txt and crawl-delay guidance when configured to. Agent-oriented crawlers add budgets that map to credits or wall-clock time, because an unbounded crawl is an unbounded bill. They also prefer outputs models can use: Markdown bodies, link graphs, and structured extracts instead of raw HTML dumps.

Webcrawl splits discovery shapes so you can spend credits intentionally. POST /v1/map returns links from a start URL (a sitemap-style discovery pass). POST /v1/crawl reads multiple pages from a start URL when you want bodies, not just URLs. POST /v1/search finds pages across the public web before you decide what to crawl. Agents calling MCP tools can pick map vs crawl vs scrape based on the job instead of pretending one verb does everything.

Good crawl design starts narrow. Map a docs origin, filter to /docs and /changelog, then crawl or scrape that shortlist. Pair crawls with monitors when you only need to know that a known URL changed. For documentation ingestion and RAG knowledge bases, crawling without a filter list is usually the expensive path; discovery first keeps Markdown quality and cost predictable.

When vendors say “crawl,” ask whether they mean URL listing, multi-page fetch, browser sessions, or all three. Clear names make MCP tool choice and credit estimates honest for agent builders.
Crawl policies are where products win or lose trust. Decide maximum pages, path prefixes, and whether query strings are distinct URLs. Normalize trailing slashes and http vs https so the frontier does not explode. Deduplicate by canonical URL when the site advertises one. Store content hashes if you will re-crawl later so unchanged pages do not thrash your vector index.

Agents change the crawl brief mid-flight. A human might say “only API reference pages” after seeing the first map. That is why exposing map as a separate step helps: the agent can show a URL list, get confirmation, then crawl. Fully autonomous crawls should still hard-cap page counts in code, not only in the prompt.

Compliance and etiquette belong in the same checklist as technical limits. Read robots.txt and site terms for targets you automate against. Space out requests. Identify your client honestly via User-Agent where you control it. Prefer official APIs or dumps when a vendor offers them for bulk docs. Webcrawl’s creditSchedule makes the economic side visible; your policy layer makes the social side visible.

For competitor monitoring and documentation ingestion, crawling is a means to an up-to-date corpus, not an end in itself. Schedule crawls, monitor hot pages more frequently, and keep Markdown in version control or object storage your RAG stack already understands.
`,
    exampleTitle: "Map a docs site",
    example: `curl -s -X POST https://webcrawl.app/v1/map \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"url":"https://example.com/docs"}'`,
    related: [
      { term: "Web scraping", href: "/glossary/web-scraping" },
      { term: "Web crawling vs scraping", href: "/glossary/web-crawling-vs-web-scraping" },
      { term: "Sitemap", href: "/glossary/sitemap" },
      { term: "robots.txt", href: "/glossary/robots-txt" },
      { term: "URL extractor", href: "/tools/website-url-extractor" },
      { term: "Documentation ingestion", href: "/use-cases/documentation-ingestion" },
    ],
  },
  {
    slug: "web-scraping",
    href: "/glossary/web-scraping",
    term: "Web scraping",
    title: "What is web scraping?",
    description:
      "Web scraping fetches a page and extracts usable content such as Markdown or JSON fields. How Webcrawl scrape and extract serve agents and apps.",
    body: `Web scraping is fetching a specific URL and turning the response into usable data. That data might be cleaned Markdown for a language model, JSON fields for a CRM, a list of outbound links, or a content hash for change detection. Scraping assumes you already know the URL (or just found it via search or crawl).

People say “scraper” for everything from a weekend Python script to a hosted API. The shared idea is extraction: remove the noise, keep the signal. For AI agents, the signal is usually prose with headings, tables, and links intact. For automation, the signal is often a price, stock flag, or changelog entry that should land in a schema.

Scraping differs from crawling. A crawl walks many URLs. A scrape focuses on one (or a small set) with a clear output shape. It also differs from browser automation jobs that click through flows; many public pages scrape cleanly without a full interactive session. Start with a simple fetch and extract path before you spend browser minutes.

Webcrawl’s scrape surface is POST /v1/scrape, which returns LLM-friendly Markdown for a URL. When you need structured fields, POST /v1/extract accepts a prompt or schema. Related parse endpoints convert PDFs and captioned YouTube URLs into Markdown so the same downstream chunking can handle more than HTML. Free tools such as website to Markdown expose the same idea with rate limits for quick trials.

Responsible scraping respects site terms, robots.txt where you choose to honor it, and rate limits that keep both sides healthy. Prefer caching and monitors when you re-read the same URL on a schedule. Prefer map or search when you do not yet know which URL to scrape.

If you are shopping APIs for LLMs, ask whether “scrape” returns Markdown, HTML, screenshots, or structured JSON, and whether credits are published per page. Webcrawl publishes creditSchedule on /health and documents REST, CLI, MCP, and @webcrawl/client paths so agents and humans call the same engine.
Scraping quality shows up in evaluation, not in marketing screenshots. Compare Markdown from two vendors on the same docs URL: Are headings intact? Did the converter swallow the code sample? Are links absolute? Small differences become retrieval failures when chunkers split on heading levels that disappeared.

Auth and targeting matter. Public marketing pages are the easy case. Logged-in app pages, paywalled articles, and personalized dashboards need explicit product support and clear policy. Webcrawl’s hosted scrape path is aimed at public URLs your API key is allowed to fetch. Keep secrets in server environments; never ship keys inside browser-side agent demos.

Structured extraction sits beside scraping. Markdown is ideal for narrative understanding. JSON fields are ideal for lead enrichment and price checks. Use extract when you would otherwise ask a model to regex the Markdown every time. Use scrape when an agent must quote or summarize. Many pipelines do both: scrape for the audit trail, extract for the database columns.

Failure modes deserve first-class handling. Timeouts, blocked fetches, and empty Markdown should surface as tool errors with status codes, not silent empty strings. Agents can then retry with a different URL from search results. Credits should only move when work actually happened, which is why publishing creditSchedule next to OpenAPI matters for builders.
`,
    exampleTitle: "Scrape one URL",
    example: `curl -s -X POST https://webcrawl.app/v1/scrape \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"url":"https://example.com/pricing"}'`,
    related: [
      { term: "Web crawling", href: "/glossary/web-crawling" },
      { term: "HTML to Markdown", href: "/glossary/html-to-markdown" },
      { term: "LLM-ready Markdown", href: "/glossary/llm-ready-markdown" },
      { term: "Website to Markdown", href: "/tools/website-to-markdown" },
      { term: "Best web scraping APIs for LLMs", href: "/blog/best-web-scraping-apis-for-llms" },
      { term: "Lead enrichment", href: "/use-cases/lead-enrichment" },
    ],
  },
  {
    slug: "headless-browser",
    href: "/glossary/headless-browser",
    term: "Headless browser",
    title: "What is a headless browser?",
    description:
      "A headless browser is a real browser engine without a visible window, used to load pages and run page scripts for automation and scraping.",
    body: `A headless browser is a full browser engine that runs without showing a window on screen. Programs drive it through an API: open a page, wait for selectors, click, type, take a screenshot, or read the DOM. Chrome, Firefox, and WebKit all ship headless modes used in testing and automation.

Scrapers reach for headless browsers when a simple HTTP GET is not enough: content appears only after client-side rendering, or a flow needs clicks and form fills. The tradeoff is cost and complexity. A browser session uses more CPU, memory, and time than fetching HTML once. For agent workloads, that usually means higher per-page credits or minute-based billing.

Not every “web access for LLMs” job needs a headless browser. Public docs, blogs, and many marketing pages return useful HTML over a normal request. Starting with scrape-to-Markdown keeps latency and spend down. Escalate to browser automation when the page truly requires interaction.

Webcrawl exposes browser-style work through POST /v1/interact for jobs that need automation minutes, while POST /v1/scrape remains the default path for page-to-Markdown. CreditSchedule on /health lists interact pricing separately from scrape, crawl, and map so you can estimate before you build. Agents on MCP should prefer scrape or map tools first, then interact when the task genuinely needs a browser.

If you self-host or write your own stack, headless browsers also show up in end-to-end tests (Playwright, Puppeteer) unrelated to scraping. The same caution applies: use them when the fidelity is worth the overhead. For RAG ingestion and most agent research loops, Markdown from scrape or parse covers the common case.

When comparing vendors, ask whether browser rendering is optional, how it is billed, and whether MCP tools make the distinction obvious. Clear separation between fetch/scrape and interact keeps agents from burning browser minutes on static docs.
Headless browsers shine in quality assurance and complex flows: checkout paths, multi-step forms, screenshots for visual review, and pages that only reveal content after authenticated navigation you control. They are heavier than HTML fetchers because they construct a document, run page scripts, download related assets, and maintain cookies and storage.

Cost models usually reflect that weight. Expect per-minute or per-session pricing rather than a flat “one credit per URL” when a real browser is involved. That is why Webcrawl lists interact separately from scrape in creditSchedule. An agent that opens a browser for every documentation glance will look slow and expensive next to an agent that scrapes Markdown first.

Engineering teams sometimes conflate “headless” with “undetectable.” Those are different problems. Headless means no visible UI. Site access policies, bot management, and terms of use are separate concerns you must respect. Build features that help users automate their own sites and public content they are allowed to read. Do not market scraping as a bypass product.

Practical guidance for AI stacks: default tools to scrape/search/map; expose interact only when the user asks for browser automation; set hard timeouts; capture traces for debugging. Pair with rate limiting so parallel agents cannot spawn unbounded browser fleets. When self-hosting, size CPU and memory for peak concurrent sessions, not for average scrape traffic.
`,
    exampleTitle: "Prefer scrape before interact",
    example: `# Default: Markdown scrape
curl -s -X POST https://webcrawl.app/v1/scrape \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"url":"https://example.com/docs"}'

# Use /v1/interact when the job needs browser automation minutes`,
    related: [
      { term: "Web scraping", href: "/glossary/web-scraping" },
      { term: "Rate limiting", href: "/glossary/rate-limiting" },
      { term: "AI agent web access", href: "/use-cases/ai-agent-web-access" },
      { term: "Price monitoring", href: "/use-cases/price-monitoring" },
    ],
  },
  {
    slug: "robots-txt",
    href: "/glossary/robots-txt",
    term: "robots.txt",
    title: "What is robots.txt?",
    description:
      "robots.txt is a site-root file that suggests which paths crawlers may fetch. How it relates to sitemaps, llms.txt, and responsible scraping.",
    body: `robots.txt is a plain text file published at the site root (https://example.com/robots.txt) that gives crawlers guidance about which paths they should or should not fetch. It uses a simple language of User-agent groups, Allow and Disallow rules, and optional Sitemap directives. It is not an access-control firewall. Anyone can still request a URL over HTTP. It is a convention polite crawlers choose to honor.

Search engines popularized robots.txt. Teams still use it to keep staging paths, infinite calendar URLs, or soft-duplicate filters out of automated crawls. A Sitemap line inside robots.txt points crawlers at XML sitemaps so discovery does not rely only on link following.

For AI agents and scrape APIs, robots.txt is part of responsible design conversations alongside site terms and rate limits. Product teams decide how strictly their crawler honors the file. Regardless of enforcement, reading robots.txt helps you understand which paths the site owner considers off-limits for automated agents.

robots.txt is different from llms.txt. robots.txt talks to crawlers about fetch permission style rules. llms.txt talks to language models about which pages are high signal. A site can publish both: robots.txt to guide crawlers, llms.txt to guide agents toward docs and pricing.

Webcrawl’s map and crawl workflows are built for deliberate URL discovery with budgets. When you design documentation ingestion, start with map on the docs origin, respect the site’s published rules and terms, and keep request rates reasonable. Pair discovery with scrape only for URLs you intend to store.

If you publish your own site for agents, keep robots.txt accurate, add sitemap references, and consider an llms.txt so agents do not need to guess your information architecture. That combination reduces wasted crawl credits for everyone involved.
The robots.txt language is intentionally small. User-agent lines select which crawlers a rule block applies to. Disallow and Allow paths are prefix rules, not rich regular expressions in the classic specification. Comments start with #. Crawl-delay appears in some ecosystems as an extension. Sitemap lines advertise XML sitemaps. Because the format is simple, mistakes are common: disallowing / with a trailing rule you did not intend, or forgetting that matching is path-based.

Security teams sometimes treat robots.txt as a hiding place for sensitive admin URLs. That is a bad idea. Anything listed in Disallow is still publicly readable by humans and by clients that ignore the file. Use real authentication for private surfaces. Use robots.txt for crawler traffic shaping and discovery hints, not secrecy.

AI products complicate the old “search engine crawler” mental model. An agent fetching a single URL on behalf of a user is not the same as a wide archival crawl, but both can honor published guidance. Teams writing agent tools should document their robots.txt posture, offer configuration when customers crawl their own domains, and default toward restraint on third-party sites.

Publishers who want agents to succeed should keep robots.txt aligned with reality, link sitemaps, and add llms.txt for curated orientation. That trio (robots, sitemap, llms.txt) gives automated readers a complete etiquette and discovery story without requiring a sales call.
`,
    exampleTitle: "Typical robots.txt shape",
    example: `User-agent: *
Disallow: /admin
Disallow: /cart
Allow: /docs

Sitemap: https://example.com/sitemap.xml`,
    related: [
      { term: "Sitemap", href: "/glossary/sitemap" },
      { term: "llms.txt", href: "/glossary/llms-txt" },
      { term: "Web crawling", href: "/glossary/web-crawling" },
      { term: "Rate limiting", href: "/glossary/rate-limiting" },
      { term: "URL extractor", href: "/tools/website-url-extractor" },
    ],
  },
  {
    slug: "sitemap",
    href: "/glossary/sitemap",
    term: "Sitemap",
    title: "What is a sitemap?",
    description:
      "A sitemap lists important URLs on a site, usually as XML, so crawlers can discover pages without guessing every link path.",
    body: `A sitemap is a file (most often XML at /sitemap.xml or a sitemap index) that lists canonical URLs a site wants discovered. Entries can include lastmod hints and alternate locale links. Large sites split sitemaps into an index that points at multiple sitemap files so crawlers can fetch them in chunks.

Sitemaps solve a discovery problem. Not every important URL is one click from the homepage. Pagination, filtered views, and orphaned docs pages may never appear in a shallow link crawl. Publishing a sitemap gives search engines and polite crawlers a first-class URL list.

For agent and RAG pipelines, a sitemap (or a map API that returns a similar list) is often the cheapest first step. You learn which URLs exist before you spend scrape credits on bodies. You can filter to /docs, drop language duplicates, and only then scrape Markdown for the index.

Sitemaps are related to but distinct from robots.txt and llms.txt. robots.txt may advertise the sitemap location. llms.txt is a curated Markdown index for models, usually much smaller and editorial. Many teams generate llms.txt from a sitemap-derived shortlist plus hand edits.

Webcrawl’s POST /v1/map is the agent-facing discovery call when you want a URL list from a start page. The free website URL extractor tool exposes the same idea for quick trials. For documentation ingestion, map first, filter, then scrape or crawl. That sequence beats unbounded crawling when your goal is a clean Markdown corpus.

When you publish your own docs, keep the sitemap fresh, reference it from robots.txt, and consider llms.txt for agents that should not ingest every marketing URL. Discovery quality upstream determines RAG quality downstream.
XML sitemaps follow a simple schema: a urlset containing url entries with loc required and lastmod, changefreq, and priority optional. Sitemap indexes point to other sitemap files when a property has more URLs than a single file should hold. Image, video, and news extensions exist for specialized search surfaces. For agent ingestion, loc and lastmod are usually enough.

Operational excellence for sitemaps means freshness and honesty. If lastmod never changes, consumers stop trusting it. If the sitemap lists tens of thousands of near-duplicate facet URLs, crawlers waste budget. Prefer canonical article and docs URLs. Exclude infinite search-result spaces. Compress large sitemaps and ensure they are reachable quickly.

Agent builders should not assume every site has a perfect sitemap. Some sites rely only on HTML link graphs. That is why Webcrawl map starts from a URL you provide and returns discovered links even when XML sitemaps are incomplete. When a sitemap exists, combining it with map results gives better recall. When it does not, map plus search still unblocks documentation ingestion.

Downstream, treat sitemap-derived lists as candidates, not gospel. Deduplicate, apply allow/deny path filters, and sample-scrape before a full ingest. Store the URL list in git or object storage next to the Markdown corpus so you can explain why a page entered the index. That audit trail matters when legal or customer success asks where a paragraph came from.
`,
    exampleTitle: "Minimal URL set idea",
    example: `# Conceptual list you might derive from a sitemap or /v1/map
https://example.com/docs
https://example.com/docs/getting-started
https://example.com/docs/api
https://example.com/changelog`,
    related: [
      { term: "robots.txt", href: "/glossary/robots-txt" },
      { term: "Web crawling", href: "/glossary/web-crawling" },
      { term: "llms.txt", href: "/glossary/llms-txt" },
      { term: "URL extractor", href: "/tools/website-url-extractor" },
      { term: "Documentation ingestion", href: "/use-cases/documentation-ingestion" },
    ],
  },
  {
    slug: "html-to-markdown",
    href: "/glossary/html-to-markdown",
    term: "HTML to Markdown",
    title: "What is HTML to Markdown?",
    description:
      "HTML to Markdown converts web page markup into Markdown headings, lists, links, and code for LLMs and docs pipelines.",
    body: `HTML to Markdown is the conversion of web page markup into Markdown text. The converter reads headings, paragraphs, lists, tables, links, and code blocks, then emits a compact representation models and humans can read in a terminal or editor. It is the core transform behind “website to Markdown” tools and many scrape APIs built for LLMs.

Why Markdown instead of raw HTML? HTML is verbose. Scripts, style tags, and layout wrappers inflate token counts without helping reasoning. Markdown keeps hierarchy with fewer characters and matches how developers already paste docs into prompts. For RAG, Markdown chunkers can split on headings more reliably than on noisy DOM trees.

A good HTML to Markdown pipeline is opinionated. It drops chrome that is not content, preserves fenced code, keeps link targets, and avoids turning every nested div into a blank line storm. Perfect visual fidelity is the wrong objective; stable semantics are the right one.

Webcrawl’s scrape path performs this conversion for public URLs via POST /v1/scrape. The free website to Markdown tool offers the same outcome with rate limits for one-off jobs. Parse endpoints extend the idea to PDFs and captioned YouTube URLs so your downstream Markdown store can stay consistent across formats.

HTML to Markdown is necessary but not sufficient for great agent answers. You still need the right URLs (map, search, crawl), refresh strategy (monitors or scheduled scrapes), and optional structured extract when fields must be JSON. Pair conversion with documentation ingestion and RAG knowledge base workflows when you are building a corpus, not just reading one page.

When comparing vendors, ask for sample Markdown output on a real docs URL, credit cost per page, and whether MCP tools return the same Markdown as REST. Consistency across transports matters more than a flashy demo screenshot.
Converters differ in how they handle tables, definition lists, and nested lists. Some emit HTML tables unchanged inside Markdown; others approximate with pipe tables. Code blocks need language hints when the HTML included a language class. Anchors and footnote patterns vary. If your chunker expects ATX headings (# ## ###), verify the converter does not emit Setext headings inconsistently.

Token economics favor aggressive boilerplate removal, but over-stripping hurts. Dropping the sidebar is good; dropping the on-page TOC that carries section links can be bad for agents that navigate by heading. Prefer converters that keep in-article links and heading text stable across scrapes so diffs and monitors stay meaningful.

Webcrawl focuses on LLM-ready Markdown rather than pixel-perfect clones of the webpage. That matches RAG and agent quoting. If you need a screenshot or visual QA, that is a different tool path. If you need fields like price and SKU, pair Markdown with extract. If you need a whole docs corpus, pair HTML to Markdown with map/crawl and optional llms.txt generation.

Evaluation tip: keep a golden set of URLs from your own docs and one public docs site. Diff Markdown across releases of your scraper. Alert when heading count collapses or when average Markdown bytes drop sharply. Those regressions are more actionable than generic “quality” scores. Free tools on /tools help you spot-check without wiring auth for every experiment.
`,
    exampleTitle: "Website to Markdown via scrape",
    example: `curl -s -X POST https://webcrawl.app/v1/scrape \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"url":"https://example.com/docs/getting-started"}'`,
    related: [
      { term: "LLM-ready Markdown", href: "/glossary/llm-ready-markdown" },
      { term: "Website to Markdown", href: "/tools/website-to-markdown" },
      { term: "Web scraping", href: "/glossary/web-scraping" },
      { term: "Documentation ingestion", href: "/use-cases/documentation-ingestion" },
      { term: "RAG knowledge base", href: "/use-cases/rag-knowledge-base" },
    ],
  },
  {
    slug: "rate-limiting",
    href: "/glossary/rate-limiting",
    term: "Rate limiting",
    title: "What is rate limiting?",
    description:
      "Rate limiting caps how many requests a client can make in a time window. Why scrape APIs, free tools, and agent MCP clients all need clear budgets.",
    body: `Rate limiting is a control that caps how many requests a client may send in a time window. APIs use it to protect shared infrastructure, keep latency predictable, and enforce plan fairness. Limits may be counted per API key, per IP address, per endpoint, or per account, and they often reset on a sliding or fixed window.

For web scraping and crawling, rate limits matter on both sides. Destinations may throttle aggressive clients. Your scrape provider also rate limits so one tenant cannot crowd out others. Agent workloads make this more visible: a coding agent that retries blindly can burn a daily budget in minutes if tools lack backoff.

Good product design publishes the limits. Free anonymous tools might cap successful runs per IP and per day. Authenticated APIs might use monthly credits plus per-minute request ceilings. MCP servers should surface errors clearly so the model can slow down instead of looping.

Webcrawl publishes endpoint credit costs on GET /health (creditSchedule) and hosted plan details on /pricing. Free accounts include 1,000 credits a month. Free tools under /tools use separate per-IP and daily caps so anonymous demos stay available without exposing your personal key. When you call REST, CLI, or @webcrawl/mcp, the same credit rules apply to scrape, map, crawl, search, and extract.

Builders should add their own limits too. Cache Markdown you already fetched. Prefer monitors for pages you re-check on a schedule instead of scraping every minute from a Zap. Use map before crawl so you do not read every asset on a domain. In CrewAI, LangChain, or OpenAI Agents SDK tools, enforce timeouts and maximum fan-out.

Rate limiting is not only a restriction; it is a design signal. If a workflow needs thousands of pages, plan credits and concurrency up front. If a workflow needs one docs page for an agent answer, a single scrape is enough. Clear budgets keep AI agent web access sustainable for you and for the sites you read.
There are several common algorithms. Fixed windows count requests in clock-aligned intervals. Sliding windows smooth bursts at the edge of a window. Token buckets allow short bursts while enforcing long-run average rates. Credit systems (like Webcrawl hosted plans) meter expensive operations with weights: extract costs more than map, interact costs browser minutes. Mixing request-per-minute limits with credit weights is normal.

Clients should treat 429 responses as first-class. Back off, jitter, and avoid hot-looping the same tool call from an agent. Cache successful Markdown by URL and content hash. Coalesce identical URLs when parallel agents ask for the same page. For free tools, expect IP-based caps; for authenticated APIs, expect key-based credits.

Designing agent products without budgets invites surprise bills and silent failures. Put limits in the tool layer (max pages per task), the account layer (monthly credits), and the site-etiquette layer (delay between requests to a single host). Publish the numbers. Webcrawl’s /pricing and /health endpoints exist so developers and agents can read the rules instead of guessing.

When you wrap Webcrawl in Zapier, Make, n8n, CrewAI, or the OpenAI Agents SDK, thread rate-limit errors back to the orchestrator. A Zap that retries forever on 429 is a bug. A crew that fans out 500 scrapes for a single question needs a hard cap. Rate limiting is how multi-tenant web access stays fair while still feeling fast for careful workloads.
`,
    exampleTitle: "Check live creditSchedule",
    example: `curl -s https://webcrawl.app/health | jq '.creditSchedule'`,
    related: [
      { term: "MCP server", href: "/glossary/mcp-server" },
      { term: "Web crawling", href: "/glossary/web-crawling" },
      { term: "AI agent web access", href: "/use-cases/ai-agent-web-access" },
      { term: "Pricing", href: "/pricing" },
      { term: "Free tools", href: "/tools" },
    ],
  },
];

export function getGlossaryTerm(slug: string): GlossaryTerm | undefined {
  return GLOSSARY.find((g) => g.slug === slug);
}

export const GLOSSARY_HUB = {
  title: "Web crawling glossary",
  description:
    "Definitions for crawling, scraping, MCP servers, robots.txt, sitemaps, HTML to Markdown, rate limiting, and more, with runnable Webcrawl examples.",
  intro:
    "Straight definitions for the words agents and developers keep mixing up, plus a copy-paste example for each term.",
} as const;
