# Broken Link Check Algorithm

This document explains how webcrawl-broken-links discovers, checks, and prioritizes broken links.

## Discovery Phase

### 1. Map the Site
Use `npx webcrawl map https://example.com -n 200` to discover all public URLs on the site.

**What map does:**
- Reads sitemap.xml (if present)
- Reads robots.txt
- Crawls the link graph starting from the homepage
- Returns up to N unique URLs

**Output:**
```json
{
  "urls": [
    "https://example.com/",
    "https://example.com/about",
    "https://example.com/blog/post-1",
    "..."
  ],
  "count": 142
}
```

### 2. Crawl Pages to Extract Links
Use `npx webcrawl crawl https://example.com -n 50` to fetch each page and extract all links.

**What crawl does:**
- Fetches the page HTML
- Converts to Markdown
- Extracts all `<a href>` links
- Returns the link list per page

**Output per page:**
```json
{
  "url": "https://example.com/blog/post-1",
  "links": [
    {
      "url": "https://example.com/about",
      "text": "About us",
      "type": "internal"
    },
    {
      "url": "https://external-site.com/article",
      "text": "Read more",
      "type": "external"
    }
  ]
}
```

### 3. Deduplicate Links
Collect all unique URLs from all pages:

```bash
cat crawl-output.json | jq '.pages[].links[].url' | sort | uniq > unique-links.txt
```

## Status Check Phase

### 4. Check Status in Batches
Use the `/v1/status-batch` endpoint to check up to 100 URLs per request:

```bash
curl -X POST https://webcrawl.app/v1/status-batch \
  -H "Authorization: Bearer $WEBCRAWL_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "urls": [
      "https://example.com/page1",
      "https://example.com/page2",
      "..."
    ],
    "followRedirects": true,
    "timeout": 30
  }'
```

**What status-batch does:**
- Checks each URL in parallel
- Follows redirects up to 10 hops
- Times out after 30 seconds
- Returns status code, redirect chain, and error message

**Output:**
```json
{
  "results": [
    {
      "url": "https://example.com/page1",
      "status": 200,
      "redirects": []
    },
    {
      "url": "https://example.com/deleted-page",
      "status": 404,
      "error": "Not Found"
    },
    {
      "url": "https://example.com/moved-page",
      "status": 301,
      "redirects": [
        {"from": "https://example.com/moved-page", "to": "https://example.com/new-page", "status": 301}
      ],
      "finalUrl": "https://example.com/new-page",
      "finalStatus": 200
    }
  ]
}
```

### 5. Classify Issues
For each link, classify the status:

| Status | Classification | Priority |
|---|---|---|
| 404 | Broken (Not Found) | 10 |
| 410 | Broken (Gone) | 10 |
| 5xx | Broken (Server Error) | 9 |
| Timeout | Broken (Unreachable) | 9 |
| DNS Error | Broken (Domain Invalid) | 9 |
| 3+ redirects | Redirect Chain | 7 |
| 302 | Temporary Redirect | 5 |
| Mixed HTTP/HTTPS | Security Warning | 4 |
| 200 (slow >5s) | Performance Warning | 3 |

## Reporting Phase

### 6. Group by Source Page
For each broken link, record all pages that link to it:

```json
{
  "brokenLink": "https://example.com/deleted-page",
  "status": 404,
  "foundOn": [
    {
      "page": "https://example.com/",
      "anchorText": "homepage link",
      "context": "Welcome! Check out our [homepage link](/deleted-page)."
    },
    {
      "page": "https://example.com/about",
      "anchorText": "read more",
      "context": "For details, [read more](/deleted-page) here."
    }
  ],
  "type": "internal",
  "priority": 10
}
```

### 7. Prioritize by Page Importance
Assign priority based on:
- **Homepage links:** Priority 10 (always fix)
- **Top 10 pages by traffic:** Priority 9
- **Other pages:** Priority 5-8 based on status code
- **External links:** Priority 3-5 (lower, we don't control the destination)

### 8. Generate Fix Report
Group broken links by source page, ordered by priority:

```markdown
## Broken Links Report
Site: example.com
Checked: 142 pages, 1,247 links
Found: 23 broken links across 8 pages

### Critical (Homepage)
#### https://example.com/ (3 broken links)
1. /deleted-page (404) - "read more"
   → Fix: Redirect to /new-page or remove link

2. https://old-partner.com (DNS Error) - "partner site"
   → Fix: Remove or update to current partner URL

3. /api/docs (301→301→200, 3 hops) - "API reference"
   → Fix: Update to final URL /api/v2/docs

### High Priority (Top Landing Pages)
#### https://example.com/products (2 broken links)
...
```

## Optimization Tips

### For Large Sites (1000+ pages)
1. **Sample first:** Crawl a 10% sample to estimate total broken links
2. **Batch by section:** Check /blog/, /docs/, /products/ separately
3. **Prioritize sections:** Start with high-traffic sections
4. **Cache status:** Store link statuses for 1 hour to avoid rechecking
5. **Parallel requests:** Use `/v1/status-batch` with 50-100 URLs per call

### For External Link Checking
1. **Be polite:** Add delays between checks (1-2 sec)
2. **Respect robots.txt:** Skip external links that disallow crawlers
3. **Cache long:** External link statuses can be cached for 24h
4. **Ignore common failures:** Some sites block automated checks (consider these warnings, not errors)

### For Continuous Monitoring
1. **Schedule weekly checks:** Run the full check once a week
2. **Alert on new breaks:** Only alert when a link that was 200 becomes 404
3. **Track over time:** Log status history to catch intermittent failures
4. **Auto-fix redirects:** Update 301s automatically if you have CMS access

## HTTP Status Code Reference

### 2xx Success
- **200 OK:** Link is working
- **204 No Content:** Link is working but returns no content (APIs)

### 3xx Redirects
- **301 Moved Permanently:** Link works but destination changed (update link)
- **302 Found:** Temporary redirect (might become 301 later)
- **307 Temporary Redirect:** Same as 302
- **308 Permanent Redirect:** Same as 301

### 4xx Client Errors
- **400 Bad Request:** Link is malformed
- **401 Unauthorized:** Link requires authentication
- **403 Forbidden:** Link is blocked (might be a firewall)
- **404 Not Found:** Link is broken (page does not exist)
- **410 Gone:** Link is intentionally removed (never coming back)
- **429 Too Many Requests:** Link is rate-limited (retry later)

### 5xx Server Errors
- **500 Internal Server Error:** Server is broken (temporary issue)
- **502 Bad Gateway:** Server is down (temporary)
- **503 Service Unavailable:** Server is down for maintenance
- **504 Gateway Timeout:** Server took too long to respond

## Common False Positives

### Sites that Block Automated Checks
Some sites return 403 or challenge pages to automated crawlers:
- LinkedIn
- Facebook
- Instagram
- Twitter (now X)

**Solution:** Manually verify these in a browser before marking as broken.

### Redirect Chains That Are Intentional
Some sites use multiple redirects for tracking:
- Marketing campaigns (utm_* parameters)
- A/B testing (redirect to variant)
- CDN routing (redirect to nearest edge)

**Solution:** Only flag chains of 4+ hops as issues.

### Intermittent Failures
Some sites have flaky servers that return 5xx occasionally.

**Solution:** Check twice with a 5-minute delay before marking as broken.

## Resources

- MDN HTTP Status Codes: https://developer.mozilla.org/en-US/docs/Web/HTTP/Status
- Google Search Central on Broken Links: https://developers.google.com/search/docs/crawling-indexing/http-network-errors
- W3C Link Checker: https://validator.w3.org/checklink
