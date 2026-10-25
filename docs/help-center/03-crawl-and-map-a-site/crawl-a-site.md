# Crawl a whole site

A crawl finds the pages of a site and reads them. It costs 1 credit per page read.

## Start a crawl

```bash
curl -X POST https://webcrawl.app/v1/crawl \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"url": "https://docs.example.com", "maxPages": 25}'
```

`maxPages` sets the most pages to read.

## Stay in one section

If your start URL has a path, such as `https://example.com/docs`, Webcrawl stays under that path. To crawl the whole site, set `restrictToSubpath` to `false`.

To fine-tune, see [Include and exclude pages](include-and-exclude-pages.md).

## Long crawls

Big crawls may not finish within one request. In that case you get a `202` response with an `id` and a `statusUrl`. You can also ask for this up front with `"async": true`.

Check progress:

```bash
curl https://webcrawl.app/v1/runs/RUN_ID -H "Authorization: Bearer YOUR_API_KEY"
```

Add `?stream=1` to receive progress as it happens.

## What is respected

Webcrawl follows the site's `robots.txt` and slows down when a site is struggling. The page you start from is always read.
