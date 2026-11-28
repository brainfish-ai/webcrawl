---
title: "Best MCP servers for web scraping in 2026"
description: "MCP servers for live web access compared: Webcrawl, Firecrawl, Apify, and Bright Data, plus hosted vs local setup. Checked 2026-11-28."
date: 2026-11-11
dateModified: 2026-11-28
author: Ajain Vivek
author_role: Co-founder and CTO, Brainfish
slug: best-mcp-servers-for-web-scraping
canonical: https://webcrawl.app/blog/best-mcp-servers-for-web-scraping
category: Guides
figure: stack
brands: webcrawl, firecrawl, apify, brightdata, anthropic, cursor
related: how-to-give-ai-agent-web-access, best-web-scraping-apis-for-llms, best-open-source-web-scraping-tools
tldr: "Webcrawl, Firecrawl, Apify, and Bright Data all publish hosted and local MCP servers for live web access. Pick Webcrawl for an MIT engine with 1,000 free monthly credits and one-command setup, Firecrawl if you already use its SDKs, Apify to run Store Actors, or Bright Data for proxy-heavy targets."
---

MCP (Model Context Protocol) lets an agent call scrape, search, and crawl tools without pasting curl into the prompt. This post lists MCP servers that expose live web access, compares hosted vs local setups, and shows how to wire Webcrawl. Checked **2026-11-28**.

{{logos:webcrawl,firecrawl,apify,brightdata,anthropic,cursor}}

For a broader open-source scraping shortlist, see [best open-source web scraping tools](/blog/best-open-source-web-scraping-tools). For LLM-oriented APIs, see [best web scraping APIs for LLMs](/blog/best-web-scraping-apis-for-llms). For full agent setup steps, see [how to give your AI agent web access](/blog/how-to-give-ai-agent-web-access) and [what is an MCP server](/glossary/mcp-server).

## What makes a web scraping MCP server worth using?

- Tools map to clear verbs: search, scrape, crawl, map, and extract
- Hosted HTTP URL and/or `npx` local server are documented
- Auth works cleanly for your runtime (OAuth or `API_KEY` env var)
- License, rate limits, and self-host path are stated in public docs

## Which MCP servers support web scraping?

| Server | Hosted endpoint | Local package | License / model | Free tier |
| --- | --- | --- | --- | --- |
| Webcrawl | `https://webcrawl.app/mcp` | `@webcrawl/mcp` | MIT engine | 1,000 credits/mo |
| Firecrawl | `mcp.firecrawl.dev` | `firecrawl-mcp` | AGPL-3.0 core / MIT MCP | 1,000 credits/mo |
| Apify | `mcp.apify.com` | `@apify/actors-mcp-server` | Hosted platform + open Actors | $5 monthly credit |
| Bright Data | `mcp.brightdata.com/mcp` | `@brightdata/mcp` | Hosted proxy network (MCP package open source) | 5,000 credits/mo |

### Webcrawl MCP

- **Hosted:** `https://webcrawl.app/mcp`
- **Local:** `npx -y @webcrawl/mcp` with `WEBCRAWL_API_KEY`
- **Setup helpers:** `npx webcrawl setup` with agent flags for Claude, Cursor, Codex, Gemini, and Windsurf
- **License:** MIT engine ([webcrawl-anything](https://github.com/brainfish-ai/webcrawl-anything))
- **Free tier:** 1,000 hosted credits a month, no card
- **Install guides:** [Claude Code](/integrations/claude-code), [Cursor](/integrations/cursor), [Codex](/integrations/codex)

Hosted config:

```json
{
  "mcpServers": {
    "webcrawl": { "url": "https://webcrawl.app/mcp" }
  }
}
```

### Firecrawl MCP

- **Hosted / local:** Documented by Firecrawl (`mcp.firecrawl.dev` and `npx firecrawl-mcp` in public materials)
- **Fit:** Teams already on Firecrawl credits and SDKs
- **Sources:** [Firecrawl MCP server](https://github.com/firecrawl/firecrawl-mcp-server), [Firecrawl alternative page](/alternatives/firecrawl)

### Apify MCP

- **Hosted:** `mcp.apify.com` (public Apify materials)
- **Local package:** `@apify/actors-mcp-server` (public)
- **Fit:** Agent workflows that should launch Apify Actors
- **Sources:** [Apify MCP](https://mcp.apify.com), [Apify alternative page](/alternatives/apify)

### Bright Data MCP

- **Hosted:** `https://mcp.brightdata.com/mcp?token=YOUR_API_TOKEN` (stdio, SSE, and Streamable HTTP)
- **Local package:** `npx @brightdata/mcp` with `API_TOKEN`
- **Free tier:** 5,000 shared credits a month; search and fetch cost one credit per request, browser sessions five credits per MB
- **Paid:** about $1.50 per 1,000 requests, browser traffic about $8/GB
- **Fit:** Hard targets that need residential proxies, CAPTCHA handling, or a remote browser; Bright Data cites 400M+ residential IPs in 195 countries
- **Trade-off:** Proprietary infrastructure with no self-host path, and browser automation is billed by bandwidth
- **Sources:** [Bright Data MCP server](https://brightdata.com/ai/mcp-server), [Bright Data's 12-server comparison](https://brightdata.com/blog/ai/best-web-scraping-mcp-servers) (vendor-written, ranks itself first)

### Other scrapers

Many scraping vendors now advertise MCP. Before you trust a listing, verify:

1. The npm package or hosted URL resolves today
2. Tools correspond to real scrape/crawl APIs (not a thin wrapper over a search demo)
3. Rate limits and pricing are published

We only document competitor MCP details that appear in our sourced [alternatives](/alternatives) pages.

## How do you set up Webcrawl MCP?

```bash
npx webcrawl setup --agent cursor
npx webcrawl setup --agent claude
npx webcrawl setup --agent codex
claude mcp add --transport http webcrawl https://webcrawl.app/mcp
```

Local stdio config:

```json
{
  "mcpServers": {
    "webcrawl": {
      "command": "npx",
      "args": ["-y", "@webcrawl/mcp"],
      "env": { "WEBCRAWL_API_KEY": "YOUR_API_KEY" }
    }
  }
}
```

## When should you skip MCP and call REST instead?

If your runtime is LangChain-only or n8n-only, call REST or `@webcrawl/client` instead. We do not publish official LangChain or n8n packages; see [LangChain](/integrations/langchain) and [n8n](/integrations/n8n) for honest wrappers.

## FAQ

### Should I use hosted HTTP MCP or local stdio MCP?

Use hosted HTTP MCP (`https://webcrawl.app/mcp`) in interactive desktop clients like Claude, Cursor, and Codex where OAuth works smoothly. Use local stdio (`npx -y @webcrawl/mcp` with `WEBCRAWL_API_KEY`) in headless containers or CI runners.

### Can an MCP server crawl a whole docs site, not just one page?

Yes. Webcrawl MCP exposes `web_map` to discover URLs on a domain and `web_crawl` to fetch multiple pages under a path prefix, alongside `web_read` for single-URL Markdown.

### Does Webcrawl MCP work without paying up front?

Yes. New accounts include 1,000 free hosted credits a month with no card required, and you can self-host the MIT engine if you prefer your own infrastructure.
