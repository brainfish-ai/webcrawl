# Search the web

Search returns ranked results for a question. It costs 1 credit.

```bash
curl -X POST https://webcrawl.app/v1/search \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"query": "best espresso machines under 500", "limit": 5}'
```

## Narrow the results

| Option | What it does |
| --- | --- |
| `limit` | How many results to return. |
| `lang` | Result language. |
| `tbs` | Time range, such as `qdr:w` for the past week. |
| `includeDomains` | Only these sites. |
| `excludeDomains` | Leave these sites out. |
| `category` | A topic such as shopping or hotels. See [Search by category](search-by-category.md). |

## Read each result

Add `scrapeOptions` to also read every result page.

```json
{
  "query": "how to descale an espresso machine",
  "scrapeOptions": { "formats": ["markdown"] }
}
```

## Rank your own list

`POST /v1/rerank` orders documents you already have by how well they match a query. It costs 1 credit.
