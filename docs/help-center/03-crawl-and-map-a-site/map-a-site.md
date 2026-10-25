# Map a site

A map lists a site's page URLs without reading them. It costs 1 credit. Use it to see what's there before you crawl.

```bash
curl -X POST https://webcrawl.app/v1/map \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"url": "https://example.com", "limit": 200}'
```

## What you get back

- `links`: the page URLs found.
- `source`: where they came from, such as the site's sitemap.
- `pagesCrawled`: how many pages were read to find links, when the site has no sitemap.
- `blocked`: `true` if the site only showed a bot check.

## Options

| Option | What it does |
| --- | --- |
| `limit` | Most URLs to return. |
| `includePaths`, `excludePaths` | Narrow the list. See [Include and exclude pages](include-and-exclude-pages.md). |
| `includeSubdomains` | Also list pages on subdomains such as `blog.example.com`. |
| `selectedDomains` | Only these hosts. Supports `*.example.com`. |

## Check many URLs at once

`POST /v1/status-batch` takes a list of `urls` and returns the HTTP status of each. It costs 1 credit.
