# Search by category

Pass a `category` to get structured results as well as links. Fetch the full list of categories at `GET /v1/search/categories`.

| Category | You also get |
| --- | --- |
| `shopping` | Offers with price, store and rating, grouped into products with the best price. |
| `real-estate` | Property listings with price, address, bedrooms and bathrooms. Use `subcategory` for `buy`, `rent`, `sold`, `commercial` or `land`. |
| `hotels` | Hotels with prices and ratings. |
| `flights` | Flight options. |
| `local` | Local businesses with contact details. |

## Example

```json
{
  "query": "standing desk",
  "category": "shopping",
  "filters": { "sites": ["amazon.com", "bestbuy.com"] }
}
```

## Cost

A category search costs 1 credit. When it returns structured results, it costs 2 more.

## Good to know

- Results are tuned to your location. Add `country` to choose another.
- If no structured results are found, you still get the ranked links, and you are charged only 1 credit.
- Use `filters.sites` to limit results to specific stores or portals.
