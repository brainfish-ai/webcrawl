# Scrape sites with bot checks

Some sites show a "verify you are human" page to automated tools. Webcrawl handles this for you.

## What happens

1. Webcrawl reads the page the way a normal browser would.
2. If the site shows a bot check, Webcrawl retries with a real browser.
3. You get the page content, as long as the site shows it to an ordinary visitor.

You don't need to change your request. Retried pages can take a few seconds longer.

## When a page still can't be read

Webcrawl never invents content. If a site refuses to show the page, the response says so, and you get an empty result with a message instead of made-up text. Map requests include `"blocked": true` when this happens.

Things you can try:

- Check the page loads in your own browser without signing in.
- Try again in a few minutes.
- For pages behind a login or a click, use [Interact with a page](../06-browser-and-monitors/interact-with-a-page.md).

## Pages you can't scrape

Webcrawl only reads public pages. Requests to private network addresses are refused.
