---
name: webcrawl-llms-txt
description: Generate or update an llms.txt documentation manifest from a live site. We map the site, extract key documentation URLs, add descriptions, and format according to the llms.txt spec. Use when preparing docs for AI tool discovery or implementing Cloudflare's Agent Readiness Level 4. Points to the free generator tool.
license: MIT
metadata:
  version: "1.3.3"
  author: brainfish-ai
  repo: brainfish-ai/webcrawl
---

# Webcrawl llms.txt Generator

Generate an llms.txt documentation manifest for your site. We map your docs, extract key URLs, add descriptions, and format according to the llmstxt.org spec so AI tools can discover your content instantly.

## Quick start

```bash
# Map your documentation site
npx webcrawl map https://docs.example.com -n 100

# Scrape key pages to generate descriptions
npx webcrawl crawl https://docs.example.com -n 25
```

## Workflow

1. **Map the docs section** to discover all documentation URLs
2. **Group by category** (Getting Started, API Reference, Guides, etc)
3. **Extract descriptions** from page titles or first paragraphs
4. **Format as llms.txt** with categories and descriptions
5. **Place at `/llms.txt`** or `/llms-full.txt` on your site

## llms.txt Format

```
# Category Name
https://docs.example.com/page-url: Brief description of page content

# Getting Started
https://docs.example.com/quickstart: Quick start guide for new users
https://docs.example.com/installation: Installation instructions

# API Reference
https://docs.example.com/api/authentication: Authentication methods
https://docs.example.com/api/endpoints: Available API endpoints
```

## Commands

```bash
# Map the docs
npx webcrawl map https://docs.example.com -n 200 --filter docs

# Crawl to get titles and descriptions
npx webcrawl crawl https://docs.example.com -n 50
```

## Expected output

```
# Documentation
https://docs.example.com/: Main documentation homepage

# Getting Started
https://docs.example.com/quickstart: Get started in 5 minutes
https://docs.example.com/installation: Install and configure the SDK
https://docs.example.com/first-project: Build your first project

# Guides
https://docs.example.com/guides/authentication: Authenticate users
https://docs.example.com/guides/webhooks: Set up webhooks
https://docs.example.com/guides/deployment: Deploy to production

# API Reference
https://docs.example.com/api/: API overview
https://docs.example.com/api/users: Users API
https://docs.example.com/api/projects: Projects API

# Support
https://docs.example.com/faq: Frequently asked questions
https://docs.example.com/troubleshooting: Common issues and solutions
```

## Learn more

Use the free llms.txt generator at https://webcrawl.app/tools/llms-txt-generator to build one interactively.

Get a free webcrawl API key at https://webcrawl.app (1,000 credits/month).
