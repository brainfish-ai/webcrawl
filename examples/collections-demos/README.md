# Webcrawl Collections demos

Business workflow demos built on [Webcrawl](https://webcrawl.app) Collections. Each demo pairs a live search against a seeded collection with a business case the visitor fills in with their own numbers, and the code needed to build it.

The app follows the webcrawl.app brand: the same color tokens, Fraunces, Geist and Geist Mono type, buttons, cards and isometric line illustrations.

## Demos

| Demo | What it shows | APIs used |
|------|---------------|-----------|
| Competitor research | Cited answers about a competitor's pricing page (`vercel.com/pricing`) | Collections |
| Compliance and regulatory risk | Regulator guidance passages for a policy clause (the ICO's lawful-basis guidance) | Collections |
| Vendor and security due diligence | Evidence from a vendor trust center (`atlassian.com/trust`) for each questionnaire item | Collections |
| Support and docs knowledge base | Connecting coding agents to your collections over the hosted MCP server | Collections, MCP |
| SEO and AEO analysis agent | A Claude agent that maps, crawls and searches a site, streaming each tool call | Map, Crawl, Search, Anthropic SDK |

## See it in action

Recordings of each demo running locally against the Webcrawl API. Select the MP4 link under a clip for the full-resolution video.

### Competitor research

Ask a plain-language question about a competitor's pricing and get the passages that answer it, each linked to its source page.

![Competitor research demo](docs/recordings/competitor-research.gif)

[Watch the MP4](docs/recordings/competitor-research.mp4)

### Compliance and regulatory risk

Paste a policy clause and see the regulator guidance that applies to it, with a link to each ICO page.

![Compliance and regulatory risk demo](docs/recordings/compliance-risk.gif)

[Watch the MP4](docs/recordings/compliance-risk.mp4)

### Vendor and security due diligence

Pull the evidence for a security questionnaire item straight from a vendor's public trust center.

![Vendor and security due diligence demo](docs/recordings/vendor-diligence.gif)

[Watch the MP4](docs/recordings/vendor-diligence.mp4)

### Support and docs knowledge base

See how your docs become a collection that any MCP client can search, with the setup steps and the collection tools in one place.

![Support and docs knowledge base demo](docs/recordings/support-kb.gif)

[Watch the MP4](docs/recordings/support-kb.mp4)

### SEO and AEO analysis

Point the analysis at a site and a target query to get a cited audit of content gaps and technical fixes. This recording shows the form and the keys it needs, and it runs with your own Webcrawl and Anthropic keys.

![SEO and AEO analysis demo](docs/recordings/seo-agent.gif)

[Watch the MP4](docs/recordings/seo-agent.mp4)

## Setup

### Prerequisites

- Node.js 22 or later
- A Webcrawl API key from [webcrawl.app](https://webcrawl.app)
- An Anthropic API key, only for the SEO agent demo

### Local development

```bash
cd examples/collections-demos
npm install

# Create the three demo collections and print their IDs
WEBCRAWL_API_KEY=wc_live_... npm run seed

cp .env.example .env.local   # then fill in the key and the printed IDs
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

`.env.local`:

```
WEBCRAWL_API_KEY=wc_live_...
COMPETITOR_COLLECTION_ID=...
COMPLIANCE_COLLECTION_ID=...
VENDOR_COLLECTION_ID=...
ANTHROPIC_API_KEY=sk-ant-...      # optional, SEO agent only
# WEBCRAWL_API_URL=https://webcrawl.app   # optional override
```

A demo whose collection ID or key is missing shows a setup message naming the variable to set, instead of failing.

### Deploy to Vercel

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fbrainfish-ai%2Fwebcrawl%2Ftree%2Fmain%2Fexamples%2Fcollections-demos&env=WEBCRAWL_API_KEY,COMPETITOR_COLLECTION_ID,COMPLIANCE_COLLECTION_ID,VENDOR_COLLECTION_ID&envDescription=Get%20your%20API%20key%20at%20webcrawl.app%20and%20run%20npm%20run%20seed%20for%20the%20collection%20IDs&project-name=webcrawl-collections-demos&repository-name=webcrawl-collections-demos&root-directory=examples/collections-demos)

| Setting | Value |
|---------|-------|
| Root Directory | `examples/collections-demos` |
| Build Command | `npm run build` |
| Install Command | `npm install` |

Set the same environment variables as `.env.local` in the project settings.

## How it works

### Business case calculator

Every demo has a calculator where the visitor enters hours per week, the share they expect to save and their hourly cost. All fields start empty, and the estimate only appears once all three are filled in. The app ships no statistics or benchmark figures of its own.

### Server-side keys and abuse protection

- API keys are read only in route handlers and are never sent to the browser.
- Each demo has its own search route, which reads its collection ID from the environment, so visitors can't query arbitrary collections.
- Per-IP rate limits: 20 searches per minute, 3 SEO analyses per hour.
- Queries are validated and length-limited (500 characters for search, 200 for the SEO target query), `k` is capped at 10 and agent crawls at 10 pages.

### Results

Search results link back to their source URL. Titles and snippets are cleaned before display: YAML frontmatter is removed, and snippets are trimmed at a word or sentence boundary.

## Webcrawl endpoints used

- `POST /v1/collections`, `POST /v1/collections/{id}/sources`, `GET /v1/collections/{id}/status` (seed script)
- `POST /v1/collections/{id}/search` with `{ q, k }`
- `POST /v1/map`, `POST /v1/crawl`, `POST /v1/search` (SEO agent)
- Hosted MCP server at `https://webcrawl.app/mcp`: `collections_list`, `collection_search`, `collection_read`, `collection_add_source`, `collection_status`

## Project layout

```
app/
├── api/
│   ├── competitor-search/     # Search routes, one per seeded collection
│   ├── compliance-search/
│   ├── vendor-search/
│   └── seo-agent/             # Claude agent, streamed as server-sent events
├── competitor-research/
├── compliance-risk/
├── vendor-diligence/
├── support-kb/
├── seo-agent/
└── page.tsx                   # Landing page

components/
├── iso/                       # Isometric illustration kit and scenes
├── States.tsx                 # Empty, setup, loading and error states
├── SearchPanel.tsx, Results.tsx, ROIPanel.tsx, DemoHeader.tsx, ...

lib/
├── collection-route.ts        # Shared search route handler
├── use-collection-search.ts   # Client search state
├── result-utils.ts            # Title and snippet cleanup
├── webcrawl.ts                # API client
└── rate-limit.ts              # In-memory rate limiter

scripts/seed-collections.ts    # Creates the demo collections
```

## Scripts

```bash
npm run typecheck
npm run lint
npm run build
npm run seed
```

## Disclaimers

The compliance demo finds and cites relevant guidance. It is not legal advice and does not certify compliance.

The SEO agent reviews content and technical signals. It does not predict rankings or guarantee citations by AI answer engines.

## License

MIT, see the repository LICENSE.
