# Parse a file

Turn a file into Markdown and tables. Supported files include PDF, Word, Excel, PowerPoint, images, audio and video.

## From a link

```bash
curl -X POST https://webcrawl.app/v1/parse \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"url": "https://arxiv.org/pdf/1706.03762"}'
```

Scraping a link that points to a file also works. The type is detected from the file itself.

## Upload a file

```bash
curl -X POST https://webcrawl.app/v1/parse \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -F "file=@report.pdf"
```

You can also send text in `content`, or base64 data in `base64`.

## Big files

Add `"async": true` with a `url`. You get a run id straight away. Check it at `GET /v1/runs/RUN_ID`. If a sync request runs long, it hands back a run id as well.

## Errors

- `413`: the file is over the size limit.
- `402`: not enough credits. See [Credits and usage](../07-account-and-billing/credits-and-usage.md).

For prices see [What files cost](file-costs.md).
