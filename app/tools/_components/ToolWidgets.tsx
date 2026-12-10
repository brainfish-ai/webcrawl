"use client";

import { useState, useEffect, useRef } from "react";
import type TurndownService from "turndown";
import {
  extractPdfPageText,
  formatPdfPagesMarkdown,
  normalizeDocxHtmlForMarkdown,
  type PdfTextItemLike,
} from "../../../src/tools/browser-convert";
import {
  buildSitemapXml,
  type BrokenLinkEntry,
  type SitemapChangeFreq,
} from "../../../src/tools/sitemap-xml";
import type { AgentReadinessOk } from "../../../src/tools/agent-readiness";
import { copyText } from "./clipboard";
import { MonacoEditor } from "./MonacoEditor";
import TurnstileField from "../../_auth/TurnstileField";
import { captureClientEvent } from "./posthog-client";

type ScrapeOk = {
  success: true;
  url: string;
  title?: string;
  markdown: string;
  markdownBytes: number;
  htmlBytes?: number;
  remainingIp?: number;
  remainingFp?: number;
  remainingDaily?: number;
};

type MapOk = {
  success: true;
  url: string;
  links: string[];
  remainingIp?: number;
  remainingFp?: number;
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
  remainingFp?: number;
  remainingDaily?: number;
};

type BlockedInfo = {
  target: string;
  httpStatus?: number;
  statusText?: string;
  kind: "challenge" | "forbidden" | "rate_limited" | "timeout" | "unreachable";
  provider: {
    id: string;
    name: string;
    confidence: "confirmed" | "likely" | "unknown";
    signals: string[];
    fix: string;
    docsUrl?: string;
  };
};

type Err = {
  success: false;
  error: string;
  code?: string;
  retryAfterSec?: number;
  signupUrl?: string;
  blocked?: BlockedInfo;
};

function getClientFingerprint(): string {
  if (typeof window === "undefined") return "";
  try {
    const key = "wc_tools_fp";
    const existing = window.localStorage.getItem(key);
    if (existing) return existing;
    const raw = [
      navigator.userAgent,
      navigator.language,
      screen?.width ?? 0,
      screen?.height ?? 0,
      Intl.DateTimeFormat().resolvedOptions().timeZone || "",
      Math.random().toString(36).slice(2, 10),
    ].join("|");
    let hash = 2166136261;
    for (let i = 0; i < raw.length; i++) {
      hash ^= raw.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const fp = `fp_${(hash >>> 0).toString(36)}`;
    window.localStorage.setItem(key, fp);
    return fp;
  } catch {
    return "";
  }
}

async function postJson<T>(
  path: string,
  url: string,
  turnstileToken?: string
): Promise<T | Err> {
  try {
    const fp = getClientFingerprint();
    const headers: Record<string, string> = { "content-type": "application/json" };
    if (fp) headers["x-webcrawl-fp"] = fp;
    const body: Record<string, string> = { url };
    if (turnstileToken) body["cf-turnstile-response"] = turnstileToken;
    const res = await fetch(path, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });
    const text = await res.text();
    try {
      const data = JSON.parse(text) as T | Err;
      if (data && typeof data === "object" && "success" in data) {
        return data;
      }
      return {
        success: false,
        error: res.ok ? "Unexpected response from server." : `Request failed (${res.status}).`,
      };
    } catch {
      return {
        success: false,
        error: res.ok ? "Invalid response from server." : `Request failed (${res.status}). Please try again.`,
      };
    }
  } catch (e) {
    return {
      success: false,
      error: (e as Error).message || "Network error. Please check your connection and try again.",
    };
  }
}

function markdownFilenameFrom(name: string, fallback = "output.md"): string {
  const base = name.trim().replace(/\.(pdf|docx|html?)$/i, "");
  return base ? `${base}.md` : fallback;
}

function downloadText(filename: string, text: string, type = "text/plain;charset=utf-8") {
  const blob = new Blob([text], { type });
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(href), 1000);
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
  initialUrl,
}: {
  placeholder: string;
  busy: boolean;
  onSubmit: (url: string) => void;
  buttonLabel: string;
  initialUrl?: string;
}) {
  const [url, setUrl] = useState(initialUrl || "https://");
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
  buttonLabel = "Convert",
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
  const [url, setUrl] = useState("https://");

  const handleSubmit = async () => {
    if (busy || !url.trim() || url === "https://") return;
    setBusy(true);
    setErr(null);
    setResult(null);
    setCopied(false);
    try {
      const data = await postJson<ScrapeOk>(endpoint, url.trim());
      if (!data.success) setErr(data);
      else setResult(data);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="tool-widget">
      <div className="tool-pane">
        <div className="tool-pane-header">
          <span className="tool-pane-label">URL Input</span>
          {busy && <span className="tool-status-badge loading"><span className="tool-spinner" /> Loading</span>}
        </div>
        <div className="tool-url-input">
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") handleSubmit(); }}
            placeholder={placeholder}
          />
          <button onClick={handleSubmit} disabled={busy || !url.trim() || url === "https://"}>
            {busy ? "Loading…" : buttonLabel}
          </button>
        </div>
        <div className="tool-pane-body">
          {!result && !err && !busy ? (
            <div className="tool-empty-state">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
              </svg>
              <p>Paste a URL above to convert</p>
            </div>
          ) : err ? (
            <div className="tool-empty-state">
              <p style={{ color: "#b42318" }}>{err.error}</p>
              {err.signupUrl && <a href={err.signupUrl} style={{ fontSize: "13px", marginTop: "8px", display: "block" }}>Sign up for 1,000 free credits</a>}
            </div>
          ) : null}
        </div>
      </div>
      <div className="tool-pane">
        <div className="tool-pane-header">
          <span className="tool-pane-label">Markdown Output</span>
          {result && <span className="tool-pane-label">{result.markdownBytes.toLocaleString("en")} bytes</span>}
        </div>
        {result?.title && (
          <div className="tool-stats-row">
            <span>{result.title}</span>
            {typeof result.remainingFp === "number" && (
              <span style={{ marginLeft: "auto" }}>
                {result.remainingFp} free {result.remainingFp === 1 ? "run" : "runs"} left · <a href="/signup">Sign up</a>
              </span>
            )}
          </div>
        )}
        <div className="tool-pane-body">
          {result ? (
            <MonacoEditor
              value={result.markdown}
              language="markdown"
              readOnly
              height="100%"
            />
          ) : (
            <div className="tool-empty-state">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <p>Markdown will appear here</p>
            </div>
          )}
        </div>
        {result && (
          <div className="tool-actions-row">
            <button
              type="button"
              className="tool-action-btn primary"
              onClick={async () => {
                const ok = await copyText(result.markdown);
                setCopied(ok);
                setTimeout(() => setCopied(false), 2000);
              }}
            >
              {copied ? "✓ Copied" : "Copy"}
            </button>
            <button
              type="button"
              className="tool-action-btn"
              onClick={() => downloadText("page.md", result.markdown, "text/markdown;charset=utf-8")}
            >
              Download .md
            </button>
            <a className="tool-action-btn" href="/signup">Get API key</a>
          </div>
        )}
      </div>
    </div>
  );
}

export function UrlExtractorWidget() {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<Err | null>(null);
  const [result, setResult] = useState<MapOk | null>(null);

  return (
    <div className="tool-widget-stack">
      <UrlForm
        placeholder="https://example.com"
        busy={busy}
        buttonLabel="Extract URLs"
        onSubmit={async (url) => {
          setBusy(true);
          setErr(null);
          setResult(null);
          try {
            const data = await postJson<MapOk>("/api/tools/map", url);
            if (!data.success) setErr(data);
            else setResult(data);
          } finally {
            setBusy(false);
          }
        }}
      />
      <p className="tool-note">Uses POST /v1/map under a server-side rate limit. CSV download includes the previewed URLs.</p>
      {err ? <ErrorBox err={err} /> : null}
      {result ? (
        <div className="tool-result">
          <div className="tool-stats">
            <span>{result.links.length} URLs in preview</span>
            {typeof result.remainingFp === "number" && (
              <span>{result.remainingFp} free {result.remainingFp === 1 ? "run" : "runs"} left</span>
            )}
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
  const [copied, setCopied] = useState(false);

  const text = result ? (tab === "llms" ? result.llmsTxt : result.llmsFullTxt) : "";

  return (
    <div className="tool-widget-stack">
      <UrlForm
        placeholder="https://example.com"
        busy={busy}
        buttonLabel="Generate llms.txt"
        onSubmit={async (url) => {
          setBusy(true);
          setErr(null);
          setResult(null);
          setCopied(false);
          try {
            const data = await postJson<LlmsOk>("/api/tools/llms-txt", url);
            if (!data.success) setErr(data);
            else setResult(data);
          } finally {
            setBusy(false);
          }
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
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={async () => {
                const ok = await copyText(text);
                setCopied(ok);
                setTimeout(() => setCopied(false), 2000);
              }}
            >
              {copied ? "✓ Copied" : "Copy"}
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

export function HtmlToMarkdownWidget() {
  const [html, setHtml] = useState("");
  const [markdown, setMarkdown] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [turndown, setTurndown] = useState<TurndownService | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [{ default: TurndownService }, gfmPlugin] = await Promise.all([
          import("turndown"),
          import("turndown-plugin-gfm"),
        ]);
        if (mounted) {
          const td = new TurndownService({ headingStyle: "atx", codeBlockStyle: "fenced" });
          td.use(gfmPlugin.gfm);
          setTurndown(td);
        }
      } catch (err) {
        if (mounted) {
          setError("Failed to load converter: " + (err as Error).message);
        }
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!html.trim()) {
      setMarkdown("");
      setError("");
      return;
    }
    if (!turndown) {
      return;
    }
    
    setBusy(true);
    setError("");
    
    const timer = setTimeout(() => {
      try {
        const md = turndown.turndown(html.trim());
        setMarkdown(md);
        setBusy(false);
      } catch (e) {
        setError("Conversion error: " + (e as Error).message);
        setMarkdown("");
        setBusy(false);
      }
    }, 300);
    
    return () => clearTimeout(timer);
  }, [html, turndown]);

  return (
    <div className="tool-widget">
      <div className="tool-pane">
        <div className="tool-pane-header">
          <span className="tool-pane-label">HTML Input</span>
          {busy && <span className="tool-status-badge loading"><span className="tool-spinner" /> Converting</span>}
        </div>
        <div className="tool-pane-body">
          <MonacoEditor
            value={html}
            onChange={setHtml}
            language="html"
            placeholder="<h1>Paste your HTML here</h1>
<p>It converts <strong>instantly</strong> as you type.</p>
<ul>
  <li>Headings</li>
  <li>Lists</li>
  <li>Links and <code>code</code></li>
</ul>"
            height="100%"
          />
        </div>
      </div>
      <div className="tool-pane">
        <div className="tool-pane-header">
          <span className="tool-pane-label">Markdown Output</span>
          {markdown && <span className="tool-pane-label">{markdown.length.toLocaleString("en")} chars</span>}
        </div>
        <div className="tool-pane-body">
          {error ? (
            <div className="tool-empty-state" style={{ color: "#b42318" }}>
              <p>{error}</p>
            </div>
          ) : (
            <MonacoEditor
              value={markdown}
              language="markdown"
              readOnly
              placeholder="Markdown output will appear here"
              height="100%"
            />
          )}
        </div>
        {markdown && (
          <div className="tool-actions-row">
            <button
              type="button"
              className="tool-action-btn primary"
              onClick={async () => {
                const ok = await copyText(markdown);
                setCopied(ok);
                setTimeout(() => setCopied(false), 2000);
              }}
            >
              {copied ? "✓ Copied" : "Copy"}
            </button>
            <button
              type="button"
              className="tool-action-btn"
              onClick={() => downloadText("output.md", markdown, "text/markdown;charset=utf-8")}
            >
              Download .md
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function PdfUploadWidget() {
  const [markdown, setMarkdown] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [fileName, setFileName] = useState("");
  const [pageCount, setPageCount] = useState(0);
  const [error, setError] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const reset = () => {
    setMarkdown("");
    setFileName("");
    setPageCount(0);
    setError("");
    setCopied(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const convert = async (file: File) => {
    setBusy(true);
    setCopied(false);
    setMarkdown("");
    setError("");
    setFileName(file.name);
    setPageCount(0);

    try {
      const pdfjs = await import("pdfjs-dist");
      pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjs.getDocument({ data: arrayBuffer }).promise;
      setPageCount(pdf.numPages);

      const pages: Array<{ pageNumber: number; text: string }> = [];
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const textContent = await page.getTextContent();
        const pageText = extractPdfPageText(textContent.items as PdfTextItemLike[]);
        pages.push({ pageNumber: i, text: pageText });
      }

      if (pages.every((p) => !p.text.trim())) {
        setError("No selectable text found in this PDF (it may be scanned images). Use the API path below for OCR.");
      } else {
        setMarkdown(formatPdfPagesMarkdown(pages));
      }
    } catch (e) {
      setError(`Failed to extract PDF: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (!file) return;
    if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
      convert(file);
    } else {
      setFileName(file.name);
      setMarkdown("");
      setPageCount(0);
      setError("Please upload a .pdf file.");
    }
  };

  return (
    <div className="tool-widget">
      <div className="tool-pane">
        <div className="tool-pane-header">
          <span className="tool-pane-label">Upload PDF</span>
          {busy && <span className="tool-status-badge loading"><span className="tool-spinner" /> Extracting</span>}
        </div>
        <div className="tool-pane-body">
          {!fileName ? (
            <div
              className={`tool-upload-zone ${dragOver ? "drag-over" : ""}`}
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
            >
              <div className="tool-upload-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                  <path d="M12 3v6h6" />
                </svg>
              </div>
              <div className="tool-upload-text">
                <p>Drop PDF here or click to browse</p>
                <small>Converts locally in your browser</small>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,application/pdf"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) convert(file);
                }}
              />
            </div>
          ) : busy ? (
            <div className="tool-empty-state">
              <span className="tool-spinner" style={{ width: "32px", height: "32px", borderWidth: "2px" }} />
              <p>Extracting text from {fileName}...</p>
            </div>
          ) : (
            <div className="tool-empty-state">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                <path d="M12 3v6h6" />
              </svg>
              <p>{fileName}</p>
              {pageCount > 0 && <small>{pageCount} pages</small>}
              <button
                type="button"
                className="tool-action-btn"
                onClick={reset}
                style={{ marginTop: "12px" }}
              >
                Upload another
              </button>
            </div>
          )}
        </div>
      </div>
      <div className="tool-pane">
        <div className="tool-pane-header">
          <span className="tool-pane-label">Markdown Output</span>
          {markdown && <span className="tool-pane-label">{markdown.length.toLocaleString("en")} chars</span>}
        </div>
        {pageCount > 0 && (
          <div className="tool-stats-row">
            <span>{fileName}</span>
            <span>{pageCount} pages</span>
          </div>
        )}
        <div className="tool-pane-body">
          {error ? (
            <div className="tool-empty-state" style={{ color: "#b42318" }}>
              <p>{error}</p>
            </div>
          ) : markdown ? (
            <MonacoEditor
              value={markdown}
              language="markdown"
              readOnly
              height="100%"
            />
          ) : (
            <div className="tool-empty-state">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <p>Upload a PDF to see Markdown here</p>
            </div>
          )}
        </div>
        {markdown && (
          <div className="tool-actions-row">
            <button
              type="button"
              className="tool-action-btn primary"
              onClick={async () => {
                const ok = await copyText(markdown);
                setCopied(ok);
                setTimeout(() => setCopied(false), 2000);
              }}
            >
              {copied ? "✓ Copied" : "Copy"}
            </button>
            <button
              type="button"
              className="tool-action-btn"
              onClick={() => downloadText(markdownFilenameFrom(fileName), markdown, "text/markdown;charset=utf-8")}
            >
              Download .md
            </button>
            <button
              type="button"
              className="tool-action-btn"
              onClick={reset}
            >
              Upload New
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function DocxToMarkdownWidget() {
  const [markdown, setMarkdown] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const reset = () => {
    setMarkdown("");
    setFileName("");
    setError("");
    setCopied(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const convert = async (file: File) => {
    setBusy(true);
    setCopied(false);
    setMarkdown("");
    setError("");
    setFileName(file.name);

    try {
      const [{ default: mammoth }, { default: TurndownService }, gfmPlugin] = await Promise.all([
        import("mammoth"),
        import("turndown"),
        import("turndown-plugin-gfm"),
      ]);

      const arrayBuffer = await file.arrayBuffer();
      const result = await mammoth.convertToHtml({ arrayBuffer });
      const html = normalizeDocxHtmlForMarkdown(result.value);

      const td = new TurndownService({ headingStyle: "atx", codeBlockStyle: "fenced" });
      td.use(gfmPlugin.gfm);
      const md = td.turndown(html);
      if (!md.trim()) {
        setError("No text content found in this .docx file.");
      } else {
        setMarkdown(md);
      }
    } catch (e) {
      setError(`Failed to convert DOCX: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (!file) return;
    if (file.name.toLowerCase().endsWith(".docx")) {
      convert(file);
    } else {
      setFileName(file.name);
      setMarkdown("");
      setError("Please upload a .docx file.");
    }
  };

  return (
    <div className="tool-widget">
      <div className="tool-pane">
        <div className="tool-pane-header">
          <span className="tool-pane-label">Upload DOCX</span>
          {busy && <span className="tool-status-badge loading"><span className="tool-spinner" /> Converting</span>}
        </div>
        <div className="tool-pane-body">
          {!fileName ? (
            <div
              className={`tool-upload-zone ${dragOver ? "drag-over" : ""}`}
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
            >
              <div className="tool-upload-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <div className="tool-upload-text">
                <p>Drop .docx here or click to browse</p>
                <small>Converts locally in your browser</small>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) convert(file);
                }}
              />
            </div>
          ) : busy ? (
            <div className="tool-empty-state">
              <span className="tool-spinner" style={{ width: "32px", height: "32px", borderWidth: "2px" }} />
              <p>Converting {fileName}...</p>
            </div>
          ) : (
            <div className="tool-empty-state">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <p>{fileName}</p>
              <button
                type="button"
                className="tool-action-btn"
                onClick={reset}
                style={{ marginTop: "12px" }}
              >
                Upload another
              </button>
            </div>
          )}
        </div>
      </div>
      <div className="tool-pane">
        <div className="tool-pane-header">
          <span className="tool-pane-label">Markdown Output</span>
          {markdown && <span className="tool-pane-label">{markdown.length.toLocaleString("en")} chars</span>}
        </div>
        {fileName && (
          <div className="tool-stats-row">
            <span>{fileName}</span>
          </div>
        )}
        <div className="tool-pane-body">
          {error ? (
            <div className="tool-empty-state" style={{ color: "#b42318" }}>
              <p>{error}</p>
            </div>
          ) : markdown ? (
            <MonacoEditor
              value={markdown}
              language="markdown"
              readOnly
              height="100%"
            />
          ) : (
            <div className="tool-empty-state">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <p>Upload a .docx file to see Markdown here</p>
            </div>
          )}
        </div>
        {markdown && (
          <div className="tool-actions-row">
            <button
              type="button"
              className="tool-action-btn primary"
              onClick={async () => {
                const ok = await copyText(markdown);
                setCopied(ok);
                setTimeout(() => setCopied(false), 2000);
              }}
            >
              {copied ? "✓ Copied" : "Copy"}
            </button>
            <button
              type="button"
              className="tool-action-btn"
              onClick={() => downloadText(markdownFilenameFrom(fileName), markdown, "text/markdown;charset=utf-8")}
            >
              Download .md
            </button>
            <button
              type="button"
              className="tool-action-btn"
              onClick={reset}
            >
              Upload New
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

type BrokenLinksOk = {
  success: true;
  url: string;
  checked: number;
  discovered: number;
  summary: { total: number; ok: number; redirects: number; broken: number };
  results: BrokenLinkEntry[];
  remainingIp?: number;
  remainingFp?: number;
  remainingDaily?: number;
};

export function SitemapGeneratorWidget() {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<Err | null>(null);
  const [result, setResult] = useState<MapOk | null>(null);
  const [includeLastmod, setIncludeLastmod] = useState(true);
  const [changefreq, setChangefreq] = useState<SitemapChangeFreq>("weekly");
  const [copied, setCopied] = useState(false);

  const today = new Date().toISOString().slice(0, 10);
  const xml = result
    ? buildSitemapXml(result.links, {
        lastmod: includeLastmod ? today : undefined,
        changefreq,
      })
    : "";

  return (
    <div className="tool-widget-stack">
      <UrlForm
        placeholder="https://example.com"
        busy={busy}
        buttonLabel="Generate sitemap"
        onSubmit={async (url) => {
          setBusy(true);
          setErr(null);
          setResult(null);
          try {
            const data = await postJson<MapOk>("/api/tools/map", url);
            if (!data.success) setErr(data);
            else setResult(data);
          } finally {
            setBusy(false);
          }
        }}
      />
      <div className="tool-actions" style={{ alignItems: "center" }}>
        <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13 }}>
          <input
            type="checkbox"
            checked={includeLastmod}
            onChange={(e) => setIncludeLastmod(e.target.checked)}
          />
          Include <code>&lt;lastmod&gt;</code> ({today})
        </label>
        <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13 }}>
          <code>&lt;changefreq&gt;</code>
          <select
            value={changefreq}
            onChange={(e) => setChangefreq(e.target.value as SitemapChangeFreq)}
            style={{
              height: 30,
              padding: "0 8px",
              borderRadius: 6,
              border: "1px solid var(--line)",
              background: "#fff",
              fontSize: 13,
            }}
          >
            <option value="">None</option>
            <option value="daily">daily</option>
            <option value="weekly">weekly</option>
            <option value="monthly">monthly</option>
            <option value="yearly">yearly</option>
          </select>
        </label>
      </div>
      <p className="tool-note">
        Uses POST /v1/map to discover up to 100 public URLs and builds a valid sitemaps.org XML file.
      </p>
      {err ? <ErrorBox err={err} /> : null}
      {result ? (
        <div className="tool-result">
          <div className="tool-stats">
            <span>{result.links.length} URLs in sitemap</span>
            {typeof result.remainingFp === "number" && (
              <span>{result.remainingFp} free {result.remainingFp === 1 ? "run" : "runs"} left</span>
            )}
          </div>
          <div className="tool-actions">
            <button
              type="button"
              className="btn btn-violet btn-sm"
              onClick={async () => {
                const ok = await copyText(xml);
                setCopied(ok);
                setTimeout(() => setCopied(false), 2000);
              }}
            >
              {copied ? "Copied XML" : "Copy XML"}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => downloadText("sitemap.xml", xml, "application/xml;charset=utf-8")}
            >
              Download sitemap.xml
            </button>
            <a className="btn btn-sm btn-ink" href="/signup">
              Get API key
            </a>
          </div>
          <pre className="tool-preview">{xml}</pre>
        </div>
      ) : null}
    </div>
  );
}

export function BrokenLinkCheckerWidget() {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<Err | null>(null);
  const [result, setResult] = useState<BrokenLinksOk | null>(null);
  const [filter, setFilter] = useState<"all" | "broken" | "redirect" | "ok">("all");

  const filtered = result
    ? result.results.filter((r) => (filter === "all" ? true : r.category === filter))
    : [];

  return (
    <div className="tool-widget-stack">
      <UrlForm
        placeholder="https://example.com"
        busy={busy}
        buttonLabel="Check links"
        onSubmit={async (url) => {
          setBusy(true);
          setErr(null);
          setResult(null);
          setFilter("all");
          try {
            const data = await postJson<BrokenLinksOk>("/api/tools/broken-links", url);
            if (!data.success) setErr(data);
            else setResult(data);
          } finally {
            setBusy(false);
          }
        }}
      />
      <p className="tool-note">
        Discovers URLs with POST /v1/map and checks HTTP status codes for up to 30 links per run.
      </p>
      {err ? <ErrorBox err={err} /> : null}
      {result ? (
        <div className="tool-result">
          <div className="tool-stats">
            <span>{result.summary.total} checked ({result.discovered} discovered)</span>
            <span>{result.summary.broken} broken</span>
            <span>{result.summary.redirects} redirects</span>
            <span>{result.summary.ok} ok</span>
            {typeof result.remainingFp === "number" && (
              <span>{result.remainingFp} free {result.remainingFp === 1 ? "run" : "runs"} left</span>
            )}
          </div>
          <div className="tool-actions">
            {(["all", "broken", "redirect", "ok"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                className={filter === tab ? "btn btn-violet btn-sm" : "btn btn-ghost btn-sm"}
                onClick={() => setFilter(tab)}
              >
                {tab === "all"
                  ? `All (${result.summary.total})`
                  : tab === "broken"
                    ? `Broken (${result.summary.broken})`
                    : tab === "redirect"
                      ? `Redirects (${result.summary.redirects})`
                      : `OK (${result.summary.ok})`}
              </button>
            ))}
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                const rows = result.results.map((r) =>
                  [
                    r.url,
                    r.status ?? "",
                    r.category,
                    r.redirectTo ?? "",
                    r.error ?? "",
                  ]
                    .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
                    .join(",")
                );
                const csv = ["url,status,category,redirectTo,error", ...rows].join("\n");
                downloadText("broken-links.csv", csv, "text/csv;charset=utf-8");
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
                  <th>Status</th>
                  <th>URL</th>
                  <th>Detail</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={3}>No links match this filter.</td>
                  </tr>
                ) : (
                  filtered.map((r) => (
                    <tr key={r.url}>
                      <td>
                        <span
                          className={`tool-status-badge ${
                            r.category === "broken" ? "error" : "success"
                          }`}
                        >
                          {r.status ?? "ERR"}
                        </span>
                      </td>
                      <td>
                        <a href={r.url} target="_blank" rel="noopener noreferrer">
                          {r.url}
                        </a>
                      </td>
                      <td>{r.redirectTo ? `-> ${r.redirectTo}` : r.error || "OK"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  );
}

const AR_CATEGORY_META: {
  key: string;
  title: string;
  shortTitle: string;
  checks: Record<string, string>;
}[] = [
  {
    key: "discoverability",
    title: "Discoverability",
    shortTitle: "Discovery",
    checks: {
      robotsTxt: "robots.txt",
      sitemap: "Sitemap",
      linkHeaders: "Link Headers (RFC 8288)",
      dnsAid: "DNS-AID (_agents)",
    },
  },
  {
    key: "contentAccessibility",
    title: "Content Accessibility",
    shortTitle: "Content",
    checks: {
      markdownNegotiation: "Markdown for Agents",
      searchForAgents: "Search for Agents",
    },
  },
  {
    key: "botAccessControl",
    title: "Bot Access Control",
    shortTitle: "Bot access",
    checks: {
      robotsTxtAiRules: "AI Crawler Rules",
      contentSignals: "Content Signals",
      webBotAuth: "Web Bot Auth (RFC 9421)",
    },
  },
  {
    key: "discovery",
    title: "Agent & API Discovery",
    shortTitle: "API & MCP",
    checks: {
      apiCatalog: "API Catalog (RFC 9727)",
      oauthDiscovery: "OAuth Discovery",
      oauthProtectedResource: "OAuth Protected Resource",
      authMd: "Auth.md",
      mcpServerCard: "MCP Server Card",
      a2aAgentCard: "A2A Agent Card",
      agentSkills: "Agent Skills",
      webMcp: "WebMCP",
      ard: "ARD",
      personalAgentProtocol: "Personal Agent Protocol",
    },
  },
  {
    key: "commerce",
    title: "Agentic Commerce",
    shortTitle: "Commerce",
    checks: {
      x402: "x402",
      mpp: "MPP",
      ucp: "UCP",
      acp: "ACP",
      ap2: "AP2",
    },
  },
];

type ScoreTone = { text: string; top: string; left: string; right: string; label: string };

function scoreTone(score: number | null): ScoreTone {
  if (score === null) return { text: "#9c978d", top: "#f4f2ee", left: "#e9e6df", right: "#dcd8cf", label: "Not checked" };
  if (score >= 80) return { text: "#3f7a0b", top: "#d9f99d", left: "#a3e635", right: "#6aa416", label: "Strong" };
  if (score >= 50) return { text: "#c2410c", top: "#fed7aa", left: "#fb923c", right: "#e3631b", label: "Partial" };
  return { text: "#b91c1c", top: "#fecaca", left: "#f87171", right: "#dc3b3b", label: "Missing" };
}

const easeOutCubic = (x: number) => 1 - Math.pow(1 - x, 3);

/** 0→1 progress for an entrance animation; restarts when `key` changes, skips for reduced motion. */
function useEntranceProgress(key: string, durationMs: number): number {
  const [t, setT] = useState(0);
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setT(1);
      return;
    }
    setT(0);
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / durationMs);
      setT(p);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [key, durationMs]);
  return t;
}

// Isometric projection helpers (unit cube footprint, 30° axes).
const ISO_UNIT = 26;
const ISO_COS = Math.cos(Math.PI / 6);
const ISO_MAX_H = 118;
const ISO_GAP = 2.05;
const ISO_BAR = 0.85;
const ISO_ORIGIN = { x: 122, y: 136 };

function isoPt(gx: number, gy: number, z: number): string {
  const x = ISO_ORIGIN.x + (gx - gy) * ISO_UNIT * ISO_COS;
  const y = ISO_ORIGIN.y + (gx + gy) * ISO_UNIT * 0.5 - z;
  return `${x.toFixed(1)},${y.toFixed(1)}`;
}

function isoPrism(a: number, b: number, w: number, d: number, h: number) {
  return {
    top: [isoPt(a, b, h), isoPt(a + w, b, h), isoPt(a + w, b + d, h), isoPt(a, b + d, h)].join(" "),
    left: [isoPt(a, b + d, 0), isoPt(a + w, b + d, 0), isoPt(a + w, b + d, h), isoPt(a, b + d, h)].join(" "),
    right: [isoPt(a + w, b, 0), isoPt(a + w, b + d, 0), isoPt(a + w, b + d, h), isoPt(a + w, b, h)].join(" "),
  };
}

function isoCenter(gx: number, gy: number, z: number) {
  return {
    x: ISO_ORIGIN.x + (gx - gy) * ISO_UNIT * ISO_COS,
    y: ISO_ORIGIN.y + (gx + gy) * ISO_UNIT * 0.5 - z,
  };
}

function AgentReadinessScoreCard({ result }: { result: AgentReadinessApiOk }) {
  const score = Math.max(0, Math.min(100, result.score));
  const tone = scoreTone(score);
  const t = useEntranceProgress(result.scannedAt + result.targetUrl, 1700);

  // Overall ring: first 1100ms of the timeline.
  const ringP = easeOutCubic(Math.min(1, (t * 1700) / 1100));
  const shownScore = Math.round(score * ringP);
  const ringR = 52;
  const ringCirc = 2 * Math.PI * ringR;
  const ringOffset = ringCirc * (1 - (score / 100) * ringP);

  const n = AR_CATEGORY_META.length;
  const slab = isoPrism(-0.5, -0.5, (n - 1) * ISO_GAP + ISO_BAR + 1, ISO_BAR + 1, 8);

  const formattedTime = (() => {
    try {
      const d = new Date(result.scannedAt);
      if (Number.isNaN(d.getTime())) return null;
      return d.toLocaleString("en-GB", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return null;
    }
  })();

  return (
    <div className="ar-score-card">
      <div className="ar-score-head">
        <div className="ar-score-meta">
          <span className="ar-score-kicker">Agent readiness report</span>
          <strong className="ar-score-url">{result.targetUrl}</strong>
        </div>
        {formattedTime ? <span className="ar-score-time">Scanned {formattedTime}</span> : null}
      </div>

      <div className="ar-score-body">
        <div className="ar-overall">
          <div className="ar-ring" role="img" aria-label={`Agent readiness score ${score} out of 100`}>
            <svg viewBox="0 0 128 128" aria-hidden="true">
              <circle cx="64" cy="64" r={ringR} fill="none" stroke="#efece6" strokeWidth="9" />
              <circle
                cx="64"
                cy="64"
                r={ringR}
                fill="none"
                stroke={tone.left}
                strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray={ringCirc}
                strokeDashoffset={ringOffset}
                transform="rotate(-90 64 64)"
              />
            </svg>
            <div className="ar-ring-center">
              <span className="ar-ring-num">{shownScore}</span>
              <span className="ar-ring-outof">out of 100</span>
            </div>
          </div>
          <div className="ar-level">
            <span className="ar-level-pill">Level {result.level}</span>
            <span className="ar-level-name">{result.levelName}</span>
          </div>
          <dl className="ar-counts">
            <div><dt>Passed</dt><dd>{result.summary.passed}</dd></div>
            <div><dt>Failed</dt><dd>{result.summary.failed}</dd></div>
            <div><dt>Neutral</dt><dd>{result.summary.neutral}</dd></div>
          </dl>
        </div>

        <div className="ar-iso">
          <svg viewBox="0 0 420 280" className="ar-iso-svg" role="img" aria-label="Category scores as isometric bars">
            <defs>
              <pattern id="ar-iso-grid" width="26" height="15" patternUnits="userSpaceOnUse">
                <path d="M0 7.5 L13 0 L26 7.5 L13 15 Z" fill="none" stroke="#ece8e0" strokeWidth="0.8" />
              </pattern>
            </defs>
            <rect x="0" y="0" width="420" height="280" fill="url(#ar-iso-grid)" opacity="0.9" />
            <g className="ar-iso-slab">
              <polygon points={slab.left} fill="#e7e3da" />
              <polygon points={slab.right} fill="#d9d4c9" />
              <polygon points={slab.top} fill="#fbfaf7" stroke="#e2ddd3" strokeWidth="1" />
            </g>
            {AR_CATEGORY_META.map((cat, i) => {
              const cs = result.categoryScores[cat.key];
              const s = cs?.score ?? null;
              const bt = scoreTone(s);
              const local = Math.max(0, Math.min(1, (t * 1700 - 250 - i * 110) / 950));
              const p = easeOutCubic(local);
              const a = i * ISO_GAP;
              const b = 0;
              const targetH = s === null ? 0 : Math.max(6, (s / 100) * ISO_MAX_H);
              const h = 8 + targetH * p;
              const prism = isoPrism(a, b, ISO_BAR, ISO_BAR, h);
              const c = isoCenter(a + ISO_BAR / 2, b + ISO_BAR / 2, h);
              return (
                <g key={cat.key} className="ar-iso-bar" style={{ opacity: Math.min(1, local * 3) }}>
                  {s === null ? (
                    <polygon
                      points={isoPrism(a, b, ISO_BAR, ISO_BAR, 8).top}
                      fill="none"
                      stroke="#bdb7ab"
                      strokeWidth="1.2"
                      strokeDasharray="3 3"
                    />
                  ) : (
                    <>
                      <polygon points={prism.left} fill={bt.left} />
                      <polygon points={prism.right} fill={bt.right} />
                      <polygon points={prism.top} fill={bt.top} />
                      <polyline
                        points={[isoPt(a, b + ISO_BAR, h), isoPt(a + ISO_BAR, b + ISO_BAR, h), isoPt(a + ISO_BAR, b, h)].join(" ")}
                        fill="none"
                        stroke="rgba(255,255,255,0.7)"
                        strokeWidth="1"
                      />
                    </>
                  )}
                  <text
                    x={c.x}
                    y={c.y - 10}
                    textAnchor="middle"
                    className="ar-iso-val"
                    fill={bt.text}
                    style={{ opacity: s === null ? 0.9 : p }}
                  >
                    {s === null ? "—" : Math.round(s * p)}
                  </text>
                </g>
              );
            })}
          </svg>

          <ul className="ar-legend">
            {AR_CATEGORY_META.map((cat) => {
              const cs = result.categoryScores[cat.key];
              const s = cs?.score ?? null;
              const bt = scoreTone(s);
              return (
                <li key={cat.key}>
                  <span className="ar-legend-swatch" style={{ background: s === null ? "transparent" : bt.left, borderColor: s === null ? "#bdb7ab" : bt.right }} />
                  <span className="ar-legend-name">{cat.shortTitle}</span>
                  <span className="ar-legend-val">
                    {cs && cs.evaluated > 0 ? `${cs.passed}/${cs.evaluated}` : "n/a"}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {typeof result.remainingFp === "number" && (
        <p className="ar-score-foot">
          {result.remainingFp} free {result.remainingFp === 1 ? "scan" : "scans"} left today
        </p>
      )}
    </div>
  );
}

const BRAINFISH_TEAM_URL =
  "https://www.brainfish.ai/?utm_source=webcrawl&utm_medium=tool&utm_campaign=agent-readiness";
const WEBCRAWL_SIGNUP_URL = "/signup?utm_source=agent-readiness";

function agentReadinessReportLink(targetUrl: string): string {
  if (typeof window === "undefined") return "";
  const u = new URL(window.location.pathname, window.location.origin);
  u.searchParams.set("url", targetUrl);
  return u.toString();
}

/** Re-tags proxied guide/spec links (ref=report → ref=prompt) so fetches by coding agents are attributable. */
function tagPromptLinks(text: string): string {
  return text.replace(/([?&])ref=report\b/g, "$1ref=prompt");
}

/** Copy-paste prompt for a coding agent. Every guide/spec URL points at the Webcrawl proxy. */
function buildAgentReadinessFixPrompt(result: AgentReadinessApiOk): string {
  const lines: string[] = [
    `You are improving the AI agent readiness of ${result.targetUrl}.`,
    `Current score: ${result.score}/100 (Level ${result.level} · ${result.levelName}).`,
  ];

  const failed: string[] = [];
  for (const cat of AR_CATEGORY_META) {
    const group = result.checks[cat.key];
    if (!group) continue;
    for (const [key, item] of Object.entries(group)) {
      if (item?.status !== "fail") continue;
      const label = cat.checks[key] ?? key;
      failed.push(`- [${cat.title}] ${label}${item.message ? `: ${item.message}` : ""}`);
    }
  }
  if (failed.length) lines.push("", "Failed checks:", ...failed);

  const reqs = result.nextLevel?.requirements ?? [];
  if (reqs.length) {
    lines.push("", `To reach Level ${result.nextLevel!.target} (${result.nextLevel!.name}), implement:`);
    reqs.forEach((req, i) => {
      lines.push("", `${i + 1}. ${req.check}`);
      const body = req.prompt || req.shortPrompt || req.description;
      if (body) lines.push(body.trim());
      if (req.skillUrl) lines.push(`Skill guide (read this first): ${req.skillUrl}`);
      if (req.specUrls?.length) lines.push(`Specs: ${req.specUrls.join(" ")}`);
    });
  }

  lines.push(
    "",
    "Fetch the skill guides above before writing code, make the smallest changes that pass each check,",
    `then re-scan at ${agentReadinessReportLink(result.targetUrl) || "https://webcrawl.app/tools/agent-readiness-checker"}.`
  );
  return tagPromptLinks(lines.join("\n"));
}

const AR_EMAIL_RE = /^[^\s@<>"',;]{1,64}@[^\s@<>"',;]{1,190}\.[a-z]{2,24}$/i;

type EmailState =
  | { kind: "idle" }
  | { kind: "sending" }
  | { kind: "sent"; to: string }
  | { kind: "error"; message: string };

/** Inline "email me this report" form; the server sends a branded email with the report link. */
function AgentReadinessEmailForm({ result }: { result: AgentReadinessApiOk }) {
  const [email, setEmail] = useState("");
  const [touched, setTouched] = useState(false);
  const [state, setState] = useState<EmailState>({ kind: "idle" });
  const valid = AR_EMAIL_RE.test(email.trim());
  const showInvalid = touched && email.trim() !== "" && !valid;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (!valid) {
      setState({ kind: "error", message: "Enter a valid email address." });
      return;
    }
    setState({ kind: "sending" });
    try {
      const fp = getClientFingerprint();
      const headers: Record<string, string> = { "content-type": "application/json" };
      if (fp) headers["x-webcrawl-fp"] = fp;
      const res = await fetch("/api/tools/agent-readiness/email", {
        method: "POST",
        headers,
        body: JSON.stringify({
          email: email.trim(),
          url: result.targetUrl,
          score: result.score,
          level: result.level,
          levelName: result.levelName,
          passed: result.summary.passed,
          failed: result.summary.failed,
          neutral: result.summary.neutral,
        }),
      });
      const data = (await res.json().catch(() => null)) as { success?: boolean; error?: string } | null;
      if (res.ok && data?.success) {
        setState({ kind: "sent", to: email.trim() });
        setEmail("");
        setTouched(false);
      } else {
        setState({ kind: "error", message: data?.error || `Could not send (${res.status}).` });
      }
    } catch {
      setState({ kind: "error", message: "Network error. Please try again." });
    }
  }

  return (
    <form className="ar-email" onSubmit={onSubmit} noValidate>
      <label htmlFor="ar-email-input" className="ar-email-label">
        Email this report
      </label>
      <div className="ar-email-row">
        <input
          id="ar-email-input"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="you@company.com"
          value={email}
          aria-invalid={showInvalid}
          aria-describedby="ar-email-status"
          className={showInvalid ? "is-invalid" : undefined}
          onChange={(e) => {
            setEmail(e.target.value);
            if (state.kind === "error" || state.kind === "sent") setState({ kind: "idle" });
          }}
          onBlur={() => setTouched(true)}
          disabled={state.kind === "sending"}
        />
        <button type="submit" className="btn btn-sm btn-ink" disabled={state.kind === "sending"}>
          {state.kind === "sending" ? "Sending…" : "Send report"}
        </button>
      </div>
      <p
        id="ar-email-status"
        className={`ar-email-status${state.kind === "error" || showInvalid ? " is-error" : ""}${state.kind === "sent" ? " is-ok" : ""}`}
        role="status"
        aria-live="polite"
      >
        {state.kind === "sent"
          ? `Sent to ${state.to}. Check your inbox.`
          : state.kind === "error"
            ? state.message
            : showInvalid
              ? "Enter a valid email address."
              : "We send the score and a link to this report. No list, no follow-ups."}
      </p>
    </form>
  );
}

function AgentReadinessShareBar({ result }: { result: AgentReadinessApiOk }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const hasFixes = result.summary.failed > 0 || (result.nextLevel?.requirements?.length ?? 0) > 0;

  return (
    <div className="ar-share">
      <div className="ar-share-copy">
        <strong>{hasFixes ? "Fix it with your coding agent" : "Share this report"}</strong>
        <span>
          {hasFixes
            ? "Copy a ready-to-paste prompt for Cursor, Claude Code or Codex, or email the report to your team."
            : "Email the score and a link to this report to yourself or your team."}
        </span>
        {hasFixes ? (
          <div className="ar-share-actions">
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={async () => {
                if (await copyText(buildAgentReadinessFixPrompt(result))) {
                  setCopied(true);
                  if (timer.current) clearTimeout(timer.current);
                  timer.current = setTimeout(() => setCopied(false), 2000);
                }
              }}
            >
              {copied ? "Prompt copied ✓" : "Copy fix prompt"}
            </button>
          </div>
        ) : null}
      </div>
      <AgentReadinessEmailForm result={result} />
    </div>
  );
}

function AgentReadinessCta() {
  return (
    <div className="ar-cta">
      <div className="ar-cta-card">
        <span className="ar-cta-kicker">Webcrawl</span>
        <strong>Give your agents the whole web</strong>
        <p>Scrape, crawl and extract any site as clean Markdown or JSON. Free account includes 1,000 credits a month.</p>
        <a className="btn btn-sm btn-violet" href={WEBCRAWL_SIGNUP_URL}>
          Sign up free
        </a>
      </div>
      <div className="ar-cta-card">
        <span className="ar-cta-kicker">Brainfish AI</span>
        <strong>Want help getting agent-ready?</strong>
        <p>The Brainfish AI team builds the AI agents and knowledge layer that help your customers and your docs work with AI.</p>
        <a className="btn btn-sm btn-ghost" href={BRAINFISH_TEAM_URL} target="_blank" rel="noopener">
          Talk to the Brainfish team ↗
        </a>
      </div>
    </div>
  );
}

type AgentReadinessApiOk = AgentReadinessOk & {
  remainingIp?: number;
  remainingFp?: number;
  remainingDaily?: number;
};

const DEFAULT_AGENT_READINESS_URL = "https://webcrawl.app";

const BLOCK_KIND_LABEL: Record<BlockedInfo["kind"], string> = {
  challenge: "Bot challenge",
  rate_limited: "Rate limited",
  forbidden: "Access denied",
  timeout: "Timed out",
  unreachable: "Unreachable",
};

/** Isometric "agent → firewall → site" scene: a request packet bounces off the provider's wall. */
function BlockedIsoScene({ providerName, status }: { providerName: string; status?: number }) {
  // Isometric projection helpers (2:1 diamond).
  const iso = (x: number, y: number, z = 0) => ({ x: 210 + (x - y) * 0.866 * 22, y: 150 + (x + y) * 0.5 * 22 - z });
  const pts = (arr: { x: number; y: number }[]) => arr.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const cube = (x: number, y: number, w: number, d: number, h: number) => {
    const a = iso(x, y), b = iso(x + w, y), c = iso(x + w, y + d), e = iso(x, y + d);
    const up = (p: { x: number; y: number }) => ({ x: p.x, y: p.y - h });
    return {
      top: pts([up(a), up(b), up(c), up(e)]),
      left: pts([e, c, up(c), up(e)]),
      right: pts([b, c, up(c), up(b)]),
      cx: (up(a).x + up(c).x) / 2,
      cy: (up(a).y + up(c).y) / 2,
    };
  };
  const agent = cube(-6.2, 1.2, 2.2, 2.2, 34);
  const wall = cube(-0.5, -3.2, 1, 7.4, 78);
  const site = cube(4.4, -1.8, 2.8, 2.8, 52);
  const lane = [iso(-3.6, 2.3), iso(5.8, -0.4)];
  const label = providerName.length > 18 ? `${providerName.slice(0, 17)}…` : providerName;

  return (
    <svg viewBox="0 0 420 260" className="ar-block-svg" role="img" aria-label={`Request from an AI agent blocked by ${providerName}`}>
      <defs>
        <pattern id="ar-block-grid" width="26" height="15" patternUnits="userSpaceOnUse">
          <path d="M0 7.5 L13 0 L26 7.5 L13 15 Z" fill="none" stroke="#efe6e1" strokeWidth="0.8" />
        </pattern>
        <linearGradient id="ar-block-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f26b4f" />
          <stop offset="1" stopColor="#d9462b" />
        </linearGradient>
      </defs>
      <rect width="420" height="260" fill="url(#ar-block-grid)" />

      {/* request lane */}
      <line x1={lane[0].x} y1={lane[0].y} x2={lane[1].x} y2={lane[1].y} className="ar-block-lane" />

      {/* site (dimmed, unreachable) */}
      <g className="ar-block-site">
        <polygon points={site.left} fill="#e4e0d8" />
        <polygon points={site.right} fill="#d6d1c6" />
        <polygon points={site.top} fill="#f1eee8" />
        <text x={site.cx} y={site.cy + 4} textAnchor="middle" className="ar-block-glyph">www</text>
      </g>

      {/* agent */}
      <g>
        <polygon points={agent.left} fill="#c9bdf5" />
        <polygon points={agent.right} fill="#b2a2ef" />
        <polygon points={agent.top} fill="#e6dfff" />
        <text x={agent.cx} y={agent.cy + 4} textAnchor="middle" className="ar-block-glyph ar-block-glyph--agent">AI</text>
      </g>

      {/* request packet that bounces off the wall */}
      <g className="ar-block-packet">
        <circle cx={iso(-3.4, 2.2).x} cy={iso(-3.4, 2.2).y - 12} r="6" fill="#7c5cff" />
        <circle cx={iso(-3.4, 2.2).x} cy={iso(-3.4, 2.2).y - 12} r="11" fill="#7c5cff" opacity="0.18" />
      </g>

      {/* firewall wall */}
      <g className="ar-block-wall">
        <polygon points={wall.left} fill="url(#ar-block-wall)" />
        <polygon points={wall.right} fill="#b8361f" />
        <polygon points={wall.top} fill="#ff9a84" />
        {[18, 36, 54].map((z) => {
          const a = iso(-0.5, 4.2, z), b = iso(0.5, 4.2, z), c = iso(-0.5, -3.2, z);
          return (
            <g key={z} opacity="0.35">
              <line x1={c.x} y1={c.y} x2={a.x} y2={a.y} stroke="#fff" strokeWidth="1" />
              <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#fff" strokeWidth="1" />
            </g>
          );
        })}
      </g>

      {/* impact burst */}
      <g transform={`translate(${iso(-0.9, 0.9).x} ${iso(-0.9, 0.9).y - 14})`}>
        <g className="ar-block-burst">
          <circle r="13" fill="#fff" stroke="#d9462b" strokeWidth="2" />
          <path d="M-5 -5 L5 5 M5 -5 L-5 5" stroke="#d9462b" strokeWidth="2.6" strokeLinecap="round" />
        </g>
      </g>

      {/* provider tag floating over the wall */}
      <g transform={`translate(${iso(0, 0.5, 78).x} ${iso(0, 0.5, 78).y - 22})`}>
        <g className="ar-block-tag">
          <rect x={-(label.length * 3.6 + 16)} y="-13" width={label.length * 7.2 + 32} height="24" rx="12" fill="#1f1a17" />
          <text x="0" y="3.5" textAnchor="middle" className="ar-block-tag-text">{label}</text>
          <path d="M-5 11 L0 17 L5 11 Z" fill="#1f1a17" />
        </g>
      </g>

      {status ? (
        <text x={site.cx} y={iso(5.8, 1, 0).y + 30} textAnchor="middle" className="ar-block-status">
          HTTP {status}
        </text>
      ) : null}
    </svg>
  );
}

function AgentReadinessBlockedCard({ err, onRetry, busy }: { err: Err & { blocked: BlockedInfo }; onRetry: () => void; busy: boolean }) {
  const b = err.blocked;
  const p = b.provider;
  let host = b.target;
  try {
    host = new URL(b.target).hostname;
  } catch {
    /* keep raw */
  }
  const confidenceLabel = p.confidence === "confirmed" ? "Confirmed" : p.confidence === "likely" ? "Likely" : "Not identified";

  return (
    <div className="ar-block" role="alert">
      <div className="ar-block-scene">
        <BlockedIsoScene providerName={p.name} status={b.httpStatus} />
      </div>
      <div className="ar-block-body">
        <div className="ar-block-eyebrow">
          <span className="ar-block-pill ar-block-pill--kind">{BLOCK_KIND_LABEL[b.kind]}</span>
          {b.httpStatus ? (
            <span className="ar-block-pill">
              HTTP {b.httpStatus}
              {b.statusText ? ` · ${b.statusText}` : ""}
            </span>
          ) : null}
        </div>
        <h3 className="ar-block-title">
          {p.id === "unknown" ? (
            <>{host} blocked the scan</>
          ) : (
            <>
              <span className="ar-block-provider">{p.name}</span> blocked the scan of {host}
            </>
          )}
        </h3>
        <p className="ar-block-lead">
          AI agents will likely hit the same wall. Until automated traffic can get through, agents can&apos;t read the site&apos;s
          content, robots.txt, or MCP and API endpoints.
        </p>

        <dl className="ar-block-meta">
          <div>
            <dt>Provider</dt>
            <dd>
              {p.name}
              <span className={`ar-block-conf ar-block-conf--${p.confidence}`}>{confidenceLabel}</span>
            </dd>
          </div>
          {p.signals.length ? (
            <div>
              <dt>Evidence</dt>
              <dd className="ar-block-signals">
                {p.signals.slice(0, 4).map((s) => (
                  <code key={s}>{s}</code>
                ))}
              </dd>
            </div>
          ) : null}
        </dl>

        <div className="ar-block-fix">
          <strong>How to fix</strong>
          <p>{p.fix}</p>
          {p.docsUrl ? (
            <a href={p.docsUrl} target="_blank" rel="noopener noreferrer">
              {p.name} docs →
            </a>
          ) : null}
        </div>

        <div className="ar-block-actions">
          <button type="button" className="btn btn-sm btn-ink" onClick={onRetry} disabled={busy}>
            {busy ? "Retrying…" : "Retry scan"}
          </button>
          <a className="btn btn-sm btn-ghost" href="/signup?utm_source=agent-readiness-blocked">
            Crawl past bot walls with Webcrawl
          </a>
        </div>
      </div>
    </div>
  );
}

export function AgentReadinessCheckerWidget() {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<Err | null>(null);
  const [result, setResult] = useState<AgentReadinessApiOk | null>(null);
  const [statusFilter, setStatusFilter] = useState<"all" | "fail" | "pass">("all");
  const [copiedJson, setCopiedJson] = useState(false);
  const [sharedUrl, setSharedUrl] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState<string>("");
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoScanned = useRef(false);
  const turnstileResetRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  function extractDomain(urlString: string): string {
    try {
      const parsed = new URL(urlString);
      return parsed.hostname;
    } catch {
      return "";
    }
  }

  const runScan = async (url: string) => {
    setBusy(true);
    setErr(null);
    setResult(null);
    setStatusFilter("all");
    
    const domain = extractDomain(url);
    
    // Capture submission event
    captureClientEvent("agent_readiness_check_submitted", {
      url,
      domain,
    });
    
    try {
      const data = await postJson<AgentReadinessApiOk>(
        "/api/tools/agent-readiness",
        url,
        turnstileToken
      );
      if (!data.success) {
        setErr(data);
        // Reset turnstile on error
        if (turnstileResetRef.current) {
          turnstileResetRef.current();
        }
        return;
      }
      setResult(data);
      
      // Capture completion event with score and failed checks
      const failedChecks = Object.entries(data.checks || {})
        .flatMap(([category, checks]) =>
          Object.entries(checks || {})
            .filter(([, check]) => check?.status === "fail")
            .map(([checkName]) => `${category}:${checkName}`)
        );
      
      captureClientEvent("agent_readiness_check_completed", {
        url,
        domain,
        score: data.score,
        failed_checks_count: failedChecks.length,
        level: data.level,
        level_name: data.levelName,
      });
      
      // Make the address bar a shareable report link.
      try {
        const u = new URL(window.location.href);
        u.searchParams.set("url", data.targetUrl || url);
        window.history.replaceState(null, "", u.toString());
      } catch {
        /* ignore */
      }
      
      // Reset turnstile after successful scan
      if (turnstileResetRef.current) {
        turnstileResetRef.current();
      }
    } finally {
      setBusy(false);
    }
  };

  // Shared report links (?url=…) or default landing scan automatically on load.
  useEffect(() => {
    if (autoScanned.current) return;
    autoScanned.current = true;
    const param = new URLSearchParams(window.location.search).get("url");
    const target = param && /^https?:\/\//i.test(param) ? param : DEFAULT_AGENT_READINESS_URL;
    setSharedUrl(target);
    void runScan(target);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const categories = result
    ? [
        ...AR_CATEGORY_META.filter((c) => result.checks[c.key]),
        ...Object.keys(result.checks)
          .filter((key) => !AR_CATEGORY_META.some((c) => c.key === key) && result.checks[key])
          .map((key) => ({ key, title: key, checks: {} as Record<string, string> })),
      ]
    : [];

  const visibleCategories = categories
    .map((cat) => {
      const group = result?.checks[cat.key];
      if (!group) return null;
      const validEntries = Object.entries(group).filter(([, item]) => Boolean(item && item.status));
      const entries = validEntries.filter(([, item]) => {
        if (!item) return false;
        if (statusFilter === "fail") return item.status === "fail";
        if (statusFilter === "pass") return item.status === "pass";
        return true;
      });
      if (entries.length === 0) return null;
      const catPassed = validEntries.filter(([, c]) => c?.status === "pass").length;
      return { cat, entries, catPassed, catTotal: validEntries.length };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  return (
    <div className="tool-widget-stack">
      <UrlForm
        key={sharedUrl ?? "empty"}
        initialUrl={sharedUrl ?? undefined}
        placeholder="https://webcrawl.app"
        busy={busy}
        buttonLabel="Scan readiness"
        onSubmit={(url) => void runScan(url)}
      />
      <TurnstileField
        action="signup"
        onToken={setTurnstileToken}
        resetRef={turnstileResetRef}
      />
      <p className="tool-note">
        Proxies the live Agent Readiness scan across robots.txt, Content Signals, Markdown negotiation, MCP, A2A, WebMCP, and DNS-AID.
      </p>
      {err?.blocked ? (
        <AgentReadinessBlockedCard
          err={err as Err & { blocked: BlockedInfo }}
          busy={busy}
          onRetry={() => void runScan(err.blocked!.target)}
        />
      ) : err ? (
        <ErrorBox err={err} />
      ) : null}
      {result ? (
        <div className="tool-result">
          <AgentReadinessScoreCard result={result} />

          <AgentReadinessShareBar result={result} />

          <div className="tool-actions">
            {(["all", "fail", "pass"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                aria-pressed={statusFilter === tab}
                className={statusFilter === tab ? "btn btn-violet btn-sm" : "btn btn-ghost btn-sm"}
                onClick={() => setStatusFilter(tab)}
              >
                {tab === "all"
                  ? `All (${result.summary.total})`
                  : tab === "fail"
                    ? `Failed (${result.summary.failed})`
                    : `Passed (${result.summary.passed})`}
              </button>
            ))}
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={async () => {
                const ok = await copyText(JSON.stringify(result, null, 2));
                if (!ok) return;
                setCopiedJson(true);
                if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
                copyTimerRef.current = setTimeout(() => setCopiedJson(false), 2000);
              }}
            >
              {copiedJson ? "Copied JSON" : "Copy JSON"}
            </button>
          </div>

          {result.nextLevel && Array.isArray(result.nextLevel.requirements) && result.nextLevel.requirements.length > 0 ? (
            <div className="ar-next-box">
              <h3>
                Next milestone: Level {result.nextLevel.target} ({result.nextLevel.name})
              </h3>
              <ul>
                {result.nextLevel.requirements.map((req, idx) => (
                  <li key={`${req.check}-${idx}`}>
                    <strong>{req.check}:</strong> {req.shortPrompt || req.description}
                    {req.skillUrl || req.specUrls?.length ? (
                      <span className="ar-next-links">
                        {req.skillUrl ? (
                          <a href={req.skillUrl} target="_blank" rel="noopener">
                            Guide
                          </a>
                        ) : null}
                        {(req.specUrls ?? []).map((spec, i) => (
                          <a key={spec} href={spec} target="_blank" rel="noopener">
                            {(req.specUrls?.length ?? 0) > 1 ? `Spec ${i + 1}` : "Spec"}
                          </a>
                        ))}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="ar-categories">
            {visibleCategories.length === 0 ? (
              <div className="ar-next-box">
                <p style={{ margin: 0 }}>No checks match this filter.</p>
              </div>
            ) : (
              visibleCategories.map(({ cat, entries, catPassed, catTotal }) => (
                <div key={cat.key} className="ar-cat">
                  <div className="ar-cat-head">
                    <h3>{cat.title}</h3>
                    <span className="ar-cat-count">
                      {catPassed}/{catTotal} passed
                    </span>
                  </div>
                  <div className="ar-check-list">
                    {entries.map(([key, item]) => {
                      if (!item) return null;
                      const label = cat.checks[key] ?? key;
                      const badgeClass =
                        item.status === "pass"
                          ? "success"
                          : item.status === "fail"
                            ? "error"
                            : "neutral";
                      const badgeLabel =
                        item.status === "unableToCheck" ? "Unable to check" : item.status;
                      return (
                        <div key={key} className="ar-check-row">
                          <div className="ar-check-main">
                            <span className="ar-check-name">{label}</span>
                            {item.message ? <span className="ar-check-msg">{item.message}</span> : null}
                          </div>
                          <span className={`tool-status-badge ${badgeClass}`}>{badgeLabel}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>

          <AgentReadinessCta />
        </div>
      ) : null}
    </div>
  );
}
