# Credits and usage

Every request uses credits. Free accounts get 1,000 credits each month. Pro plans include 10,000 to 250,000 credits each billing period, depending on the size you pick. See [Plans and billing](plans-and-billing.md).

## Coupon codes

If you have a coupon code, redeem it in **Dashboard → Billing** under **Have a code?**, or with `POST /v1/credits/redeem` and `{ "code": "YOUR-CODE" }` while signed in.

Redeemed credits are added as **bonus credits**. They stay on your account when the free monthly allowance resets. Usage spends your monthly plan credits first, then bonus credits, then Pro overage (if enabled).

## What things cost

| Action | Credits |
| --- | --- |
| Scrape a page | 1 |
| Extract structured data | 3 (1 on cache hit; 0 when empty or failed) |
| Crawl | 1 per page read |
| Map a site | 1 |
| Search | 1 (+2 for structured category results) |
| Parse a file | Depends on the file. See [What files cost](../05-read-files/file-costs.md) |
| Interact with a page | 3 |
| Monitor check | 1 |

## See what you've used

- The dashboard shows credits used and left, plus recent requests. On Pro, **Billing** also shows extra credits used this period and what they'll cost.
- Every API response includes a `credits` object and `X-Credits-Charged` and `X-Credits-Remaining` headers.
- `GET /v1/account/usage` returns your totals and the current price list.
- `GET /v1/account/activity` lists recent requests. Use `limit` and `offset` to page through.

## Running out

**On Free**, if you don't have enough credits, the request returns `402` and nothing is done or charged. Wait for your monthly credits to renew, or upgrade to Pro.

**On Pro**, requests keep working after your included credits run out. Extra credits cost the same as your plan, $2 per 1,000, and appear on your next bill. They stop at your extra usage cap: 2× your included credits unless you change it. When you hit the cap, or if you've turned extra usage off, requests return `402` and nothing is charged.

## Saving credits

- Cached pages are quicker, and repeated requests for the same page are cheap.
- Use [map](../03-crawl-and-map-a-site/map-a-site.md) before crawling, and set `maxPages`.
- Use path rules to avoid pages you don't need.
