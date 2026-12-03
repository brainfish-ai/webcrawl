"use client";

import { useState, type ReactNode } from "react";
import posthog from "posthog-js";
import { DocsCtaActions } from "../docs/DocsCta";
import { FeatureFigure } from "./Figures";

const SETUP_CMD = `npx webcrawl setup`;

const CLAUDE_CODE_HOSTED = `claude mcp add --transport http webcrawl https://webcrawl.app/mcp`;

const CLAUDE_DESKTOP_LOCAL = `{
  "mcpServers": {
    "webcrawl": {
      "command": "npx",
      "args": ["-y", "@webcrawl/mcp@latest"],
      "env": {
        "WEBCRAWL_MCP_SCHEMA_PROFILE": "compact"
      }
    }
  }
}`;

const GENERIC_MCP = `{
  "mcpServers": {
    "webcrawl": {
      "command": "npx",
      "args": ["-y", "@webcrawl/mcp@latest"],
      "env": {
        "WEBCRAWL_MCP_SCHEMA_PROFILE": "compact"
      }
    }
  }
}`;

const CLOUD_ENV_SNIPPET = `{
  "mcpServers": {
    "webcrawl": {
      "command": "npx",
      "args": ["-y", "@webcrawl/mcp@latest"],
      "env": {
        "WEBCRAWL_API_KEY": "wc_live_...",
        "WEBCRAWL_MCP_SCHEMA_PROFILE": "compact"
      }
    }
  }
}`;

type TabId = "setup" | "claude-desktop" | "claude-code" | "generic";

const TABS: { id: TabId; label: string; code: string; note: ReactNode }[] = [
  {
    id: "setup",
    label: "One command",
    code: SETUP_CMD,
    note: (
      <>
        Registers <code>@webcrawl/mcp</code> for supported agents. Restart your client after it finishes.
      </>
    ),
  },
  {
    id: "claude-desktop",
    label: "Claude Desktop",
    code: CLAUDE_DESKTOP_LOCAL,
    note: (
      <>
        Paste into <code>claude_desktop_config.json</code>, then restart Claude Desktop. Local mode needs no API key.
      </>
    ),
  },
  {
    id: "claude-code",
    label: "Claude Code",
    code: CLAUDE_CODE_HOSTED,
    note: (
      <>
        Adds the hosted MCP at <code>https://webcrawl.app/mcp</code>. Sign in with your email when asked.
      </>
    ),
  },
  {
    id: "generic",
    label: "MCP JSON",
    code: GENERIC_MCP,
    note: (
      <>
        Drop this into any MCP client config. For hosted cloud with a key, add{" "}
        <code>WEBCRAWL_API_KEY</code> under <code>env</code>.
      </>
    ),
  },
];

function capture(event: string, properties?: Record<string, string | number | boolean>) {
  try {
    posthog.capture(event, properties);
  } catch {
    // Analytics must never break the UI.
  }
}

export default function McpQuickstart({ starCount }: { starCount: number | null }) {
  const [tab, setTab] = useState<TabId>("setup");
  const [copied, setCopied] = useState(false);
  const active = TABS.find((t) => t.id === tab) ?? TABS[0];

  async function onCopy() {
    try {
      await navigator.clipboard?.writeText(active.code);
      setCopied(true);
      capture("mcp_quickstart_copy", {
        location: "home_mcp_quickstart",
        tab: active.id,
        snippet_length: active.code.length,
      });
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      // Clipboard can fail without permissions; keep UI quiet.
    }
  }

  return (
    <section className="section mcp-qs" id="mcp">
      <div className="frame mcp-qs-grid">
        <div className="mcp-qs-copy">
          <p className="eyebrow">MCP quickstart</p>
          <h2>Get @webcrawl/mcp running fast.</h2>
          <p className="muted-p">
            We ship a local MCP server on npm so your agent can search, scrape, crawl, map and extract. Start with one
            command, or paste a config into Claude Desktop, Claude Code or any MCP client.
          </p>
          <ul className="mcp-qs-list">
            <li>
              Install with <code>npx webcrawl setup</code> or run <code>npx -y @webcrawl/mcp@latest</code>
            </li>
            <li>
              Optional cloud: set <code>WEBCRAWL_API_KEY</code> or connect to{" "}
              <code>https://webcrawl.app/mcp</code>
            </li>
            <li>
              <a href="/signup">Get an API key</a> free, then star the engine if it helps
            </li>
          </ul>
          <div className="mcp-qs-cta">
            <DocsCtaActions
              starCount={starCount}
              starEvent="mcp_quickstart_star_click"
              apiKeyEvent="mcp_quickstart_api_key_click"
              location="home_mcp_quickstart"
              layout="row"
              ariaLabel="MCP quickstart actions"
            />
            <a href="/docs/mcp" className="fine-link">
              Full MCP quickstart docs
            </a>
          </div>
        </div>

        <div className="mcp-qs-panel">
          <div className="mcp-qs-fig" aria-hidden="true">
            <FeatureFigure name="search" />
          </div>
          <div className="connect mcp-qs-connect">
            <div className="connect-tabs" role="tablist" aria-label="MCP install options">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === t.id}
                  className={tab === t.id ? "on" : ""}
                  onClick={() => setTab(t.id)}
                >
                  {t.label}
                </button>
              ))}
              <span className="spacer" />
              <button type="button" className="link" onClick={onCopy}>
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
            <pre className="connect-code">{active.code}</pre>
            <div className="connect-foot">
              <p className="connect-note">{active.note}</p>
            </div>
          </div>
          <details className="mcp-qs-cloud">
            <summary>Cloud config with API key</summary>
            <pre className="connect-code">{CLOUD_ENV_SNIPPET}</pre>
            <p className="connect-note">
              Get a key at <a href="/signup">webcrawl.app/signup</a>. Local mode is the default and needs nothing else.
            </p>
          </details>
        </div>
      </div>
    </section>
  );
}
