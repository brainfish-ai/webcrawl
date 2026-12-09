# Webcrawl Collections Demos

Business workflow demos showing how Webcrawl Collections turns web content into searchable knowledge stores with cited answers and automatic change tracking.

## Demos

### 1. Competitor Research
Track pricing, features, and product changes across competitors. Get instant cited answers and automatic alerts when anything changes.

**APIs used:** Collections, Monitors, Scrape

### 2. Compliance & Regulatory Risk
Build a searchable library of regulator guidance and check policies against it. Get source-cited clauses and automatic update alerts.

**APIs used:** Collections, Parse, Monitors

### 3. Vendor & Security Due Diligence
Create collections from vendor trust centers and answer questionnaires with sourced evidence. Check CVE databases automatically.

**APIs used:** Collections, Search (CVE), Parse

### 4. Sales & Account Research
Build account briefs from prospect websites, news, and public docs. Get cited intelligence for discovery calls.

**APIs used:** Collections, Web Search, Crawl, Scrape

### 5. Support & Docs Knowledge Base
Give coding agents instant access to your docs via MCP. Search with citations from Cursor, Claude, or any MCP client.

**APIs used:** Collections, MCP

### 6. SEO & AEO Analysis Agent
Claude agent audits your site for search and AI answer engines. Finds content gaps, technical issues, and AEO opportunities.

**APIs used:** Map, Crawl, Search, Collections, Claude (via Anthropic SDK)

## Setup

### Prerequisites

- Node.js 22+ or Node.js 24 LTS
- A Webcrawl API key from [webcrawl.app](https://webcrawl.app)
- (Optional) An Anthropic API key for the SEO agent demo

### Local Development

1. **Clone and navigate to the example:**
   ```bash
   cd examples/collections-demos
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Seed demo collections:**
   ```bash
   WEBCRAWL_API_KEY=wc_live_... npm run seed
   ```
   
   The seed script will create demo collections and print their IDs.

4. **Set up environment variables:**
   ```bash
   cp .env.example .env.local
   ```
   
   Edit `.env.local` and add your keys and collection IDs:
   ```
   WEBCRAWL_API_KEY=wc_live_...
   COMPETITOR_COLLECTION_ID=... # from seed script
   COMPLIANCE_COLLECTION_ID=... # from seed script
   VENDOR_COLLECTION_ID=...     # from seed script
   ANTHROPIC_API_KEY=sk-ant-... # Optional, for SEO demo
   ```

5. **Run the development server:**
   ```bash
   npm run dev
   ```

6. **Open [http://localhost:3000](http://localhost:3000)**

### Deploy to Vercel

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fbrainfish-ai%2Fwebcrawl%2Ftree%2Fmain%2Fexamples%2Fcollections-demos&env=WEBCRAWL_API_KEY&envDescription=Get%20your%20API%20key%20at%20webcrawl.app&project-name=webcrawl-collections-demos&repository-name=webcrawl-collections-demos&root-directory=examples/collections-demos)

**Vercel Project Settings:**

| Setting | Value |
|---------|-------|
| **Root Directory** | `examples/collections-demos` |
| **Build Command** | `npm run build` |
| **Install Command** | `npm install` |
| **Output Directory** | `.next` |

**Environment Variables:**

Add these in your Vercel project settings:

- `WEBCRAWL_API_KEY` (required) - Get from [webcrawl.app](https://webcrawl.app)
- `ANTHROPIC_API_KEY` (optional) - Only needed for SEO agent demo

## Features

### ROI Calculators
Every demo includes a calculator where visitors enter their own hours per week and hourly rate to see time and cost saved. No hardcoded statistics or invented benchmarks.

### Pre-built Demo Collections
Demos use pre-built collections from public sources so visitors can query them instantly without triggering large crawls.

### Rate Limiting
- Per-IP rate limiting protects against abuse
- Input length limits prevent large queries
- Crawls capped at 10 pages per request
- SEO agent limited to 3 analyses per hour per IP

### Source Citations
Every finding, answer, and recommendation links back to its source URL. Full audit trail for compliance and verification.

### Security
- API keys are server-side only (Next.js API routes)
- Never exposed to browser
- Rate limiting on all endpoints
- Input validation and sanitization

## API Endpoints Used

### Collections API
- `POST /v1/collections` - Create collection
- `GET /v1/collections` - List collections
- `POST /v1/collections/{id}/sources` - Add source (website, GitHub, PDF)
- `GET /v1/collections/{id}/status` - Build status
- `POST /v1/collections/{id}/search` - Search with scope filters

### Other Webcrawl APIs
- `POST /v1/scrape` - Scrape single page
- `POST /v1/crawl` - Crawl multiple pages
- `POST /v1/map` - Discover URLs
- `POST /v1/search` - Web search (including CVE category)
- `POST /v1/parse` - Parse PDFs and documents
- `POST /v1/monitors` - Create change monitor
- `GET /v1/monitors` - List monitors

### MCP Integration
Hosted MCP server at `https://webcrawl.app/mcp` provides tools:
- `collections_list`
- `collection_search`
- `collection_read`
- `collection_add_source`
- `collection_status`

## Architecture

```
app/
├── api/
│   ├── collection-search/     # Shared search endpoint
│   └── seo-agent/             # Claude agent with streaming
├── competitor-research/        # Demo 1
├── compliance-risk/           # Demo 2
├── vendor-diligence/          # Demo 3
├── sales-research/            # Demo 4
├── support-kb/                # Demo 5
├── seo-agent/                 # Demo 6
└── page.tsx                   # Landing page

lib/
├── webcrawl.ts                # API client
├── rate-limit.ts              # In-memory rate limiter
└── utils.ts                   # Shared utilities

components/
├── Header.tsx
├── Footer.tsx
├── Button.tsx
├── Card.tsx
└── ROIPanel.tsx               # ROI calculator component
```

## Development

### Type checking
```bash
npm run typecheck
```

### Linting
```bash
npm run lint
```

### Build
```bash
npm run build
```

## Disclaimers

### Compliance Demo
The compliance checker helps find and cite relevant guidance. It is not legal advice and does not certify compliance. Always consult qualified legal counsel for compliance matters.

### SEO Demo
The SEO agent analyzes content and technical SEO. It does not predict rankings or guarantee citations by AI answer engines.

## License

MIT (see main repo LICENSE)

## Contributing

See [CONTRIBUTING.md](../../CONTRIBUTING.md) in the main repository.

## Support

- Documentation: [webcrawl.app/docs](https://webcrawl.app/docs)
- API Reference: [webcrawl.app/docs/api](https://webcrawl.app/docs/api)
- GitHub Issues: [github.com/brainfish-ai/webcrawl/issues](https://github.com/brainfish-ai/webcrawl/issues)
