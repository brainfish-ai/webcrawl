# API overview and authentication

The base address is `https://webcrawl.app`. Requests and responses are JSON.

## Authenticate

Send your key in one of these headers:

```
Authorization: Bearer YOUR_API_KEY
X-API-Key: YOUR_API_KEY
```

See [Get an API key](../01-getting-started/get-an-api-key.md).

## Main endpoints

| Endpoint | What it does |
| --- | --- |
| `POST /v1/scrape` | Read one page. |
| `POST /v1/extract` | Pull structured data from a page. |
| `POST /v1/crawl` | Read many pages of a site. |
| `POST /v1/map` | List a site's pages. |
| `POST /v1/search` | Search the web. |
| `POST /v1/parse` | Read a file. |
| `POST /v1/interact` | Use a real browser. |
| `POST /v1/monitors` | Watch a page. |
| `GET /v1/runs/{id}` | Check a long job. |

`/v2/*` paths work the same as `/v1/*` for these endpoints.

## Full reference

The complete OpenAPI spec is at [webcrawl.app/openapi.yml](https://webcrawl.app/openapi.yml). Import it into Postman, Insomnia or a code generator.

## Responses

Successful responses include `"success": true`. Errors include `"success": false` and an `error` message. See [Error codes](../09-troubleshooting/error-codes.md).
