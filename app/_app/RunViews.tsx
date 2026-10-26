"use client";

import { Play } from "@phosphor-icons/react/dist/ssr";
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { CategoryIcon, Favicon } from "../_landing/Icons";
import MarkdownView from "../_landing/Markdown";
import { kindOfUrl, ParseLoader, type ParseKind } from "./ParseLoader";
import ResultPanel from "./ResultPanel";
import { RunTrace } from "./RunTrace";
import { useTraceRun } from "./useTraceRun";
import { api, fmtNum, fmtWhen, hostOf, type Json, type ViewProps } from "./types";
import { useRun, type RunState } from "./useRun";
import ViewHead from "./ViewHead";

/* ---------- shared bits ---------- */

function RunForm({
  title,
  cost,
  busy,
  disabled,
  onRun,
  children,
}: {
  title: string;
  cost: string;
  busy: boolean;
  disabled?: boolean;
  onRun: () => void;
  children: ReactNode;
}) {
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!busy && !disabled) onRun();
  };
  return (
    <form className="card" onSubmit={submit}>
      <div className="card-head">
        <h2>{title}</h2>
      </div>
      <div className="card-body stack">{children}</div>
      <div className="card-foot">
        <span className="note">{cost}</span>
        <button type="submit" className="btn btn-primary" style={{ marginLeft: "auto" }} disabled={busy || disabled}>
          {busy ? <span className="spin" aria-hidden="true" /> : <Play size={14} weight="fill" aria-hidden="true" />}
          {busy ? "Running" : "Run"}
        </button>
      </div>
    </form>
  );
}

function Field({ id, label, help, error, children }: { id: string; label: string; help?: string; error?: string; children: ReactNode }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
      {error ? (
        <span className="help" style={{ color: "var(--bad)" }} role="alert">
          {error}
        </span>
      ) : (
        help && <span className="help">{help}</span>
      )}
    </div>
  );
}

const isUrl = (s: string) => /^https?:\/\/\S+\.\S+/.test(s.trim());

/** Parse optional JSON input. Returns [value, error]. */
function parseJson(text: string, required: boolean): [unknown, string | undefined] {
  if (!text.trim()) return [undefined, required ? "Add at least one step." : undefined];
  try {
    return [JSON.parse(text), undefined];
  } catch {
    return [undefined, "This isn't valid JSON yet."];
  }
}

function Work({ form, result }: { form: ReactNode; result: ReactNode }) {
  return (
    <div className="work">
      {form}
      {result}
    </div>
  );
}

function Facts({ children }: { children: ReactNode }) {
  return <div className="facts">{children}</div>;
}

/* ---------- Search ---------- */

/** [id, label, example query shown when the kind is picked] */
const CATEGORIES: Array<[string, string, string]> = [
  ["general", "Web", "how do heat pumps work"],
  ["news", "News", "latest AI regulation news"],
  ["shopping", "Shopping", "best noise cancelling headphones"],
  ["real-estate", "Real estate", "2 bedroom apartments for rent"],
  ["flights", "Flights", "flights to Tokyo in March"],
  ["hotels", "Hotels", "boutique hotels near the harbour"],
  ["business", "Local business", "best pizza near me"],
  ["academic", "Research", "transformer models for time series forecasting"],
  ["tech", "Developer", "how to stream responses in Next.js"],
];

export function SearchView({ refreshUser }: ViewProps) {
  const [query, setQuery] = useState("best noise cancelling headphones");
  const [category, setCategory] = useState("shopping");
  const pickCategory = (id: string, example: string) => {
    setCategory(id);
    setQuery(example);
  };
  const [location, setLocation] = useState("Sydney, Australia");
  const [limit, setLimit] = useState(8);
  const { state, run } = useRun(refreshUser);

  const body = { query: query.trim(), category, location: location.trim() || undefined, limit: limit || 8 };

  return (
    <>
      <ViewHead
        fig="search"
        title="Search the web"
        text="Ask a question and get ranked results with prices, places and dates already pulled out."
      />
      <Work
        form={
          <RunForm
            title="Query"
            cost="1 credit per search. Shopping, travel and property add 2 for structured fields."
            busy={state.status === "busy"}
            disabled={!query.trim()}
            onRun={() => run("/v1/search", body)}
          >
            <Field id="q" label="What are you looking for?">
              <input id="q" className="input" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="cheap flights to Tokyo in March" />
            </Field>
            <div className="field">
              <span className="field-label" id="cat-label">
                Kind of result
              </span>
              <div className="choices" role="group" aria-labelledby="cat-label">
                {CATEGORIES.map(([id, label, example]) => (
                  <button key={id} type="button" className="choice" aria-pressed={category === id} onClick={() => pickCategory(id, example)}>
                    <CategoryIcon id={id} size={14} />
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="row2">
              <Field id="loc" label="Near" help="Boosts results close to this place.">
                <input id="loc" className="input" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="City, country" />
              </Field>
              <Field id="lim" label="Results">
                <input id="lim" type="number" className="input" min={1} max={25} value={limit} onChange={(e) => setLimit(Number(e.target.value))} />
              </Field>
            </div>
          </RunForm>
        }
        result={
          <ResultPanel
            state={state}
            endpoint="/v1/search"
            body={body}
            busy={<ParseLoader kind="search" />}
            idle={{ title: "Results land here", text: "Run a search to see ranked results. Switch to Code to copy the same request." }}
          >
            {(data) => <SearchHits data={data} />}
          </ResultPanel>
        }
      />
    </>
  );
}

function SearchHits({ data }: { data: Json }) {
  const rows: Json[] = Array.isArray(data.data) ? data.data : [];
  if (!rows.length) return <NoRows text="No results for that query. Try fewer words or a different kind of result." />;
  return (
    <ul className="hits">
      {rows.map((r, k) => (
        <li key={r.url ?? k} className="hit">
          <div className="hit-top">
            <Favicon src={r.url ?? ""} />
            <a href={r.url} target="_blank" rel="noreferrer nofollow">
              {r.title || hostOf(r.url ?? "")}
            </a>
            {typeof r.offer?.price === "number" && (
              <span className="pill pill-violet">
                {new Intl.NumberFormat("en", { style: "currency", currency: r.offer.currency || "USD", maximumFractionDigits: 2 }).format(r.offer.price)}
              </span>
            )}
          </div>
          <span className="hit-url">{r.url}</span>
          {r.description && <p>{r.description}</p>}
        </li>
      ))}
    </ul>
  );
}

function NoRows({ text }: { text: string }) {
  return (
    <div className="empty">
      <p>{text}</p>
    </div>
  );
}

/* ---------- Scrape ---------- */

export function ScrapeView({ refreshUser }: ViewProps) {
  const [url, setUrl] = useState("https://example.com");
  const [fresh, setFresh] = useState(false);
  const [schema, setSchema] = useState("");
  const { state, run } = useRun(refreshUser);
  const [schemaValue, schemaError] = parseJson(schema, false);
  const body = { url: url.trim(), bypassCache: fresh, ...(schemaValue ? { extract: { schema: schemaValue } } : {}) };

  return (
    <>
      <ViewHead fig="scrape" title="Scrape a page" text="Turn any page into clean Markdown, even on sites that block bots. Add a schema to get JSON fields back." />
      <Work
        form={
          <RunForm
            title="Page"
            cost="1 credit per page. A schema adds 2."
            busy={state.status === "busy"}
            disabled={!isUrl(url) || Boolean(schemaError)}
            onRun={() => run("/v1/scrape", body)}
          >
            <Field id="url" label="Page address" error={url && !isUrl(url) ? "Start with https:// and include the domain." : undefined}>
              <input id="url" className="input" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" />
            </Field>
            <Field id="schema" label="Fields to extract (optional)" help='JSON Schema, e.g. { "type": "object", "properties": { "price": { "type": "string" } } }' error={schemaError}>
              <textarea id="schema" className="textarea" value={schema} onChange={(e) => setSchema(e.target.value)} spellCheck={false} />
            </Field>
            <label className="check">
              <input type="checkbox" checked={fresh} onChange={(e) => setFresh(e.target.checked)} />
              Always fetch a fresh copy
            </label>
          </RunForm>
        }
        result={
          <ResultPanel state={state} endpoint="/v1/scrape" body={body} busy={<ParseLoader kind="scrape" />} idle={{ title: "The page lands here", text: "Run to see the page as readable Markdown." }}>
            {(data) => <PageResult page={data.data ?? {}} />}
          </ResultPanel>
        }
      />
    </>
  );
}

function PageResult({ page, extra }: { page: Json; extra?: ReactNode }) {
  return (
    <>
      <Facts>
        {page.title && <span className="pill">{page.title}</span>}
        {typeof page.markdown === "string" && <span className="pill">{fmtNum(page.markdown.split(/\s+/).filter(Boolean).length)} words</span>}
        {extra}
      </Facts>
      {page.structuredData && !extra ? <pre className="code">{JSON.stringify(page.structuredData, null, 2)}</pre> : null}
      {page.markdown ? <MarkdownView markdown={page.markdown} /> : <NoRows text="The page had no readable text." />}
    </>
  );
}

/* ---------- Interact ---------- */

const DEFAULT_STEPS = '[\n  { "type": "wait", "ms": 300 },\n  { "type": "click", "selector": "a" }\n]';

export function InteractView({ refreshUser }: ViewProps) {
  const [url, setUrl] = useState("https://example.com");
  const [steps, setSteps] = useState(DEFAULT_STEPS);
  const { state, trace, run } = useTraceRun(refreshUser);
  const [actions, stepsError] = parseJson(steps, true);
  const body = { url: url.trim(), actions: Array.isArray(actions) ? actions : [] };

  return (
    <>
      <ViewHead fig="interact" title="Interact with a page" text="Click, type, scroll and wait in a real browser, then read the page as it looks afterwards." />
      <Work
        form={
          <RunForm
            title="Steps"
            cost="3 credits per run."
            busy={state.status === "busy"}
            disabled={!isUrl(url) || Boolean(stepsError) || !Array.isArray(actions)}
            onRun={() => run("/v1/interact", body)}
          >
            <Field id="iurl" label="Start at" error={url && !isUrl(url) ? "Start with https:// and include the domain." : undefined}>
              <input id="iurl" className="input" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} />
            </Field>
            <Field
              id="steps"
              label="Steps, in order"
              help="Each step is click, fill, wait, scroll or evaluate, with a CSS selector where needed."
              error={stepsError ?? (actions !== undefined && !Array.isArray(actions) ? "Steps must be a JSON list: [ … ]" : undefined)}
            >
              <textarea id="steps" className="textarea" rows={8} value={steps} onChange={(e) => setSteps(e.target.value)} spellCheck={false} />
            </Field>
          </RunForm>
        }
        result={
          <ResultPanel
            state={state}
            endpoint="/v1/interact"
            body={body}
            idle={{ title: "The final page lands here", text: "Run to see each step and the page after the last one." }}
            trace={<RunTrace trace={trace} unit={{ kind: "action", one: "Step", many: "Steps" }} />}
          >
            {(data) => {
              const d: Json = data.result ?? data;
              return d.markdown ? (
                <div className="trace-page">
                  {d.title && <h3 className="trace-page-title">{d.title}</h3>}
                  <MarkdownView markdown={d.markdown} />
                </div>
              ) : null;
            }}
          </ResultPanel>
        }
      />
    </>
  );
}

/* ---------- Parse ---------- */

const PARSE_SAMPLES: ReadonlyArray<{ label: string; url: string; group: "Documents" | "Data" | "Media" }> = [
  { label: "Web page", url: "https://example.com", group: "Documents" },
  { label: "PDF", url: "https://arxiv.org/pdf/1706.03762", group: "Documents" },
  { label: "Plain text", url: "https://www.rfc-editor.org/rfc/rfc2616.txt", group: "Documents" },
  { label: "JSON", url: "https://jsonplaceholder.typicode.com/posts", group: "Data" },
  { label: "XML", url: "https://www.w3schools.com/xml/note.xml", group: "Data" },
  { label: "CSV", url: "https://people.sc.fsu.edu/~jburkardt/data/csv/airtravel.csv", group: "Data" },
  { label: "Moon landing audio", url: "https://www.nasa.gov/wp-content/uploads/2015/01/590331main_ringtone_smallStep.mp3", group: "Media" },
  { label: "Speech recording", url: "https://upload.wikimedia.org/wikipedia/commons/c/c5/JFK_Establishment_of_the_Peace_Corps.ogg", group: "Media" },
  { label: "Video walkthrough", url: "https://upload.wikimedia.org/wikipedia/commons/0/03/Incubator_app_walkthrough_%28English%29.webm", group: "Media" },
  { label: "YouTube", url: "https://www.youtube.com/watch?v=jNQXAC9IVRw", group: "Media" },
];

const PARSE_COST: Record<ParseKind, string> = {
  doc: "3 credits per file. Scanned pages are 1 credit each.",
  data: "3 credits per file.",
  audio: "2 credits per minute of audio.",
  video: "2 credits per minute. YouTube captions cost 1 credit.",
};

function youtubeId(url: string): string | undefined {
  const m = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/.exec(url);
  return m?.[1];
}

function fmtDuration(seconds: number): string {
  const s = Math.round(seconds);
  return s >= 60 ? `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, "0")} s` : `${s} s`;
}

const PROVIDER_LABEL: Record<string, string> = {
  captions: "From captions",
  "youtube-captions": "From YouTube captions",
  "gateway-stt": "Speech to text",
  "groq-whisper-turbo": "Speech to text",
};

/** Plays back the file that was parsed, so the transcript can be checked against it. */
function MediaPreview({ url, kind }: { url: string; kind: ParseKind }) {
  const yt = youtubeId(url);
  if (yt)
    return (
      <div className="media-preview media-yt">
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${yt}`}
          title="YouTube video that was parsed"
          allow="encrypted-media; picture-in-picture"
          allowFullScreen
          loading="lazy"
        />
      </div>
    );
  if (kind === "audio")
    return (
      <div className="media-preview">
        <audio controls preload="none" src={url} aria-label="Audio that was parsed" />
      </div>
    );
  if (kind === "video")
    return (
      <div className="media-preview">
        <video controls preload="metadata" src={url} aria-label="Video that was parsed" />
      </div>
    );
  return null;
}

/** Vercel caps request bodies at 4.5 MB; base64 adds a third, so files stay under 3 MB here. */
const MAX_UPLOAD_BYTES = 3 * 1024 * 1024;

type PickedFile = { name: string; type: string; size: number; data: string; previewUrl: string };

function readAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).replace(/^data:[^,]*,/, ""));
    r.onerror = () => reject(r.error ?? new Error("Could not read the file"));
    r.readAsDataURL(file);
  });
}

function fmtBytes(n: number): string {
  return n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
}

export function ParseView({ refreshUser }: ViewProps) {
  const [source, setSource] = useState<"url" | "file">("url");
  const [url, setUrl] = useState("https://example.com");
  const [file, setFile] = useState<PickedFile | null>(null);
  const [fileError, setFileError] = useState<string>();
  const [describe, setDescribe] = useState(false);
  const [ran, setRan] = useState<{ url: string; kind: ParseKind } | null>(null);
  const { state, run } = useRun(refreshUser);
  const usingFile = source === "file";
  const kind = usingFile ? (file ? kindOfUrl(file.name) : "doc") : kindOfUrl(url);
  const canDescribe = kind === "video" && (usingFile || !youtubeId(url));
  const extra = canDescribe && describe ? { describeVideo: true } : {};
  // The Code tab shows this body, so the file data is a placeholder there.
  const body: Json = usingFile
    ? { file: { fileName: file?.name ?? "document.pdf", contentType: file?.type || undefined, data: "<base64 file contents>" }, ...extra }
    : { url: url.trim(), ...extra };
  const groups = ["Documents", "Data", "Media"] as const;
  const ready = usingFile ? Boolean(file) : isUrl(url);

  // Release the object URL used for the media preview when the file changes.
  useEffect(
    () => () => {
      if (file?.previewUrl) URL.revokeObjectURL(file.previewUrl);
    },
    [file],
  );

  const pick = async (f: File | undefined) => {
    setFileError(undefined);
    if (!f) return;
    if (f.size === 0) return setFileError("That file is empty.");
    if (f.size > MAX_UPLOAD_BYTES)
      return setFileError(`That file is ${fmtBytes(f.size)}. Uploads here are capped at 3 MB; for bigger files, host it and paste the address.`);
    try {
      const data = await readAsBase64(f);
      setFile({ name: f.name, type: f.type, size: f.size, data, previewUrl: URL.createObjectURL(f) });
    } catch (err) {
      setFileError(err instanceof Error ? err.message : "Could not read the file");
    }
  };

  const start = () => {
    if (usingFile && file) {
      setRan({ url: file.previewUrl, kind });
      run("/v1/parse", { file: { fileName: file.name, contentType: file.type || undefined, data: file.data }, ...extra });
    } else {
      setRan({ url: url.trim(), kind });
      run("/v1/parse", body);
    }
  };

  return (
    <>
      <ViewHead fig="parse" title="Parse a file" text="Turn documents, data files, audio and video into headings, tables and timestamped transcripts you can use directly." />
      <Work
        form={
          <RunForm
            title="File"
            cost={canDescribe && describe ? "2 credits per minute, plus 2 per minute for the description." : PARSE_COST[kind]}
            busy={state.status === "busy"}
            disabled={!ready}
            onRun={start}
          >
            <div className="choices" role="group" aria-label="File source">
              <button type="button" className="choice" aria-pressed={!usingFile} onClick={() => setSource("url")}>
                From a link
              </button>
              <button type="button" className="choice" aria-pressed={usingFile} onClick={() => setSource("file")}>
                Upload a file
              </button>
            </div>
            {usingFile ? (
              <Field id="pfile" label="File" help="PDF, Word, PowerPoint, Excel, CSV, JSON, HTML, images, audio or video, up to 3 MB." error={fileError}>
                <label
                  className={`file-drop${file ? " has-file" : ""}`}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    void pick(e.dataTransfer.files?.[0]);
                  }}
                >
                  <input
                    id="pfile"
                    type="file"
                    className="sr-only"
                    onChange={(e) => {
                      void pick(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                  {file ? (
                    <>
                      <b>{file.name}</b>
                      <span>{fmtBytes(file.size)} · choose another</span>
                    </>
                  ) : (
                    <>
                      <b>Choose a file</b>
                      <span>or drop it here</span>
                    </>
                  )}
                </label>
              </Field>
            ) : (
              <Field id="purl" label="File address" help="Web pages, PDFs, data files, audio, video and YouTube links. Pick a sample below or paste your own." error={url && !isUrl(url) ? "Start with https:// and include the domain." : undefined}>
                <input id="purl" className="input" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} />
              </Field>
            )}
            {!usingFile && <div className="sample-groups">
              {groups.map((g) => (
                <div key={g} role="group" aria-label={`${g} samples`} className="sample-group">
                  <span className="sample-label">{g}</span>
                  {PARSE_SAMPLES.filter((s) => s.group === g).map((s) => (
                    <button key={s.label} type="button" className="pill" aria-pressed={url === s.url} onClick={() => setUrl(s.url)}>
                      {s.label}
                    </button>
                  ))}
                </div>
              ))}
            </div>}
            {canDescribe && (
              <label className="check" style={{ marginTop: 12 }}>
                <input type="checkbox" checked={describe} onChange={(e) => setDescribe(e.target.checked)} />
                Also describe what&apos;s on screen
              </label>
            )}
          </RunForm>
        }
        result={
          <ResultPanel
            state={state}
            endpoint="/v1/parse"
            body={body}
            busy={<ParseLoader kind={ran?.kind ?? kind} />}
            idle={{ title: "The parsed file lands here", text: "Run to see its structure, text or transcript." }}
          >
            {(data) => {
              const s = data.structuredData ?? {};
              const meta = data.metadata?.parse ?? data.data?.metadata?.parse ?? {};
              const media = meta.kind === "audio" || meta.kind === "video";
              if (!media)
                return (
                  <PageResult
                    page={data}
                    extra={
                      <>
                        <span className="pill">{fmtNum(s.headingsCount)} headings</span>
                        <span className="pill">{fmtNum(s.linksCount)} links</span>
                      </>
                    }
                  />
                );
              const source = ran ?? { url, kind };
              return (
                <>
                  <MediaPreview url={source.url} kind={meta.kind === "audio" ? "audio" : "video"} />
                  <PageResult
                    page={data}
                    extra={
                      <>
                        {typeof meta.durationSeconds === "number" && <span className="pill">{fmtDuration(meta.durationSeconds)}</span>}
                        {meta.transcriptProvider && <span className="pill">{PROVIDER_LABEL[meta.transcriptProvider] ?? meta.transcriptProvider}</span>}
                        {meta.visionProvider && <span className="pill">Screen described</span>}
                        {Array.isArray(meta.warnings) && meta.warnings.length > 0 && <span className="pill pill-bad">{meta.warnings[0]}</span>}
                      </>
                    }
                  />
                </>
              );
            }}
          </ResultPanel>
        }
      />
    </>
  );
}

/* ---------- Crawl ---------- */

export function CrawlView({ refreshUser }: ViewProps) {
  const [url, setUrl] = useState("https://example.com");
  const [maxPages, setMaxPages] = useState(5);
  const [concurrency, setConcurrency] = useState(4);
  const [fresh, setFresh] = useState(false);
  const [sitemap, setSitemap] = useState("");
  const [include, setInclude] = useState("");
  const [exclude, setExclude] = useState("");
  const { state, trace, run } = useTraceRun(refreshUser);
  const paths = (v: string) => v.split(/[\n,]/).map((p) => p.trim()).filter(Boolean);
  const sitemapOk = !sitemap.trim() || isUrl(sitemap);
  const body: Json = {
    url: url.trim(),
    maxPages: maxPages || 5,
    concurrency: concurrency || 4,
    bypassCache: fresh,
    ...(sitemap.trim() ? { sitemapUrl: sitemap.trim() } : {}),
    ...(paths(include).length ? { includePaths: paths(include) } : {}),
    ...(paths(exclude).length ? { excludePaths: paths(exclude) } : {}),
  };

  return (
    <>
      <ViewHead fig="crawl" title="Crawl a website" text="Follow a site's pages from one address and get every page back as clean Markdown." />
      <Work
        form={
          <RunForm title="Site" cost="1 credit per page crawled." busy={state.status === "busy"} disabled={!isUrl(url) || !sitemapOk} onRun={() => run("/v1/crawl", body)}>
            <Field id="curl" label="Start at" error={url && !isUrl(url) ? "Start with https:// and include the domain." : undefined}>
              <input id="curl" className="input" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} />
            </Field>
            <div className="row-even">
              <Field id="max" label="Pages, at most">
                <input id="max" type="number" className="input" min={1} max={100} value={maxPages} onChange={(e) => setMaxPages(Number(e.target.value))} />
              </Field>
              <Field id="conc" label="At once">
                <input id="conc" type="number" className="input" min={1} max={10} value={concurrency} onChange={(e) => setConcurrency(Number(e.target.value))} />
              </Field>
            </div>
            <label className="check">
              <input type="checkbox" checked={fresh} onChange={(e) => setFresh(e.target.checked)} />
              Always fetch fresh copies
            </label>
            <details className="more-opts">
              <summary>Sitemap and paths</summary>
              <Field id="csitemap" label="Sitemap" help="Optional. Use when the sitemap isn't at /sitemap.xml." error={sitemapOk ? undefined : "Start with https:// and include the domain."}>
                <input id="csitemap" className="input" inputMode="url" placeholder="https://example.com/sitemap-docs.xml" value={sitemap} onChange={(e) => setSitemap(e.target.value)} />
              </Field>
              <div className="row-even">
                <Field id="cinc" label="Only these paths" help="Comma separated. /blog/*">
                  <input id="cinc" className="input" placeholder="/docs/*, /blog/*" value={include} onChange={(e) => setInclude(e.target.value)} />
                </Field>
                <Field id="cexc" label="Skip these paths" help="Wins over the paths kept.">
                  <input id="cexc" className="input" placeholder="/tag/*, /author/*" value={exclude} onChange={(e) => setExclude(e.target.value)} />
                </Field>
              </div>
            </details>
          </RunForm>
        }
        result={
          <ResultPanel
            state={state}
            endpoint="/v1/crawl"
            body={body}
            idle={{ title: "Crawled pages land here", text: "Run to see each page the crawl reached." }}
            trace={<RunTrace trace={trace} unit={{ kind: "page", one: "Page", many: "Pages" }} />}
          >
            {(data) => <CrawlPages data={data.result ?? data} />}
          </ResultPanel>
        }
      />
    </>
  );
}

function CrawlPages({ data }: { data: Json }) {
  const pages: Json[] = Array.isArray(data.pages) ? data.pages : [];
  const [open, setOpen] = useState(0);
  if (!pages.length) return <NoRows text="The crawl didn't reach any pages. Check the address, or try a page that links to others." />;
  return (
    <>
      <Facts>
        <span className="pill">{fmtNum(data.pagesCount ?? pages.length)} pages</span>
        {data.cachedPagesCount > 0 && <span className="pill">{fmtNum(data.cachedPagesCount)} from cache</span>}
      </Facts>
      <ul className="hits" style={{ maxHeight: 260 }}>
        {pages.map((p, k) => (
          <li key={p.url ?? k} className="hit">
            <div className="hit-top">
              <Favicon src={p.url ?? ""} />
              <button type="button" className="btn-quiet" style={{ border: 0, background: "none", padding: 0, cursor: "pointer", fontWeight: 500, textAlign: "left" }} aria-pressed={open === k} onClick={() => setOpen(k)}>
                {p.title || p.url}
              </button>
              {p.cached && <span className="pill">Cached</span>}
            </div>
            <span className="hit-url">{p.url}</span>
          </li>
        ))}
      </ul>
      {pages[open]?.markdown && (
        <div style={{ borderTop: "1px solid var(--line-2)" }}>
          <MarkdownView markdown={pages[open].markdown} />
        </div>
      )}
    </>
  );
}

/* ---------- Monitor ---------- */

export function MonitorView({ refreshUser }: ViewProps) {
  const [url, setUrl] = useState("https://example.com");
  const [interval, setIntervalMin] = useState(60);
  const [list, setList] = useState<Json[] | null>(null);
  const load = useCallback(async () => {
    const { data } = await api("/v1/monitors");
    setList(data.success ? data.monitors ?? [] : []);
  }, []);
  const after = useCallback(async () => {
    await Promise.all([refreshUser(), load()]);
  }, [refreshUser, load]);
  const { state, run } = useRun(after);
  const body = { url: url.trim(), intervalMinutes: interval || 60, checkNow: true };

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <>
      <ViewHead fig="monitor" title="Watch a page" text="Check a page on a schedule and see when its content changes." />
      <Work
        form={
          <div className="stack">
            <RunForm title="New watch" cost="1 credit per check." busy={state.status === "busy"} disabled={!isUrl(url)} onRun={() => run("/v1/monitors", body)}>
              <Field id="murl" label="Page address" error={url && !isUrl(url) ? "Start with https:// and include the domain." : undefined}>
                <input id="murl" className="input" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} />
              </Field>
              <Field id="every" label="Check every">
                <select id="every" className="select" value={interval} onChange={(e) => setIntervalMin(Number(e.target.value))}>
                  <option value={15}>15 minutes</option>
                  <option value={60}>Hour</option>
                  <option value={360}>6 hours</option>
                  <option value={1440}>Day</option>
                </select>
              </Field>
            </RunForm>
            <WatchList list={list} />
          </div>
        }
        result={
          <ResultPanel state={state} endpoint="/v1/monitors" body={body} busy={<ParseLoader kind="monitor" />} idle={{ title: "The first check lands here", text: "Add a watch to check the page now and keep checking it on schedule." }} />
        }
      />
    </>
  );
}

function WatchList({ list }: { list: Json[] | null }) {
  return (
    <section className="card" aria-labelledby="watch-h">
      <div className="card-head">
        <h2 id="watch-h">Your watches</h2>
        {list && <span className="hint">{list.length}</span>}
      </div>
      {list === null ? (
        <div className="card-body help">Loading…</div>
      ) : list.length === 0 ? (
        <div className="card-body" style={{ color: "var(--ink-3)", fontSize: 13 }}>
          Nothing watched yet.
        </div>
      ) : (
        <ul className="hits">
          {list.map((m) => (
            <li key={m.id} className="hit">
              <div className="hit-top">
                <Favicon src={m.url} />
                <span className="hit-url" style={{ color: "var(--ink)" }}>
                  {hostOf(m.url)}
                </span>
                <span className={`pill ${m.status === "active" ? "pill-ok" : ""}`}>{m.status === "active" ? "Watching" : "Paused"}</span>
              </div>
              <span className="hit-url">
                Checked {fmtWhen(m.lastCheckedAt).toLowerCase()}
                {m.lastChangeDetectedAt ? ` · changed ${fmtWhen(m.lastChangeDetectedAt).toLowerCase()}` : ""}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export type { RunState };
