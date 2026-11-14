# Empty or missing content

## The page came back empty or short

- **The page needs a click or login.** Use [Interact with a page](../06-browser-and-monitors/interact-with-a-page.md).
- **A filter removed it.** Check `includeTags` and `excludeTags`. See [Choose what to keep or remove](../02-scrape-a-page/choose-what-to-keep.md).
- **Main content only.** Default scrapes already keep the full page. If you previously set `onlyMainContent` to `true`, set it to `false` (or omit it) to keep navigation, headers, footers, and accordion text.
- **A bot check.** See [Scrape sites with bot checks](../02-scrape-a-page/sites-with-bot-checks.md).

## A crawl returned too few pages

- Your start URL may have a path, which limits the crawl to that section. Set `restrictToSubpath` to `false`.
- Your `excludePaths` may be too broad.
- The site's `robots.txt` may disallow some pages.
- `maxPages` may be too low.

## A page is out of date

Results can be cached. Send `X-No-Cache: true` to get a fresh read.

## Still stuck?

Send us the request you made, the `id` from the response if there is one, and the time it happened.
