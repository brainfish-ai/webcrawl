# Monitor a page for changes

A monitor checks a page on a schedule and tells you when it changes. Each check costs 1 credit.

## Create one

```bash
curl -X POST https://webcrawl.app/v1/monitors \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://example.com/pricing",
    "intervalMinutes": 60,
    "webhookUrl": "https://yourapp.com/hooks/webcrawl"
  }'
```

- `intervalMinutes` is how often to check. The default is 60.
- `webhookUrl` is called when the page changes.

You get back the monitor and a first snapshot of the page.

## List and delete

```bash
curl https://webcrawl.app/v1/monitors -H "Authorization: Bearer YOUR_API_KEY"
curl -X DELETE https://webcrawl.app/v1/monitors/MONITOR_ID -H "Authorization: Bearer YOUR_API_KEY"
```

Deleting a monitor stops further checks and charges.
