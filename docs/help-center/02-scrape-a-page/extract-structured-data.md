# Extract structured data

Describe the facts you want and get them back as data instead of text. It costs 3 credits (1 for the page, 2 for extraction).

## Example

```bash
curl -X POST https://webcrawl.app/v1/extract \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://example.com/pricing",
    "prompt": "List each plan with its monthly price."
  }'
```

## Get a fixed shape

Add a JSON `schema` so every response has the same fields.

```json
{
  "url": "https://example.com/pricing",
  "prompt": "List each plan with its monthly price.",
  "schema": {
    "type": "object",
    "properties": {
      "plans": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "name": { "type": "string" },
            "monthlyPrice": { "type": "number" }
          }
        }
      }
    }
  }
}
```

## Tips

- Be specific. "Each plan and its monthly price" works better than "pricing".
- Only facts on the page can be returned. Missing facts come back empty.
- You can also add `prompt` and `schema` to a scrape request to get Markdown and data together.
