---
name: webcrawl-page-monitor
description: Watch pages (pricing, docs, changelogs, policies) for changes and get alerts. We monitor page content by hash, detect meaningful changes, and send notifications when updates occur. Use for competitor pricing tracking, documentation updates, or policy change monitoring. Requires API key.
license: MIT
metadata:
  version: "1.3.3"
  author: brainfish-ai
  repo: brainfish-ai/webcrawl
---

# Webcrawl Page Monitor

Watch pages for changes and get instant alerts. We monitor content by SHA-256 hash, detect meaningful changes, and send notifications when pricing, docs, changelogs, or policies update.

## Quick start

```bash
# Create a monitor (requires API key)
curl -X POST https://webcrawl.app/v1/monitors \
  -H "Authorization: Bearer $WEBCRAWL_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://competitor.com/pricing",
    "checkInterval": "1h",
    "notifyEmail": "you@example.com"
  }'

# List monitors
curl -X GET https://webcrawl.app/v1/monitors \
  -H "Authorization: Bearer $WEBCRAWL_API_KEY"
```

## Workflow

1. **Create monitor** for target URL
2. **Set check interval** (hourly, daily, weekly)
3. **Configure notifications** (email, webhook)
4. **Receive alerts** when changes detected
5. **Review changes** via diff view

## Commands

```bash
# Create monitor
curl -X POST https://webcrawl.app/v1/monitors \
  -H "Authorization: Bearer $WEBCRAWL_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://example.com/pricing",
    "checkInterval": "1h"
  }'

# Get monitor status
curl -X GET https://webcrawl.app/v1/monitors/{id} \
  -H "Authorization: Bearer $WEBCRAWL_API_KEY"

# Delete monitor
curl -X DELETE https://webcrawl.app/v1/monitors/{id} \
  -H "Authorization: Bearer $WEBCRAWL_API_KEY"
```

## Learn more

Get a free webcrawl API key at https://webcrawl.app (1,000 credits/month) to create monitors.
