---
title: "Agent readiness checklist: 10 things AI agents check on your website"
description: "A 10-point checklist to make your website agent-ready: robots.txt, llms.txt, Markdown mirrors, OpenAPI, MCP discovery, and SSR HTML."
date: 2026-11-28
dateModified: 2026-11-28
author: Ajain Vivek
author_role: Co-founder and CTO, Brainfish
slug: agent-readiness-checklist
canonical: https://webcrawl.app/blog/agent-readiness-checklist
category: AEO
figure: shield
brands: webcrawl, cloudflare, mcp, markdown, anthropic
related: what-is-llms-txt, aeo-for-developer-docs, best-mcp-servers-for-web-scraping
tldr: "An agent-ready website lets AI tools discover, read, and call it without scraping brittle HTML. The 10 essentials: permissive robots.txt, llms.txt, Markdown mirrors (.md), Link discovery headers, server-rendered HTML, OpenAPI specs, MCP metadata, structured JSON-LD, clean caching, and a public readiness scan."
---

When a coding agent or AI browser visits your site, it looks for machine-readable signals before falling back to raw HTML scraping. Sites that miss those signals force agents to burn tokens on navigation menus or fail behind client-side JavaScript. Here is a 10-point checklist you can verify in minutes using the [agent readiness checker](/tools/agent-readiness-checker).

{{logos:webcrawl,cloudflare,mcp,markdown,anthropic}}

## What are the 10 checks on an agent-ready website?

| # | Check | Why agents care |
| --- | --- | --- |
| 1 | `robots.txt` + Content Signals | Confirms which bots may fetch and index your docs |
| 2 | `/llms.txt` at root | Gives agents a curated map of your high-signal pages |
| 3 | `.md` Markdown mirrors | Delivers clean text without nav, footer, or script bloat |
| 4 | `Link:` / `<link rel="alternate">` headers | Advertises `.md` and `llms.txt` per llms.txt v2 |
| 5 | Server-rendered initial HTML | Ensures `curl` and HTTP-first scrapers see real content |
| 6 | Public `sitemap.xml` | Lists canonical URLs and `lastmod` timestamps |
| 7 | OpenAPI / `api-catalog` | Documents endpoints, auth, and schemas without guessing |
| 8 | MCP / Agent Skills discovery | Exposes `/.well-known/agent-skills/index.json` or MCP endpoints |
| 9 | Accurate JSON-LD | Gives structured `FAQPage`, `TechArticle`, and `SoftwareApplication` |
| 10 | Fast, cacheable `GET` responses | Prevents timeouts in tool-call loops |

## How do you implement the high-impact items first?

### 1–4. Discovery and Markdown (`robots.txt`, `llms.txt`, `.md` mirrors)

Start with the files every agent checks first:

- Keep `/robots.txt` explicit about allowed docs paths and link your `Sitemap:`.
- Publish `/llms.txt` using the [llms.txt generator](/tools/llms-txt-generator) (see [what is llms.txt](/blog/what-is-llms-txt)).
- Serve `.md` versions of your docs and blog posts with `Content-Type: text/markdown; charset=utf-8` and `Link: <...>; rel="alternate"; type="text/markdown"`.

### 5–6. Server-rendered HTML and `sitemap.xml`

Even with `.md` mirrors, many search crawlers and general agents still fetch HTML URLs. Make sure your main copy, headings, and tables render in the initial HTML response rather than waiting for client hydration.

### 7–8. API and skill discovery (`openapi.yml`, `api-catalog`, `agent-skills`)

If you offer an API or CLI, publish:
- `/openapi.yml` or `/openapi.json`
- `/.well-known/api-catalog` (RFC 9727 linkset)
- `/.well-known/agent-skills/index.json` or `SKILL.md` guides so coding agents learn your CLI flags accurately

### 9–10. Structured data and reliable `GET` responses

Emit JSON-LD (`FAQPage`, `Article`, `BreadcrumbList`) that matches the visible page, return clean `200` status codes with `Cache-Control` headers, and avoid blocking headless HTTP clients on public docs.

## How do you test your site in 30 seconds?

Open the [agent readiness checker](/tools/agent-readiness-checker), enter your domain, and inspect each pass/fail check. You can also spot-check from a terminal:

```bash
curl -sI https://webcrawl.app/llms.txt
curl -sI https://webcrawl.app/.well-known/api-catalog
curl -sI https://webcrawl.app/blog/agent-readiness-checklist.md
```

## FAQ

### What is the single highest-value check if I only have 10 minutes?

Publish `/llms.txt` at your domain root and make sure your core documentation pages return real HTML (or `.md` mirrors) on a plain `curl` request.

### Does my marketing site need MCP, or only developer products?

Only products with an API or interactive toolset need an MCP server. Content and docs sites benefit most from `llms.txt`, `.md` mirrors, SSR HTML, and clean JSON-LD.

### How does Webcrawl's agent readiness checker work?

The [agent readiness checker](/tools/agent-readiness-checker) runs a live scan of your public URL across discovery files, Markdown availability, API specs, and agent protocols, then gives copyable fix prompts for any missing item.
