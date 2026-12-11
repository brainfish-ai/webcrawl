# Troubleshooting webcrawl scrapes

## Empty or boilerplate output

**Challenge page** (tiny output, "Checking your browser", status 403/429): The site returned an access denied or challenge page instead of content. See the `webcrawl-protected-sites` skill for guidance on recognizing challenges and finding legitimate alternatives like official APIs, feeds, or sitemaps.

**Wrong URL** (404): Check the URL actually works in a browser before debugging webcrawl.

**Boilerplate only** (nav/footer but no content): The page may be behind a login, or the content may be loaded dynamically. Check if the page requires authentication or if there is a public version available.

## Command failures

| Symptom | Fix |
|---|---|
| `impit` binary missing | `npx webcrawl doctor` will show if local dependencies need reinstalling |
| Timeout on large pages | Retry once; if persistent, the site may rate-limit - slow down requests |
| `extract` returns generic `{app_name, product_features}` | Pass a more specific `--prompt` and/or `--schema` to target the content you need |
| `extract` returns nothing | Check if the content is in the Markdown by running `scrape` first. The prompt may be targeting content that is not present. |
| Local `search` is empty or errors | Check your internet connection. The local engine uses public search sources. |
| `map` finds few URLs | Site may not have a sitemap.xml or may block automated crawlers. Try `--filter` with broader terms or check robots.txt. |

## Rate limiting & politeness

- Space requests to the same domain at least a few seconds apart for one-off work.
- For crawling, the engine has built-in concurrency limits.
- The engine caches by content hash - repeated scrapes of the same URL in one session are fast.
- If you see repeated 429s, stop and back off. Do not retry-storm.

## Diagnostics fields

- `sha256`: Content hash for dedupe and caching
- `cached`: Whether the response came from cache
- `credits`: Credits charged for this request

Run `npx webcrawl doctor` for engine readiness checks before deep debugging.

## Authentication required

If a page requires login:
- Check if there is a public version of the content
- Look for the site's official API (often provides authenticated access)
- Consider whether you have permission to access this data programmatically
- Respect the site's terms of service regarding automated access

## Content behind forms

If content is behind a search form or requires interaction:
- Check if the site has a sitemap or llms.txt listing the pages
- Look for the site's official API for programmatic search
- Consider whether the site intends this content to be accessed by bots
- Check robots.txt for allowed paths

## When a site blocks you

If a site consistently returns challenges or access denied:
1. **Stop retrying immediately** - more requests make it worse
2. **Check robots.txt** - are you allowed?
3. **Look for alternatives** - API, feeds, sitemaps, llms.txt
4. **Contact the owner** - ask for permission if you have a legitimate use case
5. **Respect the block** - if the site says no, find another source

See the `webcrawl-protected-sites` skill for detailed guidance on handling blocked sites.
