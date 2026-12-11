# Agent Readiness Rubric

This is Cloudflare's "Is It Agent Ready" rubric used by webcrawl-agent-readiness to score sites.

Source: https://isitagentready.com (Cloudflare)

## The Five Levels

### Level 0: Blocked ⛔
**Description:** Site blocks all AI crawlers or returns errors.

**Signals:**
- `User-agent: * / Disallow: /` in robots.txt
- Or specific Disallow rules for GPTBot, CCBot, etc
- Or 403/429 responses to crawler user-agents
- Or no robots.txt (defaults to Disallow all)

**User Impact:** AI tools cannot read the site at all. Queries about your content return "I could not access that page" or use stale cached data.

**Fix Priority:** Critical

**How to Fix:**
1. Add a robots.txt that allows AI crawlers
2. Remove blanket Disallow rules
3. Or add specific Allow rules for /docs/, /blog/, etc

**Example robots.txt:**
```
User-agent: *
Allow: /
```

---

### Level 1: Basic Access ✅
**Description:** AI crawlers can read the site, but there are no agent-specific signals.

**Signals:**
- robots.txt allows AI crawlers (or no robots.txt)
- Pages return 200 status codes
- Content is readable (not challenge pages)

**User Impact:** AI tools can read your content, but discovery is slow. They must crawl every page to find documentation or products.

**Fix Priority:** High

**How to Fix:**
Add specific AI crawler rules to robots.txt to signal which content is intended for AI consumption.

**Example robots.txt:**
```
User-agent: GPTBot
Allow: /docs/
Allow: /blog/

User-agent: CCBot
Allow: /docs/
Allow: /blog/

User-agent: anthropic-ai
Allow: /docs/
Allow: /blog/

User-agent: *
Disallow: /admin/
Disallow: /login/
Allow: /
```

---

### Level 2: AI Crawler Rules 🤖
**Description:** robots.txt has specific rules for AI crawlers.

**Signals:**
- robots.txt includes User-agent lines for GPTBot, CCBot, anthropic-ai, Google-Extended
- Specific Allow/Disallow rules for each crawler
- Rules prioritize documentation and blog content

**User Impact:** AI tools know which content to prioritize. Faster discovery and more accurate citations.

**Fix Priority:** Medium

**How to Fix:**
Add Content-Type headers with content-purpose to tell AI tools what each page contains.

**Example nginx:**
```nginx
location /docs/ {
    add_header Content-Type "text/html; content-purpose=documentation";
}

location /blog/ {
    add_header Content-Type "text/html; content-purpose=article";
}

location /products/ {
    add_header Content-Type "text/html; content-purpose=product";
}
```

---

### Level 3: Content Signals 📋
**Description:** HTTP responses include Content-Type headers with content-purpose.

**Signals:**
- Content-Type: text/html; content-purpose=documentation
- Content-Type: text/html; content-purpose=article
- Content-Type: text/html; content-purpose=product
- Content-Type: text/html; content-purpose=faq

**User Impact:** AI tools immediately know the page type without parsing HTML. Better categorization and faster retrieval.

**Fix Priority:** Medium

**How to Fix:**
Publish an llms.txt manifest listing your key content URLs.

**Example `/llms.txt`:**
```
# Documentation
https://example.com/docs/getting-started: Getting Started Guide
https://example.com/docs/api: API Reference
https://example.com/docs/authentication: Authentication Guide
https://example.com/docs/webhooks: Webhooks Guide

# Blog
https://example.com/blog/: Latest posts and tutorials

# Support
https://example.com/faq: Frequently Asked Questions
https://example.com/troubleshooting: Troubleshooting Guide
```

---

### Level 4: llms.txt Manifest 📄
**Description:** Site publishes /llms.txt or /llms-full.txt with a structured content list.

**Signals:**
- `/llms.txt` returns 200 and plain text
- File lists URLs with descriptions
- URLs are grouped by category (Docs, Blog, Support)
- Updated within 6 months

**User Impact:** AI tools discover your content instantly without crawling. Accurate citations with proper context.

**Fix Priority:** Low (optimization)

**How to Fix:**
Add agent-to-agent (A2A) protocol cards for structured interaction.

**Example A2A meta tags:**
```html
<head>
  <meta property="agent:type" content="api">
  <meta property="agent:endpoint" content="https://api.example.com/v1">
  <meta property="agent:auth" content="bearer">
  <meta property="agent:docs" content="https://example.com/docs/api">
  <meta property="agent:rate-limit" content="1000/hour">
</head>
```

---

### Level 5: A2A Protocol 🚀
**Description:** Site publishes agent-to-agent cards for structured interaction.

**Signals:**
- `<meta property="agent:type">` in HTML head
- `<meta property="agent:endpoint">` with API base URL
- `<meta property="agent:auth">` with auth method
- `<meta property="agent:docs">` with API documentation URL

**User Impact:** AI tools can interact with your site programmatically. Full integration with minimal setup.

**Fix Priority:** Optional (advanced)

**How to Maintain:**
- Keep llms.txt updated when adding new docs
- Update A2A cards when API endpoints change
- Monitor AI crawler logs to verify access

---

## Common Patterns

### Documentation Sites
**Recommended Level:** 4 (llms.txt)

Focus on:
- Allow all AI crawlers in robots.txt
- content-purpose=documentation headers
- llms.txt listing every doc page with descriptions

### E-commerce Sites
**Recommended Level:** 3 (Content Signals)

Focus on:
- Allow AI crawlers for /products/, /categories/
- Disallow /checkout/, /account/, /admin/
- content-purpose=product headers on product pages

### SaaS Products
**Recommended Level:** 5 (A2A Protocol)

Focus on:
- Full API documentation in llms.txt
- A2A cards with API endpoint and auth method
- content-purpose=documentation for docs
- content-purpose=article for changelog/blog

### Blogs & Publishers
**Recommended Level:** 3 (Content Signals)

Focus on:
- Allow all AI crawlers for /posts/, /articles/
- content-purpose=article headers
- Article schema (headline, author, datePublished)

---

## Testing Your Score

### Manual Check
1. Check robots.txt: `curl -s https://example.com/robots.txt`
2. Check llms.txt: `curl -s https://example.com/llms.txt`
3. Check headers: `curl -sI https://example.com/docs | grep -i content-type`
4. Check A2A cards: View page source and search for `agent:`

### Automated Check
Use the webcrawl agent-readiness checker:

```bash
curl -X POST https://webcrawl.app/api/tools/agent-readiness \
  -H "Authorization: Bearer $WEBCRAWL_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"url": "https://example.com"}'
```

Or use the free web tool at https://webcrawl.app/tools/agent-readiness-checker

---

## Resources

- Cloudflare "Is It Agent Ready": https://isitagentready.com
- llms.txt spec: https://llmstxt.org
- robots.txt for AI: https://platform.openai.com/docs/gptbot
- Anthropic crawler: https://support.anthropic.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler
