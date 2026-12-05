# Coupon codes

Coupon codes add **bonus credits** to a signed-in account. Bonus credits are not wiped by the free plan's 30-day reset. Requests spend monthly plan credits first, then bonus credits, then Pro overage when that is enabled.

## Redeem

1. Open **Dashboard → Billing**.
2. Use the **Have a code?** field and submit the code.
3. Or call `POST /v1/credits/redeem` with `{ "code": "YOUR-CODE" }` using a session cookie or API key.

Each user can redeem a given code once. Codes may expire or hit a maximum number of redemptions.

## Create a code (admins)

Apply the schema (production deploys run `scripts/migrate.ts` via GitHub Actions when `DATABASE_MIGRATION_URL` is set; you can also run the **Database migrate** workflow), then create a coupon:

```bash
DATABASE_URL=... npx tsx scripts/migrate.ts
DATABASE_URL=... npx tsx scripts/create-coupon.ts WELCOME50 50 --max 100 --expires 2027-06-01 --note "Welcome promo"
```

Arguments: `<CODE> <credits> [--max N] [--expires YYYY-MM-DD] [--note text]`. Omit `--max` for unlimited redemptions.
