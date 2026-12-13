<p align="center">
  <a href="https://webcrawl.app"><img src="./docs/assets/logo.svg" alt="Webcrawl logo" width="96" height="96"></a>
</p>

<h1 align="center">Webcrawl Anything</h1>

<p align="center"><strong>Give your AI agent the whole web. Free, local, no API key.</strong></p>

<p align="center">Search, scrape, map, crawl and monitor any website, PDF, YouTube video, GitHub repo, ArXiv paper, product page or CVE, from Claude Code, Cursor, Codex or your terminal.</p>

<p align="center">
  <a href="https://www.npmjs.com/package/webcrawl"><img src="https://img.shields.io/npm/v/webcrawl?color=0a0a0a" alt="npm version"></a>
  <a href="https://www.npmjs.com/package/@webcrawl/mcp"><img src="https://img.shields.io/npm/v/@webcrawl/mcp?label=%40webcrawl%2Fmcp&color=2563eb" alt="MCP Server"></a>
  <a href="https://www.npmjs.com/package/webcrawl"><img src="https://img.shields.io/npm/dm/webcrawl?color=10b981" alt="npm downloads"></a>
  <a href="https://skills.sh/brainfish-ai/webcrawl"><img src="https://skills.sh/b/brainfish-ai/webcrawl" alt="skills.sh installs"></a>
  <a href="https://github.com/brainfish-ai/webcrawl"><img src="https://img.shields.io/github/stars/brainfish-ai/webcrawl?style=flat&color=f59e0b" alt="GitHub stars"></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License: MIT"></a>
  <a href="https://glama.ai/mcp/servers/brainfish-ai/webcrawl"><img src="https://glama.ai/mcp/servers/brainfish-ai/webcrawl/badges/score.svg" alt="brainfish-ai/webcrawl MCP server"></a>
</p>

<p align="center">
  <img src="./docs/assets/demo.svg" alt="webcrawl CLI finding a CVE, mapping the Stripe webhook docs and reading a GitHub repo in about a second each, locally with no API key" width="820">
</p>

<sub>Every frame above is real output, recorded with <code>node scripts/record-demo.mjs</code>. No API key, no account.</sub>

## Set up in one line

```bash
npx skills add brainfish-ai/webcrawl
```

That installs all eight Webcrawl [Agent Skills](#agent-skills-any-coding-agent) into Claude Code, Cursor, Codex, Gemini, Windsurf or any agent that reads `SKILL.md`. Only want one? Pick it by name:

```bash
npx skills add brainfish-ai/webcrawl --skill webcrawl-deal-watch
```

To also register the `@webcrawl/mcp` server, so your agent can call the crawl, search and monitor tools directly:

```bash
npx webcrawl setup
```

Restart your agent and paste one of these:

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

More reproducible prompts, each with the command it runs: **[docs/demos.md](./docs/demos.md)**.

No agent? Use the CLI directly: `npx webcrawl search "react 19 compiler"`.

If webcrawl saves you time, a [star on GitHub](https://github.com/brainfish-ai/webcrawl) helps other developers find it.

## Plugin marketplaces

Install webcrawl as a plugin from the Cursor or Claude Code marketplace for one-click setup:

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

Both plugin installs connect to the hosted MCP server at `https://webcrawl.app/mcp`. Sign in with OAuth when prompted to create monitors and use authenticated features.

## Python SDK quickstart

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

## MCP quickstart

We recommend Node 24 LTS. Node 22.20+ also works.

We ship `@webcrawl/mcp` so agents can call scrape, crawl, map, search, extract, and monitor tools over MCP. Run the server with:

```bash
npx -y @webcrawl/mcp@latest
```

Or register it with Claude Code in one step:

```bash
npx webcrawl setup --agent claude
```

### Claude Desktop / Claude Code

Add this to Claude Desktop (`claude_desktop_config.json`) or Claude Code (`~/.claude.json`):

```json
{
  "mcpServers": {
    "webcrawl": {
      "command": "npx",
      "args": ["-y", "@webcrawl/mcp@latest"],
      "env": {
        "WEBCRAWL_MCP_SCHEMA_PROFILE": "compact"
      }
    }
  }
}
```

### Generic MCP client

Any MCP client that launches stdio servers can use the same config:

```json
{
  "mcpServers": {
    "webcrawl": {
      "command": "npx",
      "args": ["-y", "@webcrawl/mcp@latest"],
      "env": {
        "WEBCRAWL_MCP_SCHEMA_PROFILE": "compact"
      }
    }
  }
}
```

Optional cloud: set `WEBCRAWL_API_KEY` in `env` (get a key at [webcrawl.app](https://webcrawl.app)). `WEBCRAWL_MODE` can be `local`, `cloud`, or `auto`.

---

### What You Can Crawl & Search

| Target | Returns | Requirements |
|---|---|---|
| **Websites** (`web`) | Clean Markdown, semantic headings, tables, code blocks, links, OpenGraph/JSON-LD, and SHA-256 content hashes | Built-in fetcher or [`webcrawl.app`](https://webcrawl.app) cloud |
| **PDF & Office Docs** (`pdf-office`) | Page-numbered Markdown, tables, slide notes, and automatic OCR on scanned PDF pages (`pagesOcr` + honest `pagesSkipped`) | Built-in PDF inspector plus `pdf-parse`, `mammoth`, `officeparser`, and `tesseract.js` |
| **YouTube & Media** (`youtube-media`) | Timestamped transcript Markdown, video title/channel/duration metadata, and spoken audio transcription | Built-in zero-key YouTube multi-client caption extractor; optional audio transcription provider for raw MP3/MP4 |
| **Shopping & Products** (`shopping`) | Multi-retailer price comparison, currency-normalized offers, stock status, ratings, review counts, and shipping | Zero-key HTML/JSON-LD product extractor (`-c shopping`); optional `SERPER_API_KEY` |
| **Flights & Hotels** (`travel`) | Structured flight routes (`origin`, `destination`, `airline`, `stops`, `price`) and hotel nightly rates, stars, and guest ratings | Zero-key schema.org extractor (`-c flights` / `-c hotels`) |
| **Real Estate & Local Business** (`real-estate`) | Property listings (`bedrooms`, `bathrooms`, `parking`, `suburb`, `portal`) and local business hours, phone, address, and reviews | Zero-key extractor (`-c real-estate --sub buy\|rent\|sold` / `-c business`) |
| **Security & CVEs** (`cve`) | Authoritative CVE & GHSA records with CVSS v3.1/v4.0 scores, CWEs, affected/fixed package versions, and CISA KEV flags | Built-in live NVD 2.0 + OSV.dev + CISA KEV enrichment (`-c security --sub cve`) |
| **GitHub Repos, Issues & Releases** (`github`) | Structured repo metadata (stars, forks, license, topics, language), README Markdown, or issue/PR/release discussion threads | Built-in zero-key HTML & GitHub extractor (`npx webcrawl scrape https://github.com/owner/repo`) |
| **ArXiv & Academic Papers** (`arxiv`) | Paper title, authors, abstract, primary category, submission date, direct PDF link, and full parsed paper Markdown | Built-in ArXiv abstract & PDF inspector (`npx webcrawl scrape https://arxiv.org/abs/...`) |
| **llms.txt & Sitemaps** (`llms-txt`) | Structured documentation manifest, section hierarchy, and crawlable doc URLs | Built-in (`npx webcrawl scrape https://docs.example.com/llms.txt` or `npx webcrawl map`) |

Run `npx webcrawl targets` at any time to inspect all registered targets from your terminal.

---

### Quickstart

One command registers the `@webcrawl/mcp` server and installs the `webcrawl-anything` Agent Skill (`SKILL.md`) for Claude Code, Cursor, and Codex:

```bash
npx webcrawl setup
```

Or target specific coding agents:

```bash
npx webcrawl setup --agent claude --agent cursor --agent codex --agent gemini --agent windsurf
```

Check your local engine and parser readiness:

```bash
npx webcrawl doctor
```

---

## Skills

Webcrawl ships with agent skills for Claude Code, Cursor, Codex, Gemini, Windsurf and any agent that reads the [Agent Skills](https://agentskills.io/specification) spec.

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
| **`webcrawl-web-search`** | Live web search with page reading and cited sources. Searches multiple providers, ranks results, optionally scrapes top pages, returns Markdown with citations. |
| **`webcrawl-competitor-research`** | Map competitor sites, pricing, features and positioning. Searches for company, extracts pricing/product details, analyzes messaging, compiles cited brief. |
| **`webcrawl-docs-ingest`** | Turn docs sites into Markdown or searchable Collections for RAG. Crawls docs, converts to Markdown, optionally indexes with embeddings. |
| **`webcrawl-research-corpus`** | Build RAG-ready Markdown corpora from docs sites. Uses llms.txt, sitemaps, path scoping, hash dedupe, and chunk-friendly output. |
| **`webcrawl-page-monitor`** | Watch pages for changes (pricing, docs, changelogs, policies). Monitors by SHA-256 hash, detects changes, sends alerts via email or webhook. |

#### Specialized Use Cases
| Skill | Description |
|---|---|
| **`webcrawl-deal-watch`** | Black Friday / price-drop monitor for personal watchlists. Pings your phone (free ntfy.sh push) when items hit target price. |
| **`webcrawl-jobs-leads`** | Job-market intelligence. Crawls company careers pages and Greenhouse/Lever boards, normalizes postings, tracks new listings, ranks fit. |
| **`webcrawl-real-estate`** | Search and monitor property listings. Uses built-in extractor for new-listing and price-reduction alerts across major portals. |
| **`webcrawl-ticket-watch`** | Watch StubHub/Ticketmaster/SeatGeek for price drops and seat availability. Push alerts when tickets hit your target. |
| **`webcrawl-learn-topic`** | Deep-research any topic. Searches, crawls authoritative sources, creates cited digest with reading list. |

#### Advanced Features
| Skill | Description |
|---|---|
| **`webcrawl-protected-sites`** | Recognize access-denied or challenge responses and find official sources for the same data (APIs, feeds, sitemaps). |

See [docs/skills.md](./docs/skills.md) for details and trigger phrases per skill, or browse all skills at [skills.sh/brainfish-ai/webcrawl](https://skills.sh/brainfish-ai/webcrawl).

---

### Zero-Key CLI Usage

Webcrawl Anything runs **out-of-the-box locally with zero API keys** using the built-in `impit` TLS-impersonated fetcher, document/media parsers, BM25 + semantic ranker, and vertical extractors:

```bash
# Scrape any website, GitHub repo, ArXiv paper, PDF, or YouTube video into clean Markdown
npx webcrawl scrape https://github.com/torvalds/linux
npx webcrawl scrape https://arxiv.org/abs/1706.03762
npx webcrawl scrape https://www.youtube.com/watch?v=dQw4w9WgXcQ

# Search the live web or structured verticals
npx webcrawl search "react 19 compiler" -n 5
npx webcrawl search "sony wh-1000xm5" -c shopping
npx webcrawl search "boutique hotels in shibuya" -c hotels
npx webcrawl search "3 bedroom house in marrickville" -c real-estate --sub buy
npx webcrawl search "CVE-2024-3094 xz utils" -c security --sub cve

# Discover every URL on a domain (sitemap.xml + robots.txt + link graph)
npx webcrawl map https://docs.stripe.com --filter webhook -n 50

# Crawl up to 25 pages in parallel with target evidence
npx webcrawl crawl https://docs.stripe.com/webhooks -n 5

# Extract structured JSON from any page
npx webcrawl extract https://news.ycombinator.com --prompt "top 5 stories with points"
```

---

### Example Prompts (Once Connected to Your Agent)

Once `npx webcrawl setup` has registered the MCP server and skill, ask Claude Code, Cursor, or Codex directly:

- *"Search for CVE-2024-3094 in the security category and show me the CVSS score, CISA KEV status, and fixed versions."*
- *"Scrape `https://arxiv.org/abs/2305.18290` and summarize the DPO objective and experimental results."*
- *"Compare retail prices and stock availability for the Apple Mac Mini M4 across US retailers using `web_search` with `category: shopping`."*
- *"Map `https://modelcontextprotocol.io`, pick the specification pages, and crawl them into Markdown."*
- *"Parse the PDF at `https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf` and verify whether any pages required OCR."*

---

### Local Engine vs. [`webcrawl.app`](https://webcrawl.app) Cloud

Webcrawl Anything uses the **exact same TypeScript engine (`src/`)** locally and in the hosted [`webcrawl.app`](https://webcrawl.app) cloud API. You can start with zero keys locally and upgrade to cloud with one command whenever you need sub-50ms global cache hits:

| Capability | Open-Source Local (`--mode local`) | [`webcrawl.app`](https://webcrawl.app) Cloud (`--mode cloud`) |
|---|---|---|
| **API Key Required** | **None (Zero-Key)** | `WEBCRAWL_API_KEY` (`npx webcrawl login`) |
| **Core Engine & Target Plugins** | 100% shared (`src/engine`, `src/targets`, `src/extract`) | 100% shared |
| **PDF, Office, YouTube & CVE Parsers** | Built-in local execution | Hosted + background async workers (`/v1/runs/:id`) |
| **Search Fan-Out** | Built-in DuckDuckGo/Bing plus optional API keys | Managed multi-provider fan-out |
| **Global Content Cache** | Local in-memory LRU | Sub-50ms global SHA-256 content-addressed cache |

### How the engine works

Extract strips script and style tags and supports nested schemas. Search fans out across keyless sources and fills up to `n`. See [docs/engine.md](./docs/engine.md) for details.

To connect your CLI and MCP server to [`webcrawl.app`](https://webcrawl.app) cloud:

```bash
npx webcrawl login
npx webcrawl whoami
```

---

### Compact MCP Schema Profile for Context-Constrained Agents

By default, `npx webcrawl setup` configures `WEBCRAWL_MCP_SCHEMA_PROFILE=compact` so MCP tool schemas use minimal token overhead inside Claude Code, Cursor, and local LLM context windows while keeping full server-side validation.

To switch to verbose tool parameter descriptions:

```bash
npx webcrawl setup --schema-profile full
```

---

### Architecture & Shared Engine Flywheel

```text
webcrawl/
├── src/
│   ├── targets/        # Pluggable Target & Extractor Registry (web, pdf-office, youtube, github, arxiv, llms-txt, shopping, travel, real-estate, cve)
│   ├── engine/         # Multi-tier fetcher (HTML-to-Markdown + SHA-256 cache)
│   ├── parse/          # Native PDF inspector + OCR fallback, DOCX/XLSX/PPTX parser, YouTube caption extractor
│   ├── extract/        # Vertical structured extractors (shopping, flights, hotels, real-estate, business, CVE/NVD/OSV)
│   ├── search/         # Multi-provider search fan-out + vertical pipelines
│   ├── ranker/         # Hybrid BM25 + semantic vector + RRF + MMR diversity reranker
│   └── local-engine.ts # In-process zero-key backend powering CLI & MCP locally
├── packages/
│   ├── cli/            # `webcrawl` CLI (`npx webcrawl search|scrape|map|crawl|extract|rerank|targets|setup|doctor`)
│   ├── mcp/            # `@webcrawl/mcp` stdio & Streamable HTTP MCP server
│   ├── client/         # `@webcrawl/client` zero-dependency TypeScript SDK
│   └── python/         # `webcrawl-sdk` official Python SDK (`import webcrawl`)
└── api/
    └── index.ts        # Production `webcrawl.app` API powered by the exact same `src/` engine
```

Every community improvement to a target plugin (`src/targets/`), vertical extractor (`src/extract/`), or document parser (`src/parse/`) immediately powers both local CLI/MCP users and the hosted [`webcrawl.app`](https://webcrawl.app) platform.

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

### Contributing a New Target or Extractor

Want to add a new target (e.g., Reddit threads, Hacker News discussions, SEC EDGAR filings, npm/PyPI packages, or a regional real-estate/shopping portal)?

See **[CONTRIBUTING.md](./CONTRIBUTING.md)** for the 3-step guide to registering a `CrawlTargetPlugin` in `src/targets/` with a fixture test in `src/__tests__/targets.test.ts`.

New here? Start with a [good first issue](https://github.com/brainfish-ai/webcrawl/issues?q=is%3Aopen+label%3A%22good+first+issue%22) or a [target plugin request](https://github.com/brainfish-ai/webcrawl/issues?q=is%3Aopen+label%3Atarget-plugin).

### Contributors

Every merged PR is credited by name in the release notes.

[![Contributors](https://contrib.rocks/image?repo=brainfish-ai/webcrawl)](https://github.com/brainfish-ai/webcrawl/graphs/contributors)

---

### License

MIT
