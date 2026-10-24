/** Hard cap on text returned by any tool so one call cannot flood the model context. */
export const MAX_OUTPUT_CHARS = 24_000;

export function truncate(text: string, max = MAX_OUTPUT_CHARS): string {
  if (text.length <= max) {return text;}
  return `${text.slice(0, max)}\n\n[truncated ${text.length - max} characters]`;
}

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => !!v && typeof v === "object" && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "");
const first = (o: Rec, keys: string[]): string => {
  for (const k of keys) {
    const v = str(o[k]);
    if (v) {return v;}
  }
  return "";
};

const VERTICALS = ["products", "offers", "listings", "flights", "hotels", "businesses"] as const;

function line(o: Rec, i: number): string {
  const title = first(o, ["title", "name", "address", "airline", "productName"]) || "(untitled)";
  const price = first(o, ["priceText", "price", "pricePerNight", "minPrice"]);
  const src = first(o, ["provider", "portal", "vendor", "domain", "source"]);
  const url = first(o, ["url", "link"]);
  const meta = [price, src].filter(Boolean).join(" · ");
  return `${i + 1}. ${title}${meta ? ` (${meta})` : ""}${url ? `\n   ${url}` : ""}`;
}

/** Compact, model-friendly digest of a search response. */
export function formatSearch(res: Rec): string {
  const parts: string[] = [];
  for (const key of VERTICALS) {
    const arr = res[key];
    if (Array.isArray(arr) && arr.length) {
      parts.push(`${key} (${arr.length}):\n${arr.filter(isRec).map(line).join("\n")}`);
    }
  }
  const results = Array.isArray(res.results) ? res.results : Array.isArray(res.data) ? res.data : [];
  if (results.length) {
    parts.push(
      `results (${results.length}):\n${results
        .filter(isRec)
        .map((r, i) => {
          const desc = first(r, ["description", "snippet"]).slice(0, 240);
          return `${line(r, i)}${desc ? `\n   ${desc}` : ""}`;
        })
        .join("\n")}`
    );
  }
  return parts.length ? parts.join("\n\n") : "No results.";
}

export function formatCredits(res: Rec): string {
  const c = res.credits;
  if (!isRec(c)) {return "";}
  const bits = [
    typeof c.charged === "number" ? `charged ${c.charged}` : "",
    typeof c.remaining === "number" ? `${c.remaining} remaining` : "",
  ].filter(Boolean);
  return bits.length ? `\n\n[credits: ${bits.join(", ")}]` : "";
}

export function formatScrape(res: Rec): string {
  const d = isRec(res.data) ? res.data : res;
  const title = str(d.title) || (isRec(d.metadata) ? str(d.metadata.title) : "");
  const md = str(d.markdown) || str(d.content);
  return `${title ? `# ${title}\n\n` : ""}${md || "(no content returned)"}`;
}

export function formatMap(res: Rec): string {
  const links = Array.isArray(res.links) ? res.links : Array.isArray(res.urls) ? res.urls : [];
  const urls = links.map((l) => (isRec(l) ? str(l.url) : str(l))).filter(Boolean);
  return urls.length ? `${urls.length} URLs:\n${urls.join("\n")}` : "No URLs found.";
}

export function formatCrawl(res: Rec): string {
  const pages = Array.isArray(res.data) ? res.data : Array.isArray(res.pages) ? res.pages : [];
  if (!pages.length) {return "No pages crawled.";}
  const perPage = Math.max(1_000, Math.floor(MAX_OUTPUT_CHARS / pages.length));
  return pages
    .filter(isRec)
    .map((p) => {
      const url = str(p.url) || (isRec(p.metadata) ? str(p.metadata.sourceURL) || str(p.metadata.url) : "");
      return `## ${str(p.title) || url || "page"}\n${url}\n\n${truncate(str(p.markdown), perPage)}`;
    })
    .join("\n\n---\n\n");
}
