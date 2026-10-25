# Manage API keys

## Create a key

In the dashboard, go to **API keys** and choose **Create key**. Name it after where you'll use it. Copy it immediately. It is shown only once.

Using the API:

```bash
curl -X POST https://webcrawl.app/v1/account/keys \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"name": "Production"}'
```

The new key is in the `apiKey` field of the response.

## List keys

`GET /v1/account/keys` shows each key's name and when it was made. It never shows the secret.

## Revoke a key

In the dashboard, choose **Revoke** next to the key. Or:

```bash
curl -X DELETE https://webcrawl.app/v1/account/keys/KEY_ID \
  -H "Authorization: Bearer YOUR_API_KEY"
```

A revoked key stops working straight away. Create the replacement first, update your app, then revoke the old one.

## Rotate a leaked key

1. Create a new key.
2. Switch your apps to it.
3. Revoke the leaked key.
4. Check your [activity](credits-and-usage.md) for requests you don't recognise.
