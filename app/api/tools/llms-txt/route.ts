import {
  buildLlmsTxtFiles,
  gateToolsRequest,
  json,
  parseUrlBody,
  toolsMapUrls,
  toolsScrapeMarkdown,
} from "../../../../src/tools/handler";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const TITLE_SCRAPE_LIMIT = 8;

/** Map a site, scrape a few titles, return llms.txt + llms-full.txt drafts. */
export async function POST(req: Request): Promise<Response> {
  const gate = gateToolsRequest(req, "llms-txt");
  if (!gate.ok) return gate.response;

  const parsed = await parseUrlBody(req);
  if ("success" in parsed && parsed.success === false) {
    return json(parsed, parsed.status);
  }
  if (!("url" in parsed)) return json(parsed, 400);

  const mapped = await toolsMapUrls(parsed.url, 40);
  if (!mapped.success) return json(mapped, mapped.status);

  const host = (() => {
    try {
      return new URL(parsed.url).hostname.replace(/^www\./, "");
    } catch {
      return parsed.url;
    }
  })();

  const candidates = mapped.links.length ? mapped.links : [parsed.url];
  const sample = candidates.slice(0, TITLE_SCRAPE_LIMIT);
  const entries: { url: string; title: string; summary?: string }[] = [];

  for (const link of sample) {
    const scraped = await toolsScrapeMarkdown(link);
    if (scraped.success) {
      const firstLine = scraped.markdown
        .split("\n")
        .map((l) => l.trim())
        .find((l) => l && !l.startsWith("#"))
        ?.slice(0, 160);
      entries.push({
        url: link,
        title: scraped.title || link,
        summary: firstLine,
      });
    } else {
      entries.push({ url: link, title: link });
    }
  }

  const files = buildLlmsTxtFiles({
    siteUrl: parsed.url,
    siteHost: host,
    entries,
  });

  return json({
    success: true,
    url: parsed.url,
    linksFound: mapped.links.length,
    entries,
    ...files,
    remainingIp: gate.rate.remainingIp,
    remainingFp: gate.rate.remainingFp,
    remainingDaily: gate.rate.remainingDaily,
  });
}
