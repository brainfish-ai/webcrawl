"use client";

import { useState } from "react";

type ScrapeOk = {
  success: true;
  url: string;
  title?: string;
  markdown: string;
  markdownBytes: number;
  htmlBytes?: number;
  remainingIp?: number;
  remainingDaily?: number;
};

type MapOk = {
  success: true;
  url: string;
  links: string[];
  remainingIp?: number;
  remainingDaily?: number;
};

type LlmsOk = {
  success: true;
  url: string;
  linksFound: number;
  entries: { url: string; title: string; summary?: string }[];
  llmsTxt: string;
  llmsFullTxt: string;
  remainingIp?: number;
  remainingDaily?: number;
};

type Err = {
  success: false;
  error: string;
  signupUrl?: string;
};

async function postJson<T>(path: string, url: string): Promise<T | Err> {
  const res = await fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ url }),
  });
  const data = (await res.json()) as T | Err;
  return data;
}

function downloadText(filename: string, text: string, type = "text/plain;charset=utf-8") {
  const blob = new Blob([text], { type });
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(href);
}

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function ErrorBox({ err }: { err: Err }) {
  return (
    <div className="tool-error" role="alert">
      <p>{err.error}</p>
      {err.signupUrl ? (
        <p>
          <a href={err.signupUrl}>Create a free account</a> for 1,000 credits a month.
        </p>
      ) : null}
    </div>
  );
}

function UrlForm({
  placeholder,
  busy,
  onSubmit,
  buttonLabel,
}: {
  placeholder: string;
  busy: boolean;
  onSubmit: (url: string) => void;
  buttonLabel: string;
}) {
  const [url, setUrl] = useState("https://");
  return (
    <form
      className="tool-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy) onSubmit(url.trim());
      }}
    >
      <input
        type="url"
        name="url"
        required
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        placeholder={placeholder}
        aria-label="Website URL"
      />
      <button className="btn btn-violet" type="submit" disabled={busy}>
        {busy ? "Working…" : buttonLabel}
      </button>
    </form>
  );
}

export function MarkdownToolWidget({
  endpoint = "/api/tools/scrape",
  buttonLabel = "Convert to Markdown",
  placeholder = "https://example.com/docs",
}: {
  endpoint?: string;
  buttonLabel?: string;
  placeholder?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<Err | null>(null);
  const [result, setResult] = useState<ScrapeOk | null>(null);
  const [copied, setCopied] = useState(false);

  return (
    <div className="tool-widget">
      <UrlForm
        placeholder={placeholder}
        busy={busy}
        buttonLabel={buttonLabel}
        onSubmit={async (url) => {
          setBusy(true);
          setErr(null);
          setResult(null);
          setCopied(false);
          const data = await postJson<ScrapeOk>(endpoint, url);
          setBusy(false);
          if (!data.success) setErr(data);
          else setResult(data);
        }}
      />
      <p className="tool-note">
        Free capped preview. The house API key never leaves the server. Sign up when you need volume.
      </p>
      {err ? <ErrorBox err={err} /> : null}
      {result ? (
        <div className="tool-result">
          <div className="tool-stats">
            {result.title ? <span>Title: {result.title}</span> : null}
            <span>Markdown: {result.markdownBytes.toLocaleString("en")} bytes</span>
            {result.htmlBytes != null ? (
              <span>HTML: {result.htmlBytes.toLocaleString("en")} bytes</span>
            ) : (
              <span>HTML size: not returned by this response</span>
            )}
          </div>
          <div className="tool-actions">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={async () => {
                const ok = await copyText(result.markdown);
                setCopied(ok);
              }}
            >
              {copied ? "Copied" : "Copy Markdown"}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => downloadText("page.md", result.markdown, "text/markdown;charset=utf-8")}
            >
              Download .md
            </button>
            <a className="btn btn-sm btn-ink" href="/signup">
              Get API key
            </a>
          </div>
          <pre className="tool-preview">{result.markdown}</pre>
        </div>
      ) : null}
    </div>
  );
}

export function UrlExtractorWidget() {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<Err | null>(null);
  const [result, setResult] = useState<MapOk | null>(null);

  return (
    <div className="tool-widget">
      <UrlForm
        placeholder="https://example.com"
        busy={busy}
        buttonLabel="Extract URLs"
        onSubmit={async (url) => {
          setBusy(true);
          setErr(null);
          setResult(null);
          const data = await postJson<MapOk>("/api/tools/map", url);
          setBusy(false);
          if (!data.success) setErr(data);
          else setResult(data);
        }}
      />
      <p className="tool-note">Uses POST /v1/map under a server-side rate limit. CSV download includes the previewed URLs.</p>
      {err ? <ErrorBox err={err} /> : null}
      {result ? (
        <div className="tool-result">
          <div className="tool-stats">
            <span>{result.links.length} URLs in preview</span>
          </div>
          <div className="tool-actions">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                const csv = ["url", ...result.links.map((u) => `"${u.replace(/"/g, '""')}"`)].join("\n");
                downloadText("urls.csv", csv, "text/csv;charset=utf-8");
              }}
            >
              Download CSV
            </button>
            <a className="btn btn-sm btn-ink" href="/signup">
              Get API key
            </a>
          </div>
          <div className="tool-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>URL</th>
                </tr>
              </thead>
              <tbody>
                {result.links.map((u, i) => (
                  <tr key={u}>
                    <td>{i + 1}</td>
                    <td>
                      <a href={u} target="_blank" rel="noopener noreferrer">
                        {u}
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function LlmsTxtWidget() {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<Err | null>(null);
  const [result, setResult] = useState<LlmsOk | null>(null);
  const [tab, setTab] = useState<"llms" | "full">("llms");

  const text = result ? (tab === "llms" ? result.llmsTxt : result.llmsFullTxt) : "";

  return (
    <div className="tool-widget">
      <UrlForm
        placeholder="https://example.com"
        busy={busy}
        buttonLabel="Generate llms.txt"
        onSubmit={async (url) => {
          setBusy(true);
          setErr(null);
          setResult(null);
          const data = await postJson<LlmsOk>("/api/tools/llms-txt", url);
          setBusy(false);
          if (!data.success) setErr(data);
          else setResult(data);
        }}
      />
      <p className="tool-note">
        Maps the site, scrapes a small set of titles, and drafts llms.txt plus llms-full.txt. Compare with our{" "}
        <a href="/llms.txt">/llms.txt</a>.
      </p>
      {err ? <ErrorBox err={err} /> : null}
      {result ? (
        <div className="tool-result">
          <div className="tool-stats">
            <span>{result.linksFound} URLs discovered</span>
            <span>{result.entries.length} titles scraped</span>
          </div>
          <div className="tool-actions">
            <button type="button" className={`btn btn-sm ${tab === "llms" ? "btn-ink" : "btn-ghost"}`} onClick={() => setTab("llms")}>
              llms.txt
            </button>
            <button type="button" className={`btn btn-sm ${tab === "full" ? "btn-ink" : "btn-ghost"}`} onClick={() => setTab("full")}>
              llms-full.txt
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => copyText(text)}>
              Copy
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => downloadText(tab === "llms" ? "llms.txt" : "llms-full.txt", text)}
            >
              Download
            </button>
            <a className="btn btn-sm btn-violet" href="/signup">
              Get API key
            </a>
          </div>
          <pre className="tool-preview">{text}</pre>
        </div>
      ) : null}
    </div>
  );
}
