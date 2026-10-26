# Error codes

Errors return `"success": false` and an `error` message that says what to fix.

| Code | Meaning | What to do |
| --- | --- | --- |
| `400` | The request is missing something or is invalid. | Read the `error` message. A `url` is the most common missing field. |
| `401` | No valid key. | Send your key in `Authorization: Bearer` or `X-API-Key`. See [Get an API key](../01-getting-started/get-an-api-key.md). |
| `402` | Not enough credits, or your Pro extra usage cap was reached. | Nothing was done or charged. Upgrade, or raise your cap in **Billing**. See [Credits and usage](../07-account-and-billing/credits-and-usage.md). |
| `413` | A file is too large. | Send a smaller file. |
| `422` | A browser step didn't match the page. | Check the selector for the step that failed. |
| `429` | Too many tries on the free demo. | Sign up to continue. |
| `502` | A crawl or fetch failed. | Try again. |
| `503` | A browser wasn't available. | Try again. You weren't charged. |

A `202` isn't an error. Your job is still running. Check it at the `statusUrl`.
