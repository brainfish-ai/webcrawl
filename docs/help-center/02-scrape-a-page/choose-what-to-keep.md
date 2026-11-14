# Choose what to keep or remove

By default a scrape returns the **full page** — navigation, headers, footers, tables, buttons, and accordion/FAQ text that is present in the static HTML. You can trim that when you want a tighter extract.

## Keep only the main content

Set `onlyMainContent` to `true` to drop menus, headers and footers (Firecrawl-style trim).

```json
{ "url": "https://example.com", "onlyMainContent": true }
```

## Keep only certain parts

`includeTags` keeps only elements that match your CSS selectors.

```json
{ "url": "https://example.com/blog/post", "includeTags": ["article", ".post-body"] }
```

## Remove certain parts

`excludeTags` removes elements that match your selectors.

```json
{ "url": "https://example.com/blog/post", "excludeTags": ["nav", "footer", ".cookie-banner"] }
```

You can pass up to 50 selectors in each list.

## Images

Add the header `X-Retain-Images: none`, or set `retainImages` to `none`, to leave images out of the Markdown.

## Good to know

- Pages that needed a real browser to load may ignore these filters and return their full main content.
- Filtered and unfiltered results are cached separately, so changing options never returns a stale mix.
