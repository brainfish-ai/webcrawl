# Get an API key

An API key lets your code call Webcrawl. You send it with every request.

## Find or create a key

New accounts get a first key when they sign up. To create more:

1. Sign in at [webcrawl.app](https://webcrawl.app).
2. Open your dashboard and go to **API keys**.
3. Choose **Create key**, give it a name such as "Production", and create it.
4. Copy the key straight away.

**The full key is shown only once.** After that you can see its name, but not the key itself. If you lose it, create a new one and revoke the old one.

## Use your key

Send it in either header:

```bash
# Option 1
curl https://webcrawl.app/v1/auth/me -H "Authorization: Bearer YOUR_API_KEY"

# Option 2
curl https://webcrawl.app/v1/auth/me -H "X-API-Key: YOUR_API_KEY"
```

If the key works, the response says `"authenticated": true`.

## Keep it safe

- Don't put keys in web pages, mobile apps or public code.
- Use a separate key for each app so you can revoke one without breaking the others.
- If a key leaks, revoke it right away. See [Manage API keys](../07-account-and-billing/manage-api-keys.md).
