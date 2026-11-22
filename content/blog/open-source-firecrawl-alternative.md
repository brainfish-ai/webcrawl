---
title: "We open-sourced a Firecrawl alternative, host it on Vercel, and it was 1.8x faster in our race"
description: "webcrawl is an open-source, MIT-licensed engine for live web data. We host it at webcrawl.app on Vercel Fluid Compute. On the same 20 public pages, the hosted API was 1.8x faster than Firecrawl's, with every page returned, and it comes with 1,000 free credits a month."
date: 2026-11-11
author: Ajain Vivek
author_role: Co-founder and CTO, Brainfish
slug: open-source-firecrawl-alternative
image: /blog/open-source-firecrawl-alternative/benchmark-table.png
canonical: https://webcrawl.app/blog/open-source-firecrawl-alternative
---

Agents do better with live web access than they do guessing from training data. The catch is cost. Once an agent starts reading docs, repos and product pages in a loop, paid search and scrape APIs add up fast.

We built [webcrawl](https://github.com/brainfish-ai/webcrawl-anything) to make that work open. The engine is MIT licensed. The same code powers the `webcrawl` CLI, the `@webcrawl/mcp` server, and the hosted API at [webcrawl.app](https://webcrawl.app), which runs on Vercel. Use the hosted API with 1,000 free credits a month, or self-host the engine if you would rather run it yourself.

## Why we open-sourced it

We want agents to have a default way to read the public web, the same way they already have a default way to read a file. If the only options are closed APIs with a per-page bill, most agents will keep guessing.

Open source also means you can see how a page became markdown, fix a parser, or add a new target. A change in the repo can ship to both people running it locally and the hosted API.

## How we use Vercel

[webcrawl.app](https://webcrawl.app) is a Next.js app we deploy on Vercel with Fluid Compute. The live site answers with `server: Vercel`, `x-powered-by: Next.js` and a Vercel deployment id.

The open-source engine is written to run in that environment. On this hosted deploy it can:

- Run Node handlers on [Fluid Compute](https://vercel.com/docs/fluid-compute) (our health endpoint reports `runtime: "vercel-fluid-sandbox"`)
- Start isolated browser work in [Vercel Sandbox](https://vercel.com/docs/vercel-sandbox)
- Call models through [Vercel AI Gateway](https://vercel.com/docs/ai-gateway), using the AI SDK, for things like OCR and media
- Keep a background credit write alive after the response, with `waitUntil` from [Vercel Functions](https://vercel.com/docs/functions)
- Authenticate to those services with Vercel OIDC, so we do not have to thread extra keys through every function

The public [webcrawl-anything](https://github.com/brainfish-ai/webcrawl-anything) repo is the engine, the CLI and the MCP server. It does not include a one-click Deploy button, and this website is a separate app. The race below ran against this hosted Vercel deploy.

## webcrawl.app vs Firecrawl, on the same 20 pages

To see how our hosted API compares with Firecrawl's, we sent the same 20 public pages to both: `POST https://webcrawl.app/v1/scrape` and Firecrawl's `/v2/scrape`. Both were asked for markdown, with caching turned off, at concurrency 2, which is the Firecrawl free-tier limit. We ran two interleaved rounds, webcrawl.app then Firecrawl, twice, and took the median.

The pages were a mix of Wikipedia, MDN, language docs (Python, Node, Postgres, Go, Rust), GitHub READMEs, and a few long-form articles.

{{video:webcrawl-vs-firecrawl.mp4}}

![Benchmark table: webcrawl.app 11.7s, 20/20, 1,000 free credits a month, versus Firecrawl 20.9s, 20/20, $0.75 to $3.80 per 1,000 pages on paid plans. Headline: 1.8x faster, hosted on Vercel.](/blog/open-source-firecrawl-alternative/benchmark-table.png)

webcrawl.app returned 20 of 20 pages in 11.7 seconds (12.1s and 11.2s in the two rounds). Firecrawl also returned 20 of 20, in 20.9 seconds once we excluded its rate-limit waits (20.7s and 21.2s). That makes webcrawl.app about 1.8 times faster on this set. The median time per page was about 1 second for webcrawl.app and about 1.9 seconds for Firecrawl. Neither side had an error or an empty page.

Firecrawl's free tier allows 10 scrapes a minute, so each round hit two HTTP 429 responses with a 50 second Retry-After. With those waits included, Firecrawl's wall time was 70.9 seconds. We use the number without the waits as the headline, because it is the fairer comparison.

At concurrency 5, which Firecrawl's free tier does not allow, webcrawl.app's median for the same 20 pages was 5.95 seconds. That is a footnote, not a head-to-head.

On price, both services have a free tier of 1,000 credits a month, at 1 credit per page. On webcrawl.app, Pro is $2 per 1,000 credits, coming down to $1.43 per 1,000 on larger plans. Firecrawl's paid monthly plans work out to $0.75 to $3.80 per 1,000 pages.

**Method, 11 Nov 2026.** The race ran at about 1:45 PM AEDT from our test machine. Its requests reached webcrawl.app through Vercel's US West edge (`x-vercel-id` showed `sfo1` and `pdx1`) and ran on functions in Singapore (`sin1`). Caching was off on both sides: `noCache` on webcrawl.app, where all 80 responses came back `x-vercel-cache: MISS`, and `maxAge: 0` on Firecrawl. We did not warm up either service first, so round 1 includes any cold start. Firecrawl was on its free tier. Pricing is from [webcrawl.app/pricing](https://webcrawl.app/pricing) and [firecrawl.dev/pricing](https://www.firecrawl.dev/pricing) that day, using monthly billing for Firecrawl (Hobby $19 for 5,000 credits, Standard $99 for 100,000, Growth $399 for 500,000, Scale $749 for 1,000,000).

## Try it

The fastest way in is the hosted MCP endpoint. Add `https://webcrawl.app/mcp` as an MCP server in Claude, Cursor, Codex or another client, or get an API key at [webcrawl.app](https://webcrawl.app). The free plan is 1,000 credits a month, and it does not need a card. For a sourced head-to-head on license, self-hosting, MCP and pricing, see [Webcrawl vs Firecrawl](/compare/firecrawl). For a broader shortlist of open source web scraping tools and crawlers, see [open source web scraping tools](/blog/best-open-source-web-scraping-tools).

To register the MCP server and agent skills for Claude Code, Cursor, Codex and other agents that read `SKILL.md`:

```bash
npx webcrawl setup
```

Or install the skills directly:

```bash
npx skills add brainfish-ai/webcrawl-anything
```

Because the engine is open source, you can also self-host it from the same npm package.

## Star the repo, and help us build it

If this is useful, [star the repo](https://github.com/brainfish-ai/webcrawl-anything) and open a pull request. The [contributing guide](https://github.com/brainfish-ai/webcrawl-anything/blob/main/CONTRIBUTING.md) is a short path for adding a target plugin. We would rather build the default web layer for agents in the open.

Repo: [github.com/brainfish-ai/webcrawl-anything](https://github.com/brainfish-ai/webcrawl-anything)
