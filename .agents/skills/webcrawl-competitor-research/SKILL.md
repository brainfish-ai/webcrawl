---
name: webcrawl-competitor-research
description: Map a competitor's site, pricing, features and positioning into a cited research brief. We search for the company, map their site structure, extract pricing and product details, analyze messaging, and compile a report with source URLs. Use for competitive intelligence, market research, or sales enablement.
license: MIT
metadata:
  version: "1.3.3"
  author: brainfish-ai
  repo: brainfish-ai/webcrawl
---

# Webcrawl Competitor Research

Research a competitor or market player in depth. We search for the company, map their site, extract pricing and features, analyze positioning, and give you a cited brief with source URLs.

## Quick start

```bash
# Search for the company
npx webcrawl search "Acme Corp SaaS" -n 5

# Map their site
npx webcrawl map https://acmecorp.com -n 100

# Crawl key pages (pricing, features, about)
npx webcrawl crawl https://acmecorp.com/pricing -n 10
npx webcrawl crawl https://acmecorp.com/features -n 10

# Extract structured data
npx webcrawl extract https://acmecorp.com/pricing --prompt "pricing tiers and features"
```

## Workflow

1. **Search** to find the company website and recent news
2. **Map** the site to understand structure and key pages
3. **Crawl** pricing, features, about, and blog pages
4. **Extract** structured data (pricing tiers, feature lists)
5. **Analyze** positioning, messaging, and target audience
6. **Compile** a research brief with citations

## What we extract

- Company overview (mission, founding date, team size)
- Product positioning (target market, use cases)
- Pricing (tiers, costs, free trial availability)
- Features (core capabilities, integrations)
- Differentiators (unique value propositions)
- Recent news and announcements
- Tech stack and infrastructure signals
- Customer testimonials and case studies

## Commands

```bash
# Search for the company
npx webcrawl search "competitor name product category" -n 10

# Map their site
npx webcrawl map https://competitor.com -n 100

# Crawl specific sections
npx webcrawl crawl https://competitor.com/pricing -n 5
npx webcrawl crawl https://competitor.com/features -n 10
npx webcrawl crawl https://competitor.com/customers -n 5

# Extract pricing details
npx webcrawl extract https://competitor.com/pricing \
  --prompt "list all pricing tiers with monthly cost and included features"
```

## Learn more

Get a free webcrawl API key at https://webcrawl.app (1,000 credits/month) for faster research.
