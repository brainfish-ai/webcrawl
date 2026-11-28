"use client";

import { useEffect, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import type { MonacoLanguage } from "../tools/_components/MonacoEditorClient";

const MonacoEditorClient = dynamic(() => import("../tools/_components/MonacoEditorClient"), {
  ssr: false,
});

const MCP_URL = "https://webcrawl.app/mcp";

/** Cursor's one-click install link: the server config travels as base64 JSON. */
const CURSOR_LINK = `cursor://anysphere.cursor-deeplink/mcp/install?name=webcrawl&config=${btoa(
  JSON.stringify({ url: MCP_URL })
)}`;

const svgProps = { viewBox: "0 0 24 24", fill: "currentColor", "aria-hidden": true, className: "logo" } as const;

function OpenAILogo() {
  return (
    <svg {...svgProps} fillRule="evenodd">
      <path d="M9.205 8.658v-2.26c0-.19.072-.333.238-.428l4.543-2.616c.619-.357 1.356-.523 2.117-.523 2.854 0 4.662 2.212 4.662 4.566 0 .167 0 .357-.024.547l-4.71-2.759a.797.797 0 00-.856 0l-5.97 3.473zm10.609 8.8V12.06c0-.333-.143-.57-.429-.737l-5.97-3.473 1.95-1.118a.433.433 0 01.476 0l4.543 2.617c1.309.76 2.189 2.378 2.189 3.948 0 1.808-1.07 3.473-2.76 4.163zM7.802 12.703l-1.95-1.142c-.167-.095-.239-.238-.239-.428V5.899c0-2.545 1.95-4.472 4.591-4.472 1 0 1.927.333 2.712.928L8.23 5.067c-.285.166-.428.404-.428.737v6.898zM12 15.128l-2.795-1.57v-3.33L12 8.658l2.795 1.57v3.33L12 15.128zm1.796 7.23c-1 0-1.927-.332-2.712-.927l4.686-2.712c.285-.166.428-.404.428-.737v-6.898l1.974 1.142c.167.095.238.238.238.428v5.233c0 2.545-1.974 4.472-4.614 4.472zm-5.637-5.303l-4.544-2.617c-1.308-.761-2.188-2.378-2.188-3.948A4.482 4.482 0 014.21 6.327v5.423c0 .333.143.571.428.738l5.947 3.449-1.95 1.118a.432.432 0 01-.476 0zm-.262 3.9c-2.688 0-4.662-2.021-4.662-4.519 0-.19.024-.38.047-.57l4.686 2.71c.286.167.571.167.856 0l5.97-3.448v2.26c0 .19-.07.333-.237.428l-4.543 2.616c-.619.357-1.356.523-2.117.523zm5.899 2.83a5.947 5.947 0 005.827-4.756C22.287 18.339 24 15.84 24 13.296c0-1.665-.713-3.282-1.998-4.448.119-.5.19-.999.19-1.498 0-3.401-2.759-5.947-5.946-5.947-.642 0-1.26.095-1.88.31A5.962 5.962 0 0010.205 0a5.947 5.947 0 00-5.827 4.757C1.713 5.447 0 7.945 0 10.49c0 1.666.713 3.283 1.998 4.448-.119.5-.19 1-.19 1.499 0 3.401 2.759 5.946 5.946 5.946.642 0 1.26-.095 1.88-.309a5.96 5.96 0 004.162 1.713z" />
    </svg>
  );
}

function CursorLogo() {
  return (
    <svg {...svgProps}>
      <path d="M11.503.131 1.891 5.678a.84.84 0 0 0-.42.726v11.188c0 .3.162.575.42.724l9.609 5.55a1 1 0 0 0 .998 0l9.61-5.55a.84.84 0 0 0 .42-.724V6.404a.84.84 0 0 0-.42-.726L12.497.131a1.01 1.01 0 0 0-.996 0M2.657 6.338h18.55c.263 0 .43.287.297.515L12.23 22.918c-.062.107-.229.064-.229-.06V12.335a.59.59 0 0 0-.295-.51l-9.11-5.257c-.109-.063-.064-.23.061-.23" />
    </svg>
  );
}

function AnthropicLogo() {
  return (
    <svg {...svgProps}>
      <path d="M17.3041 3.541h-3.6718l6.696 16.918H24Zm-10.6082 0L0 20.459h3.7442l1.3693-3.5527h7.0052l1.3693 3.5528h3.7442L10.5363 3.5409Zm-.3712 10.2232 2.2914-5.9456 2.2914 5.9456Z" />
    </svg>
  );
}

interface TabDef {
  label: string;
  logo?: ReactNode;
  soon?: boolean;
  note: ReactNode;
  code: string;
  action?: { href: string; label: string };
}

const TABS: Record<string, TabDef> = {
  ChatGPT: {
    label: "ChatGPT",
    logo: <OpenAILogo />,
    note: "Needs a ChatGPT plan with custom connectors. Sign in with your Webcrawl email when asked.",
    code: `Settings > Connectors > Advanced
Turn on Developer mode, then Create

Name   webcrawl
URL    ${MCP_URL}
Auth   OAuth`,
  },
  Cursor: {
    label: "Cursor",
    logo: <CursorLogo />,
    note: "Cursor opens, you approve, and Webcrawl signs you in. Or paste the JSON into .cursor/mcp.json.",
    code: `{
  "mcpServers": {
    "webcrawl": {
      "url": "${MCP_URL}"
    }
  }
}`,
    action: { href: CURSOR_LINK, label: "Add to Cursor" },
  },
  Claude: {
    label: "Claude",
    logo: <AnthropicLogo />,
    note: "In Claude on the web or desktop, add a custom connector with the same URL: Settings > Connectors.",
    code: `claude mcp add --transport http webcrawl ${MCP_URL}`,
  },
  CLI: {
    label: "CLI",
    soon: true,
    note: "Let coding agents call the web from the terminal.",
    code: `npx webcrawl login
npx webcrawl search "Sony WH-1000XM5" --category shopping
npx webcrawl scrape https://ballet.dev --format markdown`,
  },
  API: {
    label: "API",
    note: "One REST call from any language.",
    code: `curl https://webcrawl.app/v1/search \\
  -H "Authorization: Bearer $WEBCRAWL_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"query":"Sony WH-1000XM5","category":"shopping"}'`,
  },
};
type Tab = keyof typeof TABS;

const TAB_LANG: Record<Tab, MonacoLanguage> = {
  Cursor: "json",
  "Claude Code": "shell",
  Codex: "shell",
  CLI: "shell",
  API: "shell",
};

export function AgentConnect() {
  const [tab, setTab] = useState<Tab>("Cursor");
  const [copied, setCopied] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [editorReady, setEditorReady] = useState(false);
  const t = TABS[tab];
  const lineCount = Math.max(4, t.code.split("\n").length);
  const estimatedHeight = lineCount * 20 + 28;
  const [contentHeight, setContentHeight] = useState(estimatedHeight);

  useEffect(() => {
    setContentHeight(estimatedHeight);
  }, [estimatedHeight]);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 640);
    checkMobile();
    setMounted(true);
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  return (
    <div className="connect">
      <div className="connect-tabs" role="tablist" aria-label="Connect">
        {(Object.keys(TABS) as Tab[]).map((k) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>
            {TABS[k].logo}
            {TABS[k].label}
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
      {!mounted || isMobile ? (
        <pre className="connect-code">{t.code}</pre>
      ) : (
        <div
          className="tool-snippet-editor"
          style={{ height: `${Math.max(140, estimatedHeight, contentHeight)}px` }}
        >
          <MonacoEditorClient
            value={t.code}
            language={TAB_LANG[tab]}
            readOnly
            hideLineNumbers
            hideScrollbars
            lineHeight={20}
            onContentHeightChange={setContentHeight}
            onReady={() => setEditorReady(true)}
          />
          {!editorReady && (
            <pre className="tool-snippet-pre tool-snippet-pre-overlay" aria-hidden="true">
              <code>{t.code}</code>
            </pre>
          )}
        </div>
      )}
      <div className="connect-foot">
        {t.action && (
          <a className="connect-action" href={t.action.href}>
            {t.logo}
            {t.action.label}
          </a>
        )}
        <p className="connect-note">{t.note}</p>
      </div>
    </div>
  );
}
