# Use Webcrawl from AI tools

Connect Webcrawl to an AI assistant so it can search, read pages and parse files for you.

## Hosted connection

Add this to your assistant's MCP settings:

```json
{ "mcpServers": { "webcrawl": { "url": "https://webcrawl.app/mcp" } } }
```

You'll be asked to sign in the first time.

## Run it on your computer

```json
{
  "mcpServers": {
    "webcrawl": {
      "command": "npx",
      "args": ["-y", "@webcrawl/mcp"],
      "env": { "WEBCRAWL_API_KEY": "YOUR_API_KEY" }
    }
  }
}
```

Anything that can read this file can read your key. Use a key with a low credit limit.

## What the assistant can do

Search the web, read a page, map or crawl a site (up to 25 pages), extract data, parse files, rank documents, and list search categories. Long output is trimmed to fit.

Every call uses credits from your account. See [Credits and usage](../07-account-and-billing/credits-and-usage.md).
