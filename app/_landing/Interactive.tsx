"use client";

import { useState } from "react";

const TABS = {
  MCP: {
    soon: true,
    note: "Add to Claude, Cursor, Windsurf or any MCP client.",
    code: `{
  "mcpServers": {
    "webcrawl": {
      "url": "https://webcrawl.app/mcp",
      "headers": { "Authorization": "Bearer $WEBCRAWL_KEY" }
    }
  }
}`,
  },
  CLI: {
    soon: true,
    note: "Let coding agents call the web from the terminal.",
    code: `npx webcrawl login
npx webcrawl search "Sony WH-1000XM5" --category shopping
npx webcrawl scrape https://ballet.dev --format markdown`,
  },
  API: {
    soon: false,
    note: "One REST call from any language.",
    code: `curl https://webcrawl.app/v1/search \\
  -H "Authorization: Bearer $WEBCRAWL_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"query":"Sony WH-1000XM5","category":"shopping"}'`,
  },
} as const;
type Tab = keyof typeof TABS;

export function AgentConnect() {
  const [tab, setTab] = useState<Tab>("MCP");
  const [copied, setCopied] = useState(false);
  const t = TABS[tab];
  return (
    <div className="connect">
      <div className="connect-tabs" role="tablist" aria-label="Connect">
        {(Object.keys(TABS) as Tab[]).map((k) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>
            {k}
            {TABS[k].soon && <span className="soon">Soon</span>}
          </button>
        ))}
        <span className="spacer" />
        <button
          className="link"
          onClick={() =>
            navigator.clipboard?.writeText(t.code).then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 1200);
            })
          }
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="connect-code">{t.code}</pre>
      <p className="connect-note">{t.note}</p>
    </div>
  );
}
