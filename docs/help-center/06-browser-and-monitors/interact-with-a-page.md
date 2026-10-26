# Interact with a page

Use a real browser to click, type and scroll, then read the page. It costs 3 credits for the first minute the browser runs and 2 credits for each extra minute. Sessions stop after 2 minutes unless you set `sessionSeconds` (up to 600). If a browser can't start, you aren't charged.

```bash
curl -X POST https://webcrawl.app/v1/interact \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://example.com/search",
    "actions": [
      {"type": "fill", "selector": "#q", "text": "shoes"},
      {"type": "press", "key": "Enter"},
      {"type": "wait", "ms": 1500}
    ]
  }'
```

## Actions

| Action | What it does |
| --- | --- |
| `click`, `hover` | Needs a `selector`. |
| `fill`, `type` | Needs a `selector` and `text`. |
| `select` | Picks an option. Needs a `selector`. |
| `press` | Presses a key. Defaults to `Enter`. |
| `wait` | Waits for a `selector`, or `ms` milliseconds. |
| `scroll` | Scrolls to a `selector`, or `y` pixels. |
| `evaluate`, `extract` | Run a script or pull data from the page. |

You can send up to 20 actions per request.

## The result

You get the final page as Markdown, and the list of steps that ran. If a selector doesn't match, the response is a `422` that shows which step failed and the steps before it.

Long sessions: add `"async": true` and check `GET /v1/runs/RUN_ID`.
