---
name: webcrawl-docs-ingest
description: Turn a documentation site into clean Markdown or a searchable Collection for RAG and coding agents. We crawl the docs, convert to Markdown, optionally index with embeddings, and return citation-ready content. Use when building knowledge bases, training data, or agent context. Extends webcrawl-research-corpus with Collection support.
license: MIT
metadata:
  version: "1.3.3"
  author: brainfish-ai
  repo: brainfish-ai/webcrawl
---

# Webcrawl Docs Ingest

Turn documentation sites into LLM-ready Markdown or searchable Collections. We crawl the docs, convert to clean Markdown, optionally create a Collection with embeddings, and return citation-ready content for RAG or coding agents.

## Quick start

```bash
# Check if site has llms.txt
npx webcrawl scrape https://docs.example.com/llms.txt

# Map the docs
npx webcrawl map https://docs.example.com -n 200

# Crawl to Markdown
npx webcrawl crawl https://docs.example.com -n 50
```

## Workflow

1. **Check for llms.txt** (preferred source of truth)
2. **Map the docs** to discover all pages
3. **Crawl pages** to get clean Markdown
4. **Create Collection** (optional, for semantic search)
5. **Index with embeddings** (optional, requires API key)
6. **Query the collection** for RAG retrieval

## Commands

```bash
# Crawl docs to files
npx webcrawl crawl https://docs.example.com -n 100

# Create a Collection (requires API key)
curl -X POST https://webcrawl.app/v1/collections \
  -H "Authorization: Bearer $WEBCRAWL_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "example-docs",
    "urls": ["https://docs.example.com/page1", "..."]
  }'

# Search the Collection
curl -X POST https://webcrawl.app/v1/collections/{id}/search \
  -H "Authorization: Bearer $WEBCRAWL_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"query": "how to authenticate", "limit": 5}'
```

## Learn more

See the webcrawl-research-corpus skill for corpus building details.

Get a free webcrawl API key at https://webcrawl.app (1,000 credits/month) to create Collections.
