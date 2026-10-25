# Include and exclude pages

Use path rules to control which pages a crawl or map covers. The rules apply to the URL's path, not the domain.

## Include

`includePaths` keeps only matching pages.

```json
{ "url": "https://example.com", "includePaths": ["/docs", "/blog/*"] }
```

## Exclude

`excludePaths` drops matching pages. It wins over `includePaths`.

```json
{ "url": "https://example.com", "excludePaths": ["/blog/archive", "/*.pdf$"] }
```

## How patterns match

- `/docs` matches `/docs` and everything under it.
- `*` matches any characters.
- A trailing `$` means the path must end there.
- You can add up to 100 patterns to each list.

## Start in a subfolder

If you give no `includePaths` and your URL has a path, such as `https://example.com/docs`, only that section is covered. Set `restrictToSubpath` to `false` to cover the whole site.

## Example

Read only the API guides, skipping old versions:

```json
{
  "url": "https://example.com/guides",
  "includePaths": ["/guides/api"],
  "excludePaths": ["/guides/api/v1"],
  "maxPages": 50
}
```
