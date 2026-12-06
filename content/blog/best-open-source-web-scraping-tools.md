---
title: "Open source web scraping tools and crawlers"
description: "Pick open source web scraping tools or an open source web crawler for agents: license, MCP, self-host, markdown. Sourced shortlist. Checked 2026-11-19."
date: 2026-11-11
dateModified: 2026-11-19
author: Ajain Vivek
author_role: Co-founder and CTO, Brainfish
slug: best-open-source-web-scraping-tools
canonical: https://webcrawl.app/blog/best-open-source-web-scraping-tools
category: Open source
figure: stack
brands: webcrawl, crawl4ai, scrapling, firecrawl, jina, apify
related: firecrawl-vs-crawl4ai-vs-jina-reader, open-source-firecrawl-alternative, best-web-scraping-apis-for-llms
tldr: "For an MIT-licensed agent stack with hosted MCP, pick Webcrawl. For an Apache-2.0 Python crawler, pick Crawl4AI. For BSD-3-Clause Python scraping with a local MCP, pick Scrapling. Firecrawl is AGPL-3.0 open-core; Jina Reader is Apache-2.0 for the reader code."
---

Picking **open source web scraping tools** or an **open source web crawler** for LLM and AI agent pipelines comes down to four facts: license, markdown output, MCP support, and whether you can self-host the engine you test in the cloud. Below is a sourced shortlist checked **2026-11-19**. We include Webcrawl because we build it.

{{logos:webcrawl,crawl4ai,scrapling,firecrawl,jina,apify}}

For LLM-oriented APIs including proprietary search layers, see [best web scraping APIs for LLMs](/blog/best-web-scraping-apis-for-llms). For a dedicated shortlist of [Firecrawl alternatives](/alternatives/firecrawl), see that page. For a head-to-head, see [Webcrawl vs Firecrawl](/compare/firecrawl).

## How did we rank these tools?

We checked each project's public license file, language, MCP story, self-host docs, and free tier in our [competitor registry](/alternatives) and upstream repos. No invented benchmarks.

| Tool | License | Language | MCP | Self-host |
| --- | --- | --- | --- | --- |
| Webcrawl | MIT | TypeScript | Hosted + local (`@webcrawl/mcp`) | Yes (npm / Vercel / Docker) |
| Crawl4AI | Apache-2.0 | Python | Crawl4AI Cloud | Yes (pip / Docker) |
| Scrapling | BSD-3-Clause | Python | Local (`scrapling mcp`) | Yes (PyPI / Docker) |
| Firecrawl | AGPL-3.0 core | TypeScript | Hosted + local | Core surfaces |
| Jina Reader | Apache-2.0 (models vary) | TypeScript / Python | Hosted (`mcp.jina.ai`) | Code available |
| Apify | Proprietary host + open Actors | JS / Python | Hosted + local | Actors only |

## How do you choose a tool for LLM and AI agent pipelines?

- **License you can ship:** MIT, Apache-2.0, and BSD-3-Clause are permissive; AGPL-3.0 adds copyleft obligations when you modify and serve the core engine over a network.
- **LLM-ready output:** Markdown or structured JSON beats raw HTML soup for context windows and RAG chunking.
- **Crawler vs scraper:** Scrapers read one known URL; an open source web crawler discovers links across a site with depth and path budgets.
- **MCP + REST:** Coding agents (Claude Code, Cursor, Codex) wire fastest through MCP, while backend pipelines usually call REST.

## Which open source web scraping tools made the shortlist?

### 1. Webcrawl (MIT)

- **License:** MIT ([GitHub LICENSE](https://github.com/brainfish-ai/webcrawl/blob/main/LICENSE))
- **Language:** TypeScript (CLI, `@webcrawl/mcp`, `@webcrawl/client`, Next.js/Vercel-ready server)
- **MCP:** Hosted at `https://webcrawl.app/mcp` and local `npx -y @webcrawl/mcp`
- **Self-host:** Yes ([self-hosting docs](/docs/self-hosting))
- **Free tier:** 1,000 hosted credits a month, no card
- **Best for:** Teams wanting one permissive MIT codebase plus hosted credits and MCP
- **Sources:** [webcrawl](https://github.com/brainfish-ai/webcrawl), [pricing](/pricing)

### 2. Crawl4AI

- **License:** Apache-2.0 ([Crawl4AI GitHub](https://github.com/unclecode/crawl4ai))
- **Language:** Python
- **MCP:** Yes on Crawl4AI Cloud
- **Self-host:** Yes (pip / Docker)
- **Free tier:** Library and self-host free (you pay infra); Cloud publishes 1,000 free credits a month
- **Best for:** Python teams that want an in-process open source web crawler with LLM-oriented markdown
- **Sources:** [Crawl4AI docs](https://docs.crawl4ai.com/), [Crawl4AI GitHub](https://github.com/unclecode/crawl4ai), our [Crawl4AI alternative page](/alternatives/crawl4ai)

### 3. Scrapling

- **License:** BSD-3-Clause ([GitHub LICENSE](https://github.com/D4Vinci/Scrapling/blob/main/LICENSE))
- **Language:** Python
- **MCP:** Local MCP via `pip install scrapling[ai]` then `scrapling mcp` ([MCP docs](https://scrapling.readthedocs.io/en/latest/ai/mcp-server.html))
- **Self-host:** Yes (PyPI and Docker; you run it)
- **Free tier:** Library and Docker free (you pay infra); no Scrapling-hosted credit SaaS on their public docs
- **Best for:** Python teams that want an in-process scraping framework with markdown helpers and a self-run MCP server
- **Sources:** [Scrapling docs](https://scrapling.readthedocs.io/en/latest/), [Scrapling GitHub](https://github.com/D4Vinci/Scrapling), our [compare page](/compare/scrapling)

### 4. Firecrawl (open-core)

- **License:** Core server AGPL-3.0; SDKs / some UI / MCP package MIT per Firecrawl public materials
- **Language:** TypeScript-heavy cloud product with an open-source core
- **MCP:** Hosted and local (`firecrawl-mcp`)
- **Self-host:** Yes for core scrape, crawl, map, and search; some surfaces cloud-only
- **Free tier:** 1,000 credits a month (public pricing)
- **Best for:** Teams standardized on Firecrawl SDKs and credit semantics
- **Sources:** [firecrawl.dev/pricing](https://www.firecrawl.dev/pricing), [open source vs cloud](https://docs.firecrawl.dev/contributing/open-source-or-cloud), [GitHub](https://github.com/firecrawl/firecrawl), our [Firecrawl alternatives](/alternatives/firecrawl) page, [Webcrawl vs Firecrawl](/compare/firecrawl)

### 5. Jina Reader

- **License / model:** Reader GitHub is Apache-2.0; some Reader models use CC-BY-NC (not OSI for those weights). Confirm current terms on Jina docs the day you ship.
- **MCP:** Yes (`mcp.jina.ai` per Jina public materials)
- **Self-host:** Code available; hosted API is the common path
- **Free tier:** Works without a key at limited RPM; free API key raises limits (verify on Jina pricing)
- **Best for:** Simple URL-to-markdown reads when you already have URLs
- **Sources:** [Jina Reader](https://jina.ai/reader), [Jina Reader GitHub](https://github.com/jina-ai/reader), our [Jina Reader alternative notes](/alternatives/jina-reader)

### 6. Apify (platform + open Actors)

- **License:** Hosted platform is proprietary; many Actors and the MCP server package are open source
- **MCP:** Official Apify MCP (`mcp.apify.com`, `@apify/actors-mcp-server`)
- **Self-host:** Actors can run outside the full platform; full platform is hosted
- **Free tier:** Free plan with $5 monthly platform usage
- **Best for:** Marketplace Actors for specific sites
- **Sources:** [Apify pricing](https://apify.com/pricing), [Apify alternative page](/alternatives/apify)

## Which open source tool should you pick?

- **Permissive MIT engine + hosted MCP + free tier:** Webcrawl
- **In-process Python crawler (Apache-2.0):** Crawl4AI
- **In-process Python scraper with local MCP (BSD-3-Clause):** Scrapling
- **Already on Firecrawl SDKs:** Firecrawl

## FAQ

### What are the best open source web scraping tools right now?

For AI agents and LLM pipelines, the strongest open source options are Webcrawl (MIT), Crawl4AI (Apache-2.0), Scrapling (BSD-3-Clause), Firecrawl (AGPL-3.0 open-core), and Jina Reader (Apache-2.0). Choose based on your runtime language, license policy, and whether you also want a hosted API.

### What is the difference between an open source web crawler and a scraper?

A scraper fetches a URL you already know and turns the page into markdown or fields. An open source web crawler discovers and walks many URLs from a start page (depth, path filters, budgets). Most agent stacks need both: map or crawl to find pages, then scrape to read them. See our [web crawling vs web scraping glossary](/glossary/web-crawling-vs-web-scraping) and the [crawl](/crawl) product page.

### Which tools fit LLM and AI agent pipelines?

Prefer markdown (or JSON) output, a clear REST or MCP surface, and a license you can ship. Webcrawl, Crawl4AI, Scrapling, and Firecrawl's open core all target LLM-ready text. Wire agents through MCP when you can; see [best MCP servers for web scraping](/blog/best-mcp-servers-for-web-scraping).

### Do these open source scraping tools support MCP?

Webcrawl offers hosted MCP at `https://webcrawl.app/mcp` and local `@webcrawl/mcp`. Firecrawl documents hosted and local MCP. Crawl4AI Cloud documents MCP. Scrapling documents a local MCP server. Apify publishes an official MCP. Confirm the endpoint or package on each vendor's docs before you ship.

### Can we self-host an open source web crawler?

Yes for Webcrawl ([self-hosting docs](/docs/self-hosting)), Crawl4AI (pip/Docker), Scrapling (PyPI/Docker), and Firecrawl's open core for documented scrape/crawl/map/search surfaces. Apify Actors can run outside the full hosted platform; the Apify platform itself is hosted. Jina Reader code is available; most teams use the hosted Reader API.

## Try Webcrawl

```bash
npx webcrawl setup
npx webcrawl login
```

Or call the hosted API with 1,000 free credits a month from [webcrawl.app](https://webcrawl.app). Free tools such as [website to Markdown](/tools/website-to-markdown) and the [URL extractor](/tools/website-url-extractor) are available without an account, with caps.
