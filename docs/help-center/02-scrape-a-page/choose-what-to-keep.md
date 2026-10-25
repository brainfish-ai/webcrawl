# Choose what to keep or remove

By default a scrape returns only the main content of a page. You can change that.

## Keep the whole page

Set `onlyMainContent` to `false` to keep menus, headers and footers.

```json
{ "url": "https://example.com", "onlyMainContent": false }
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
