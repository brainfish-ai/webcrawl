# webcrawl — Webcrawl Anything CLI

**Crawl, search, and extract structured evidence from any website, SPA, PDF, Office file, YouTube video, GitHub repo, ArXiv paper, shopping offer, travel fare, or CVE advisory — from a single CLI and MCP server.**

## Quickstart

One command registers the `@webcrawl/mcp` server and installs the `webcrawl-anything` Agent Skill (`SKILL.md`) for Claude Code, Cursor, and Codex:

```bash
npx webcrawl setup
npx webcrawl doctor
```

## CLI Commands

```bash
# List all supported targets and their requirements
npx webcrawl targets

# Scrape any website, GitHub repo, ArXiv paper, PDF, or YouTube video
npx webcrawl scrape https://github.com/torvalds/linux
npx webcrawl scrape https://arxiv.org/abs/1706.03762

# Search the web or structured verticals
npx webcrawl search "react 19 compiler" -n 5
npx webcrawl search "sony wh-1000xm5" -c shopping
npx webcrawl search "boutique hotels in shibuya" -c hotels
npx webcrawl search "CVE-2024-3094 xz utils" -c security --sub cve

# Discover URLs and crawl multi-page documentation
npx webcrawl map https://docs.stripe.com --filter webhook -n 50
npx webcrawl crawl https://docs.stripe.com/webhooks -n 5

# Connect to webcrawl.app cloud for managed stealth browsers & global cache
npx webcrawl login
npx webcrawl whoami
```

## Documentation & Source

- **GitHub Repository:** [brainfish-ai/webcrawl-anything](https://github.com/brainfish-ai/webcrawl-anything)
- **Cloud Platform:** [https://webcrawl.app](https://webcrawl.app)
- **License:** MIT
