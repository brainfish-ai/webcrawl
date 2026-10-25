# Your first scrape

A scrape reads one page and returns its main content as Markdown. It costs 1 credit.

## Try it from the command line

Replace `YOUR_API_KEY` with your key. See [Get an API key](get-an-api-key.md) if you don't have one yet.

```bash
curl -X POST https://webcrawl.app/v1/scrape \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"url": "https://example.com"}'
```

## What you get back

```json
{
  "success": true,
  "url": "https://example.com",
  "title": "Example Domain",
  "markdown": "# Example Domain\n\nThis domain is for use in illustrative examples...",
  "links": ["https://www.iana.org/domains/example"],
  "cached": false,
  "credits": { "charged": 1 }
}
```

- `markdown` is the page's main content.
- `links` lists the links found on the page.
- `cached` is `true` when you asked for a page we read recently. Cached results are faster.
- `credits` shows what the request used.

## Next steps

- [Choose what to keep or remove](../02-scrape-a-page/choose-what-to-keep.md)
- [Scrape sites with bot checks](../02-scrape-a-page/sites-with-bot-checks.md)
- [Crawl a whole site](../03-crawl-and-map-a-site/crawl-a-site.md)
