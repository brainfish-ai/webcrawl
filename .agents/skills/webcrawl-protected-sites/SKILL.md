---
name: webcrawl-protected-sites
description: Use when a website returns an access denied or challenge page instead of real content. We help diagnose non-content responses, explain what they mean, and suggest legitimate alternatives like official APIs, sitemaps, RSS feeds, or contacting the site owner. This skill does NOT bypass protection - it respects robots.txt and site terms. Trigger when scrape returns "Access denied", "Checking your browser", "Just a moment", empty pages, or status 403/429. Skip when the page works normally or simply does not exist (404).
license: MIT
metadata:
  version: "1.3.3"
  author: brainfish-ai
  repo: brainfish-ai/webcrawl
---

# Webcrawl - Understanding Challenge Responses

Some sites return challenge pages or access denied messages instead of content. This skill helps you recognize these responses, understand why they occur, and find legitimate alternatives to access the data.

## Quick start

```bash
# Try scraping a page
npx webcrawl scrape https://www.example.com/

# If you get a challenge, check the response:
# - Does it have substantive content matching the page title?
# - Or is it a short message like "Access denied" or "Checking your browser"?
```

## Recognizing non-content responses

When a scrape returns something other than the expected content, check these signals:

1. **Status codes:** 403 (Forbidden), 429 (Too Many Requests), or 202 (Accepted but no content)
2. **Content length:** Very short responses (under 2KB) when you expect a full page
3. **Page title:** Says "Access Denied", "Error", or does not match the expected page
4. **Text signals:** Messages like "access denied", "just a moment", "checking your browser", or "please verify"
5. **Substantive content:** Real pages have paragraphs of text; challenge pages are mostly empty

If you see these signals, the site is declining automated access. Stop retrying and look for legitimate alternatives.

## Why sites block automated access

Sites use bot protection to:
- Prevent scraping at scale
- Protect against DDoS attacks
- Enforce rate limits
- Comply with data licensing terms
- Prevent competitor intelligence gathering

**These protections are legitimate.** Sites have the right to control automated access to their content.

## Legitimate alternatives

When a site blocks automated access, consider these alternatives:

### 1. Check robots.txt

```bash
curl -s https://example.com/robots.txt
```

If robots.txt disallows your user agent, respect that. The site is explicitly saying no to automated access.

### 2. Use the site's official API

Many sites that block scraping offer APIs:
- E-commerce: Amazon Product Advertising API, eBay API, etc
- Social: Twitter API, Reddit API, etc
- Travel: Booking.com API, Expedia API, etc
- Real estate: Zillow API, Realtor.com API, etc

Official APIs are the right way to access data programmatically.

### 3. Use feeds (RSS/Atom)

Many sites publish RSS or Atom feeds for blogs, news, and updates:

```bash
# Common feed URLs to try:
npx webcrawl scrape https://example.com/feed
npx webcrawl scrape https://example.com/rss
npx webcrawl scrape https://example.com/atom.xml
```

Feeds are explicitly for automated consumption.

### 4. Use sitemaps

Sites often publish sitemaps listing their pages:

```bash
npx webcrawl scrape https://example.com/sitemap.xml
```

Sitemaps tell you what pages exist without scraping content.

### 5. Use llms.txt

Documentation sites may publish llms.txt manifests:

```bash
npx webcrawl scrape https://docs.example.com/llms.txt
```

This lists pages intended for AI tools to read.

### 6. Contact the site owner

If you need access for a legitimate purpose:
- Email the site owner explaining your use case
- Ask for API access or permission to scrape
- Offer to sign a data licensing agreement
- Explain how you will respect rate limits

Many site owners will grant access for legitimate research or non-commercial use.

### 7. Use alternative sources

Look for the same data elsewhere:
- Official company websites (instead of review aggregators)
- Government open data portals
- Academic research datasets
- News articles and press releases
- Public SEC filings (for financial data)

## Best practices

When a site declines automated access:
- Stop retrying immediately (more requests make it worse)
- Check robots.txt to verify you are allowed
- Respect site terms of service
- Look for official alternatives (APIs, feeds, data exports)
- Contact the owner if you have a legitimate use case
- Find the data from alternative sources if needed

## Workflow

1. **Try once** with normal scraping
2. **Check if it is a challenge** using the patterns above
3. **If challenged, stop retrying** immediately
4. **Check robots.txt** to see if you are allowed
5. **Look for alternatives** (API, feeds, sitemaps, llms.txt)
6. **Contact the owner** if you have a legitimate use case
7. **Accept the block** if none of the above work

## Validation loop

1. Try scraping a known-working site first to verify your setup works
2. When you get a challenge, verify it manually in a browser - does the page load normally for humans?
3. If the page works in a browser but not via scraping, the site is intentionally blocking automated access
4. If the page does not work in a browser either, it may be legitimately broken (404, server error)
5. Document the challenge response and move on to legitimate alternatives

## Compliance

Respect site terms of service and robots.txt. Do not attempt to evade bot protection. If a site blocks you, that is their right - find the data elsewhere or ask permission.

## Learn more

For general scraping guidance, see the webcrawl-crawl skill.

For building corpora from sites that allow automated access, see the webcrawl-research-corpus skill.

## References

See `references/alternative-sources.md` for a detailed list of legitimate data sources by category.
