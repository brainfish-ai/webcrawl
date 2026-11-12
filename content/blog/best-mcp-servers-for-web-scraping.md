---
title: "Best MCP servers for web scraping in 2026"
description: "Practical MCP servers for live web access: Webcrawl, Firecrawl, Apify, and how to evaluate hosted vs local MCP. Checked 2026-11-11."
date: 2026-11-11
author: Ajain Vivek
author_role: Co-founder and CTO, Brainfish
slug: best-mcp-servers-for-web-scraping
image: /blog/open-source-firecrawl-alternative/benchmark-table.png
canonical: https://webcrawl.app/blog/best-mcp-servers-for-web-scraping
---

MCP (Model Context Protocol) lets an agent call scrape, search, and crawl tools without pasting curl into the prompt. This post lists MCP servers that actually expose web access, what is hosted vs local, and how to wire Webcrawl. Checked **2026-11-11**.

For a broader open-source scraping shortlist, see [best open-source web scraping tools](/blog/best-open-source-web-scraping-tools). For LLM-oriented APIs, see [best web scraping APIs for LLMs](/blog/best-web-scraping-apis-for-llms). For setup steps, see [how to give your AI agent web access](/blog/how-to-give-ai-agent-web-access). For the MCP glossary entry, see [what is an MCP server](/glossary/mcp-server).

## What “good” looks like

- Tools map to clear verbs: search, scrape, crawl, map, extract
- Hosted URL and/or `npx` local server documented
- Auth story you can live with (interactive login vs API key in env)
- License and self-host path stated in public docs

## Shortlist

### Webcrawl MCP

- **Hosted:** `https://webcrawl.app/mcp`
- **Local:** `npx -y @webcrawl/mcp` with `WEBCRAWL_API_KEY`
- **Setup helpers:** `npx webcrawl setup` with agent flags for Claude, Cursor, Codex, Gemini, and Windsurf
- **License:** MIT engine
- **Free tier:** 1,000 hosted credits a month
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

### Other scrapers

Many scraping vendors now advertise MCP. Before you trust a listing, verify:

1. The npm package or hosted URL resolves today
2. Tools correspond to real scrape/crawl APIs (not a thin wrapper over a search demo)
3. Rate limits and pricing are published

We only document competitor MCP details that appear in our sourced [alternatives](/alternatives) pages.

## Webcrawl setup cheat sheet

```bash
npx webcrawl setup --agent cursor
npx webcrawl setup --agent claude
npx webcrawl setup --agent codex
claude mcp add --transport http webcrawl https://webcrawl.app/mcp
```

Local:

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

## When not to use MCP

If your runtime is LangChain-only or n8n-only, call REST or `@webcrawl/client` instead. We do not publish official LangChain or n8n packages; see [LangChain](/integrations/langchain) and [n8n](/integrations/n8n) for honest wrappers.
