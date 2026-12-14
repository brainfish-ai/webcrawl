<p align="center">
  <a href="https://webcrawl.app"><img src="./docs/assets/logo.svg" alt="Webcrawl logo" width="96" height="96"></a>
</p>

<h1 align="center">Webcrawl</h1>

<p align="center"><strong>Open-source web search, scrape, map and crawl for AI agents. One API or one MCP server.</strong></p>

<p align="center">
  Give your agent live web access from Claude Code, Cursor, Codex or your terminal.<br>
  Hosted API: <a href="https://webcrawl.app">webcrawl.app</a> · Docs: <a href="https://webcrawl.app/docs">webcrawl.app/docs</a> · MCP: <a href="https://webcrawl.app/mcp">webcrawl.app/mcp</a>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/webcrawl"><img src="https://img.shields.io/npm/v/webcrawl?color=0a0a0a" alt="npm version"></a>
  <a href="https://www.npmjs.com/package/@webcrawl/mcp"><img src="https://img.shields.io/npm/v/@webcrawl/mcp?label=%40webcrawl%2Fmcp&color=2563eb" alt="MCP Server"></a>
  <a href="https://www.npmjs.com/package/webcrawl"><img src="https://img.shields.io/npm/dm/webcrawl?color=10b981" alt="npm downloads"></a>
  <a href="https://skills.sh/brainfish-ai/webcrawl"><img src="https://skills.sh/b/brainfish-ai/webcrawl" alt="skills.sh installs"></a>
  <a href="https://github.com/brainfish-ai/webcrawl"><img src="https://img.shields.io/github/stars/brainfish-ai/webcrawl?style=flat&color=f59e0b" alt="GitHub stars"></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License: MIT"></a>
  <a href="https://glama.ai/mcp/servers/brainfish-ai/webcrawl"><img src="https://glama.ai/mcp/servers/brainfish-ai/webcrawl/badges/score.svg" alt="brainfish-ai/webcrawl MCP server"></a>
</p>

<p align="center">If Webcrawl saves you time, a <a href="https://github.com/brainfish-ai/webcrawl/stargazers">GitHub star</a> helps other developers find it.</p>

<p align="center">
  <img src="./docs/assets/demo.svg" alt="webcrawl CLI looking up a CVE, mapping the Stripe webhook docs and reading a GitHub repo" width="820">
</p>

<sub>Every frame above is real output, recorded with <code>node scripts/record-demo.mjs</code>.</sub>

## Get started

```bash
npx webcrawl setup
```

That registers the `@webcrawl/mcp` server and installs the `webcrawl-anything` skill for Claude Code, Cursor and Codex. Restart your agent, then try:

```text
Is CVE-2024-3094 in anything I depend on? Look it up, give me the CVSS score, CISA KEV
status and fixed versions, then check my package-lock.json and link the evidence.
```

```text
Map https://docs.stripe.com/webhooks, crawl every page under it into Markdown, and
write me a one-page cheat sheet with the source URL under each section.
```

```text
Watch https://news.ycombinator.com every hour and alert me when a story about MCP
reaches the front page. Show me the monitor you created.
```

More prompts, each with the command it runs: **[docs/demos.md](./docs/demos.md)**.

Prefer the REST API or an SDK? Start at **[webcrawl.app](https://webcrawl.app)** and the **[docs](https://webcrawl.app/docs)**. Hosted MCP is `https://webcrawl.app/mcp`.

No agent? Use the CLI: `npx webcrawl search "react 19 compiler"`.

## Plugin marketplaces

Install webcrawl as a plugin from the Cursor or Claude Code marketplace:

### Cursor

1. Open Customize in the sidebar
2. Search for "webcrawl"
3. Click Install

Or add it from the marketplace at [cursor.com/marketplace](https://cursor.com/marketplace).

### Claude Code

1. Open `/plugin` in Claude Code
2. Search for "webcrawl"
3. Click Install

Or browse the directory at [claude.ai/directory](https://claude.ai/directory).

Both plugin installs connect to the hosted MCP server at `https://webcrawl.app/mcp`. Sign in with OAuth when prompted.

## Python SDK

Install the official Python client (`webcrawl-sdk` on PyPI; import as `webcrawl`):

```bash
pip install webcrawl-sdk
```

```python
from webcrawl import Webcrawl

client = Webcrawl()  # reads WEBCRAWL_API_KEY
page = client.scrape("https://github.com/brainfish-ai/webcrawl", formats=["markdown"])
print(page.get("markdown"))
```

Migrating from `firecrawl-py` is one import change:

```python
from webcrawl.compat import FirecrawlApp

app = FirecrawlApp(api_key="wc_live_...")
app.scrape_url("https://example.com", formats=["markdown"])
```

See [`packages/python/README.md`](./packages/python/README.md) for the full API and Firecrawl parameter mapping.

TypeScript (`npm install @webcrawl/client`) and Rust (`cargo add webcrawl`) clients are in this repo too. All of them talk to `https://webcrawl.app`.

## MCP

We recommend Node 24 LTS. Node 22+ also works.

The fastest path is still `npx webcrawl setup`. That writes `@webcrawl/mcp` into Claude Code, Cursor and Codex. You can also point any MCP client at the hosted server:

```json
{
  "mcpServers": {
    "webcrawl": {
      "type": "streamable-http",
      "url": "https://webcrawl.app/mcp"
    }
  }
}
```

Sign in with OAuth when prompted. Tools include `web_search`, `web_read`, `web_map`, `web_crawl`, `web_extract`, `web_parse`, `web_rerank` and `web_monitor`.

Or run the stdio server yourself:

```bash
npx -y @webcrawl/mcp@latest
```

```json
{
  "mcpServers": {
    "webcrawl": {
      "command": "npx",
      "args": ["-y", "@webcrawl/mcp@latest"],
      "env": {
        "WEBCRAWL_API_KEY": "wc_live_...",
        "WEBCRAWL_MCP_SCHEMA_PROFILE": "compact"
      }
    }
  }
}
```

Get a key at [webcrawl.app](https://webcrawl.app). Target a specific agent with `npx webcrawl setup --agent claude` (also `cursor`, `codex`, `gemini`, `windsurf`, or `all`).

---

### What you can crawl and search

| Target | Returns | CLI |
|---|---|---|
| **Websites** (`web`) | Clean Markdown, headings, tables, code blocks, links, OpenGraph metadata, SHA-256 content hashes | `npx webcrawl scrape <url>` |
| **PDF & Office Docs** (`pdf-office`) | Page-numbered Markdown, tables, slide notes, OCR on scanned PDF pages | `npx webcrawl scrape <pdf-or-docx-url>` |
| **YouTube & Media** (`youtube-media`) | Timestamped transcript Markdown, title/channel/duration | `npx webcrawl scrape https://www.youtube.com/watch?v=...` |
| **Shopping & Products** (`shopping`) | Multi-retailer prices, currency, stock, ratings, reviews, shipping | `npx webcrawl search "sony wh-1000xm5" -c shopping` |
| **Flights & Hotels** (`travel`) | Flight routes (`origin`, `destination`, `airline`, `stops`, `price`) and hotel rates, stars, guest ratings | `npx webcrawl search "..." -c flights` / `-c hotels` |
| **Real Estate & Local Business** (`real-estate`) | Listings (`bedrooms`, `bathrooms`, `parking`, `suburb`, `portal`) and business hours, phone, address, reviews | `npx webcrawl search "..." -c real-estate --sub buy` |
| **Security & CVEs** (`cve`) | CVE and GHSA records with CVSS scores, CWEs, affected/fixed versions, CISA KEV | `npx webcrawl search "CVE-2024-3094" -c security --sub cve` |
| **GitHub Repos, Issues & Releases** (`github`) | Stars, forks, license, topics, language, README Markdown, issue/PR/release threads | `npx webcrawl scrape https://github.com/owner/repo` |
| **ArXiv & Academic Papers** (`arxiv`) | Title, authors, abstract, category, submission date, PDF link, parsed paper Markdown | `npx webcrawl scrape https://arxiv.org/abs/...` |
| **llms.txt & Sitemaps** (`llms-txt`) | Documentation manifest, section hierarchy, crawlable doc URLs | `npx webcrawl scrape https://docs.example.com/llms.txt` or `npx webcrawl map` |

Run `npx webcrawl targets` to list registered targets from your terminal.

---

### Setup options

Default setup covers Claude Code, Cursor and Codex:

```bash
npx webcrawl setup
```

Or pick agents:

```bash
npx webcrawl setup --agent claude --agent cursor --agent codex --agent gemini --agent windsurf
```

Check Node, mode and parsers:

```bash
npx webcrawl doctor
```

---

## Skills

Webcrawl ships agent skills for Claude Code, Cursor, Codex, Gemini, Windsurf and any agent that reads the [Agent Skills](https://agentskills.io/specification) spec.

[![skills.sh](https://skills.sh/b/brainfish-ai/webcrawl?style=for-the-badge)](https://skills.sh/brainfish-ai/webcrawl)

### Install all skills

```bash
npx skills add brainfish-ai/webcrawl
```

### Install a single skill

```bash
npx skills add brainfish-ai/webcrawl --skill webcrawl-seo-audit
```

### Skills by category

#### Audits & Optimization
| Skill | Description |
|---|---|
| **`webcrawl-seo-audit`** | Technical and on-page SEO audit with prioritized fix list. Maps site, checks titles, meta descriptions, headings, structured data, broken links, redirects, and indexability. |
| **`webcrawl-aeo-audit`** | Answer Engine Optimization audit. Checks readability for AI crawlers, answer-first structure, schema.org markup, llms.txt, and robots.txt AI rules. |
| **`webcrawl-agent-readiness`** | Score sites on Cloudflare's "Is It Agent Ready" rubric (Level 0-5). Checks robots.txt AI rules, Content Signals, llms.txt, and A2A protocol cards. |
| **`webcrawl-broken-links`** | Find broken links (404s, 5xxs, timeouts) across a site. Checks status codes, identifies redirect chains, groups by source page. |
| **`webcrawl-llms-txt`** | Generate or update an llms.txt documentation manifest. Maps docs, extracts URLs and descriptions, formats per llmstxt.org spec. |

#### Security & Compliance
| Skill | Description |
|---|---|
| **`webcrawl-pq-readiness`** | Check post-quantum key exchange (X25519MLKEM768) support. Probes TLS with OpenSSL 3.5+, searches PQC statements, grades on published rubric. |
| **`webcrawl-site-compliance`** | Public-signal compliance checker. Examines HTTPS/TLS, security headers (OWASP/MDN), security.txt (RFC 9116), privacy/cookie/terms pages, PQ readiness. Returns cited checklist, not legal verdict. |

#### Data & Research
| Skill | Description |
|---|---|
| **`webcrawl-crawl`** | Convert any URL to clean Markdown. Handles websites, PDFs, Office docs, YouTube, GitHub repos, ArXiv papers, shopping/travel/real-estate, CVE advisories. The core skill. |
| **`webcrawl-web-search`** | Live web search with page reading and cited sources. Ranks results, optionally scrapes top pages, returns Markdown with citations. |
| **`webcrawl-competitor-research`** | Map competitor sites, pricing, features and positioning. Searches for company, extracts pricing/product details, analyzes messaging, compiles cited brief. |
| **`webcrawl-docs-ingest`** | Turn docs sites into Markdown or searchable Collections for RAG. Crawls docs, converts to Markdown, optionally indexes with embeddings. |
| **`webcrawl-research-corpus`** | Build RAG-ready Markdown corpora from docs sites. Uses llms.txt, sitemaps, path scoping, hash dedupe, and chunk-friendly output. |
| **`webcrawl-page-monitor`** | Watch pages for changes (pricing, docs, changelogs, policies). Monitors by SHA-256 hash, detects changes, sends alerts via email or webhook. |

#### Specialized Use Cases
| Skill | Description |
|---|---|
| **`webcrawl-deal-watch`** | Black Friday / price-drop monitor for personal watchlists. Pings your phone (free ntfy.sh push) when items hit target price. |
| **`webcrawl-jobs-leads`** | Job-market intelligence. Crawls company careers pages and Greenhouse/Lever boards, normalizes postings, tracks new listings, ranks fit. |
| **`webcrawl-real-estate`** | Search and monitor property listings. Uses the real-estate extractor for new-listing and price-reduction alerts across major portals. |
| **`webcrawl-ticket-watch`** | Watch StubHub/Ticketmaster/SeatGeek for price drops and seat availability. Push alerts when tickets hit your target. |
| **`webcrawl-learn-topic`** | Deep-research any topic. Searches, crawls authoritative sources, creates cited digest with reading list. |

#### Advanced Features
| Skill | Description |
|---|---|
| **`webcrawl-protected-sites`** | Recognize access-denied or challenge responses and find official sources for the same data (APIs, feeds, sitemaps). |

See [docs/skills.md](./docs/skills.md) for details and trigger phrases per skill, or browse all skills at [skills.sh/brainfish-ai/webcrawl](https://skills.sh/brainfish-ai/webcrawl).

---

### CLI

```bash
# Scrape a website, GitHub repo, ArXiv paper, PDF, or YouTube video into Markdown
npx webcrawl scrape https://github.com/torvalds/linux
npx webcrawl scrape https://arxiv.org/abs/1706.03762
npx webcrawl scrape https://www.youtube.com/watch?v=dQw4w9WgXcQ

# Search the web or structured verticals
npx webcrawl search "react 19 compiler" -n 5
npx webcrawl search "sony wh-1000xm5" -c shopping
npx webcrawl search "boutique hotels in shibuya" -c hotels
npx webcrawl search "3 bedroom house in marrickville" -c real-estate --sub buy
npx webcrawl search "CVE-2024-3094 xz utils" -c security --sub cve

# Discover URLs on a domain (sitemap.xml + robots.txt + link graph)
npx webcrawl map https://docs.stripe.com --filter webhook -n 50

# Crawl up to 25 pages
npx webcrawl crawl https://docs.stripe.com/webhooks -n 5

# Extract structured JSON from a page
npx webcrawl extract https://news.ycombinator.com --prompt "top 5 stories with points"
```

Sign in so the CLI can use your [webcrawl.app](https://webcrawl.app) account:

```bash
npx webcrawl login
npx webcrawl whoami
```

---

### Example prompts

Once `npx webcrawl setup` has registered the MCP server and skill, ask your agent:

- *"Search for CVE-2024-3094 in the security category and show me the CVSS score, CISA KEV status, and fixed versions."*
- *"Scrape `https://arxiv.org/abs/2305.18290` and summarize the DPO objective and experimental results."*
- *"Compare retail prices and stock availability for the Apple Mac Mini M4 across US retailers using `web_search` with `category: shopping`."*
- *"Map `https://modelcontextprotocol.io`, pick the specification pages, and crawl them into Markdown."*
- *"Parse the PDF at `https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf` and list the pages."*

---

### Hosted API

The engine in `src/` powers the hosted API at [`webcrawl.app`](https://webcrawl.app). Same scrape, search, map, crawl, extract, parse and monitor endpoints the CLI and MCP call.

```bash
npx webcrawl login
npx webcrawl whoami
```

Full reference: [webcrawl.app/docs](https://webcrawl.app/docs).

Extract walks nested schemas and strips script, style and template tags before matching page content.

---

### Compact MCP schema

By default, `npx webcrawl setup` sets `WEBCRAWL_MCP_SCHEMA_PROFILE=compact` so tool schemas stay small in the agent context window. Server-side validation stays complete.

Verbose parameter descriptions:

```bash
npx webcrawl setup --schema-profile full
```

---

### Architecture

```text
webcrawl/
├── src/
│   ├── targets/        # Target & extractor registry (web, pdf-office, youtube, github, arxiv, llms-txt, shopping, travel, real-estate, cve)
│   ├── engine/         # Fetcher, HTML-to-Markdown, SHA-256 cache, map and crawl
│   ├── parse/          # PDF inspector, OCR, DOCX/XLSX/PPTX, YouTube captions
│   ├── extract/        # Vertical extractors (shopping, flights, hotels, real-estate, business, CVE/NVD/OSV)
│   ├── search/         # Search providers and vertical pipelines
│   ├── ranker/         # Hybrid BM25 + semantic + RRF + MMR reranker
│   └── local-engine.ts # In-process engine used by the CLI and stdio MCP
├── packages/
│   ├── cli/            # `webcrawl` CLI (`npx webcrawl search|scrape|map|crawl|extract|rerank|targets|setup|doctor`)
│   ├── mcp/            # `@webcrawl/mcp` stdio MCP server (hosted HTTP endpoint is webcrawl.app/mcp)
│   ├── client/         # `@webcrawl/client` TypeScript SDK
│   ├── python/         # `webcrawl-sdk` Python SDK (`import webcrawl`)
│   └── rust/           # `webcrawl` crate (`cargo add webcrawl`)
```

Improvements to a target plugin (`src/targets/`), extractor (`src/extract/`) or parser (`src/parse/`) ship in the CLI, the MCP server and the hosted API.

---

### Examples

**[Collections Demos](./examples/collections-demos)** - Six business workflow demos showing how Webcrawl Collections + other APIs build competitive intelligence, compliance checks, vendor due diligence, sales research, support knowledge bases, and SEO analysis. Each demo includes ROI calculators and source citations.

**[PQ Vendor Audit](./examples/pq-vendor-audit)** - Collect what vendors publicly say about post-quantum cryptography (quoted, linked, dated), probe their public hosts' TLS key exchange, and write a reviewed table. Uses map, search and scrape to find published PQC statements, with one TLS 1.3 handshake per host.

### Show your build

Built something with webcrawl, like a price tracker, a docs corpus, a research agent, or a monitor that saved you a refresh? Open a [Show your build](https://github.com/brainfish-ai/webcrawl/discussions/categories/show-and-tell) discussion with the prompt you used and a screenshot. We feature the best ones here and in release notes.

Add the badge to your project:

```markdown
[![Built with webcrawl](https://img.shields.io/badge/built%20with-webcrawl-0a0a0a)](https://github.com/brainfish-ai/webcrawl)
```

---

### Contributing a new target or extractor

Want to add a new target (for example Reddit threads, Hacker News discussions, SEC EDGAR filings, npm/PyPI packages, or a regional real-estate/shopping portal)?

See **[CONTRIBUTING.md](./CONTRIBUTING.md)** for the 3-step guide to registering a `CrawlTargetPlugin` in `src/targets/` with a fixture test in `src/__tests__/targets.test.ts`.

New here? Start with a [good first issue](https://github.com/brainfish-ai/webcrawl/issues?q=is%3Aopen+label%3A%22good+first+issue%22) or a [target plugin request](https://github.com/brainfish-ai/webcrawl/issues?q=is%3Aopen+label%3Atarget-plugin).

### Contributors

Every merged PR is credited by name in the release notes.

[![Contributors](https://contrib.rocks/image?repo=brainfish-ai/webcrawl)](https://github.com/brainfish-ai/webcrawl/graphs/contributors)

---

### License

MIT
