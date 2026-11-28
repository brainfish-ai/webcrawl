"use client";

import { useState, useEffect, useRef } from "react";
import type TurndownService from "turndown";
import {
  extractPdfPageText,
  formatPdfPagesMarkdown,
  normalizeDocxHtmlForMarkdown,
  type PdfTextItemLike,
} from "../../../src/tools/browser-convert";
import { buildSitemapXml, type BrokenLinkEntry, type SitemapChangeFreq } from "../../../src/tools/sitemap-xml";
import { copyText } from "./clipboard";
import { MonacoEditor } from "./MonacoEditor";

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

type Err = {
  success: false;
  error: string;
  code?: string;
  retryAfterSec?: number;
  signupUrl?: string;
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

async function postJson<T>(path: string, url: string): Promise<T | Err> {
  try {
    const fp = getClientFingerprint();
    const headers: Record<string, string> = { "content-type": "application/json" };
    if (fp) headers["x-webcrawl-fp"] = fp;
    const res = await fetch(path, {
      method: "POST",
      headers,
      body: JSON.stringify({ url }),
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
