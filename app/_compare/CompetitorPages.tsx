import JsonLd from "../_landing/JsonLd";
import type { Competitor } from "../../src/content/competitors";
import {
  EXA_ALTERNATIVES_TITLE,
  EXA_COMPARE_TITLE,
  FIRECRAWL_ALTERNATIVES_TITLE,
  FIRECRAWL_COMPARE_TITLE,
  JINA_ALTERNATIVES_TITLE,
  JINA_COMPARE_TITLE,
  relatedCompetitors,
  SCRAPERAPI_ALTERNATIVES_TITLE,
  SCRAPERAPI_COMPARE_TITLE,
  SCRAPLING_ALTERNATIVES_TITLE,
  SCRAPLING_COMPARE_TITLE,
  SERPAPI_ALTERNATIVES_TITLE,
  SERPAPI_COMPARE_TITLE,
  TAVILY_ALTERNATIVES_TITLE,
  TAVILY_COMPARE_TITLE,
} from "../../src/content/competitors";
import {
  WEBCRAWL,
  WEBCRAWL_MCP_HOSTED,
  WEBCRAWL_MCP_LOCAL,
  WEBCRAWL_SOURCES,
  WEBCRAWL_SWITCH_CURL,
  WEBCRAWL_SWITCH_SEARCH_CURL,
} from "../../src/content/webcrawl-facts";
import { breadcrumbJsonLd, faqPageJsonLd, webPageJsonLd } from "../../src/seo/jsonld";
import { GITHUB_ENGINE } from "../../src/seo/site";
import { CompareHero } from "./CompareHero";
import CompareGrid from "./CompareGrid";
import ExaFirecrawlThreeWay from "./ExaFirecrawlThreeWay";
import FirecrawlAlternativesRanked from "./FirecrawlAlternativesRanked";
import "../tools/tools.css";

type Mode = "compare" | "alternatives";

function allSources(competitor: Competitor) {
  const seen = new Set<string>();
  const out: { label: string; url: string }[] = [];
  for (const s of [...WEBCRAWL_SOURCES, ...competitor.sources, { label: `${competitor.name} pricing (checked ${competitor.pricingChecked})`, url: competitor.pricingSourceUrl }]) {
    if (seen.has(s.url)) continue;
    seen.add(s.url);
    out.push(s);
  }
  return out;
}

export function competitorJsonLd(mode: Mode, competitor: Competitor, title: string, description: string, path: string) {
  const crumbs =
    mode === "compare"
      ? [
          { name: "Home", path: "/" },
          { name: "Compare", path: "/alternatives" },
          { name: `Webcrawl vs ${competitor.name}`, path },
        ]
      : [
          { name: "Home", path: "/" },
          { name: "Alternatives", path: "/alternatives" },
          { name: `${competitor.name} alternative`, path },
        ];
  return [
    webPageJsonLd({ title, description, path }),
    breadcrumbJsonLd(crumbs),
    faqPageJsonLd(competitor.faqs.map((f) => [f.question, f.answer] as const)),
  ];
}

export function ComparePageBody({ competitor }: { competitor: Competitor }) {
  const related = relatedCompetitors(competitor.slug);
  const sources = allSources(competitor);
  const isFirecrawl = competitor.slug === "firecrawl";
  const isTavily = competitor.slug === "tavily";
  const isSerpapi = competitor.slug === "serpapi";
  const isScrapling = competitor.slug === "scrapling";
  const isScraperapi = competitor.slug === "scraperapi";
  const isExa = competitor.slug === "exa";
  const isJina = competitor.slug === "jina-reader";
  const hasCtrCompareTitle =
    isFirecrawl || isTavily || isSerpapi || isScrapling || isScraperapi || isExa || isJina;

  return (
    <main className="cmp">
      <header className="cmp-head cmp-head-split">
        <div className="cmp-head-copy">
          <p className="eyebrow">Compare</p>
          <h1>
            {isFirecrawl
              ? FIRECRAWL_COMPARE_TITLE
              : isTavily
                ? TAVILY_COMPARE_TITLE
                : isSerpapi
                  ? SERPAPI_COMPARE_TITLE
                  : isScrapling
                    ? SCRAPLING_COMPARE_TITLE
                    : isScraperapi
                      ? SCRAPERAPI_COMPARE_TITLE
                      : isExa
                        ? EXA_COMPARE_TITLE
                        : isJina
                          ? JINA_COMPARE_TITLE
                    : `Webcrawl vs ${competitor.name}`}
          </h1>
          {hasCtrCompareTitle ? (
            <p className="cmp-sub" style={{ marginTop: 0 }}>
              {isExa ? "Exa vs Firecrawl compared" : `Webcrawl vs ${competitor.name}`}
            </p>
          ) : null}
          <p>{competitor.compareIntro}</p>
          <p className="cmp-sub">
            About {competitor.name}: {competitor.whatItIs} Pricing details below were checked on {competitor.pricingChecked}{" "}
            from{" "}
            <a href={competitor.pricingSourceUrl} target="_blank" rel="noopener noreferrer">
              {competitor.name}&apos;s public pricing
            </a>
            {isExa ? (
              <>
                {" "}
                and{" "}
                <a href="https://www.firecrawl.dev/pricing" target="_blank" rel="noopener noreferrer">
                  Firecrawl&apos;s public pricing
                </a>
              </>
            ) : null}
            . If a claim is not clearly published there, we omit it.
          </p>
        </div>
        <CompareHero competitorName={competitor.name} />
      </header>

      {isExa ? <ExaFirecrawlThreeWay /> : <CompareGrid competitor={competitor} />}

      <section className="cmp-section">
        <h2>When to choose {competitor.name} instead</h2>
        <ul>
          {competitor.whenToChooseThem.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>

      <section className="cmp-section">
        <h2>Best fit</h2>
        <p>{competitor.bestFitUseCase}</p>
        <p>
          Webcrawl best fit: teams that want an MIT-licensed search/scrape/crawl/map/extract API with hosted credits and MCP, or who want to self-host the engine from{" "}
          <a href={GITHUB_ENGINE} target="_blank" rel="noopener noreferrer">
            webcrawl
          </a>
          .
        </p>
      </section>

      <SwitchSection competitorName={competitor.name} notes={competitor.switchNotes} />

      <FaqSection faqs={competitor.faqs} />

      <RelatedSection mode="compare" related={related} competitorSlug={competitor.slug} />

      <SourcesSection sources={sources} />

      <p className="cmp-more">
        <a href={`/alternatives/${competitor.slug}`} className="btn btn-ghost">
          {isFirecrawl ? "Firecrawl alternatives" : `${competitor.name} alternative overview`}
        </a>
        {isFirecrawl ? (
          <>
            <a href="/alternatives" className="btn btn-ghost">
              All alternatives
            </a>
            <a href="/blog/open-source-firecrawl-alternative" className="btn btn-ghost">
              Origin story
            </a>
            <a href="/web-scraping-api" className="btn btn-ghost">
              Web scraping API
            </a>
            <a href="/scrape" className="btn btn-ghost">
              Scrape
            </a>
          </>
        ) : null}
        {isTavily || isSerpapi || isScrapling || isScraperapi || isExa || isJina ? (
          <>
            <a href="/alternatives" className="btn btn-ghost">
              All alternatives
            </a>
            {isExa ? (
              <>
                <a href="/alternatives/firecrawl" className="btn btn-ghost">
                  Firecrawl alternatives
                </a>
                <a href="/compare/firecrawl" className="btn btn-ghost">
                  Webcrawl vs Firecrawl
                </a>
              </>
            ) : null}
            {isTavily || isSerpapi || isExa ? (
              <a href="/search" className="btn btn-ghost">
                Search
              </a>
            ) : null}
            {isExa || isJina ? (
              <a href="/mcp/web-search" className="btn btn-ghost">
                Web search MCP
              </a>
            ) : null}
            {isExa ? (
              <a href="/docs/mcp" className="btn btn-ghost">
                MCP docs
              </a>
            ) : null}
            <a href="/web-scraping-api" className="btn btn-ghost">
              Web scraping API
            </a>
            <a href="/url-to-markdown" className="btn btn-ghost">
              URL to Markdown
            </a>
            {isExa || isJina ? (
              <>
                <a href="/glossary/html-to-markdown" className="btn btn-ghost">
                  HTML to Markdown
                </a>
                <a href="/tools/html-to-markdown" className="btn btn-ghost">
                  HTML to Markdown tool
                </a>
                <a href="/alternatives/tavily" className="btn btn-ghost">
                  Tavily alternatives
                </a>
              </>
            ) : null}
            {isTavily || isSerpapi || isExa ? (
              <a href="/blog/how-to-give-ai-agent-web-access" className="btn btn-ghost">
                Agent web access guide
              </a>
            ) : null}
            {isScraperapi ? (
              <a href="/blog/best-web-scraping-apis-for-llms" className="btn btn-ghost">
                Best web scraping APIs for LLMs
              </a>
            ) : null}
          </>
        ) : null}
        <a href="/docs" className="btn btn-ghost">
          Read the docs
        </a>
        <a href="/pricing" className="btn btn-ghost">
          Pricing
        </a>
        {isExa ? (
          <a href={GITHUB_ENGINE} className="btn btn-ghost" target="_blank" rel="noopener noreferrer">
            GitHub
          </a>
        ) : null}
        <a href="/signup" className="btn btn-violet">
          Start for free
        </a>
      </p>
    </main>
  );
}

export function AlternativesPageBody({ competitor }: { competitor: Competitor }) {
  const related = relatedCompetitors(competitor.slug);
  const sources = allSources(competitor);
  const isFirecrawl = competitor.slug === "firecrawl";
  const isTavily = competitor.slug === "tavily";
  const isSerpapi = competitor.slug === "serpapi";
  const isScrapling = competitor.slug === "scrapling";
  const isScraperapi = competitor.slug === "scraperapi";
  const isExa = competitor.slug === "exa";
  const isJina = competitor.slug === "jina-reader";

  return (
    <main className="cmp">
      <header className="cmp-head cmp-head-split">
        <div className="cmp-head-copy">
          <p className="eyebrow">Alternatives</p>
          <h1>
            {isFirecrawl
              ? FIRECRAWL_ALTERNATIVES_TITLE
              : isTavily
                ? TAVILY_ALTERNATIVES_TITLE
                : isSerpapi
                  ? SERPAPI_ALTERNATIVES_TITLE
                  : isScrapling
                    ? SCRAPLING_ALTERNATIVES_TITLE
                    : isScraperapi
                      ? SCRAPERAPI_ALTERNATIVES_TITLE
                      : isExa
                        ? EXA_ALTERNATIVES_TITLE
                        : isJina
                          ? JINA_ALTERNATIVES_TITLE
                  : `Best open-source ${competitor.altNoun} alternative for AI agents`}
          </h1>
          <p>{competitor.alternativesIntro}</p>
          <p className="cmp-sub">
            Webcrawl is Brainfish&apos;s MIT-licensed web access API for agents: {WEBCRAWL.endpoints}. Hosted API includes{" "}
            {WEBCRAWL.freeCredits}. Engine:{" "}
            <a href={GITHUB_ENGINE} target="_blank" rel="noopener noreferrer">
              {GITHUB_ENGINE}
            </a>
            .
          </p>
        </div>
        <CompareHero competitorName={competitor.name} />
      </header>

      {isFirecrawl ? <FirecrawlAlternativesRanked /> : null}

      <section className="cmp-section">
        <h2>What {competitor.name} is</h2>
        <p>{competitor.whatItIs}</p>
        <ul>
          <li>
            Pricing model ({competitor.pricingChecked}): {competitor.pricingModel}{" "}
            <a href={competitor.pricingSourceUrl} target="_blank" rel="noopener noreferrer">
              Source
            </a>
          </li>
          <li>
            Open source: {competitor.openSource}
            {competitor.openSourceSourceUrl ? (
              <>
                {" "}
                <a href={competitor.openSourceSourceUrl} target="_blank" rel="noopener noreferrer">
                  Source
                </a>
              </>
            ) : null}
          </li>
          <li>
            Self-hostable: {competitor.selfHostable}
            {competitor.selfHostableSourceUrl ? (
              <>
                {" "}
                <a href={competitor.selfHostableSourceUrl} target="_blank" rel="noopener noreferrer">
                  Source
                </a>
              </>
            ) : null}
          </li>
          <li>
            MCP server: {competitor.mcpServer}
            {competitor.mcpSourceUrl ? (
              <>
                {" "}
                <a href={competitor.mcpSourceUrl} target="_blank" rel="noopener noreferrer">
                  Source
                </a>
              </>
            ) : null}
          </li>
          <li>Best-fit use case: {competitor.bestFitUseCase}</li>
        </ul>
      </section>

      <section className="cmp-section">
        <h2>Main capabilities ({competitor.name})</h2>
        <ul>
          {competitor.mainCapabilities.map((cap) => (
            <li key={cap}>{cap}</li>
          ))}
        </ul>
      </section>

      <CompareGrid competitor={competitor} />

      <section className="cmp-section">
        <h2>When to choose {competitor.name} instead</h2>
        <ul>
          {competitor.whenToChooseThem.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>

      <SwitchSection competitorName={competitor.name} notes={competitor.switchNotes} />

      <FaqSection faqs={competitor.faqs} />

      <RelatedSection mode="alternatives" related={related} competitorSlug={competitor.slug} />

      <SourcesSection sources={sources} />

      <p className="cmp-more">
        <a href={`/compare/${competitor.slug}`} className="btn btn-ghost">
          Webcrawl vs {competitor.name}
        </a>
        {isFirecrawl ? (
          <>
            <a href="/alternatives" className="btn btn-ghost">
              All alternatives
            </a>
            <a href="/blog/open-source-firecrawl-alternative" className="btn btn-ghost">
              Origin story
            </a>
            <a href="/web-scraping-api" className="btn btn-ghost">
              Web scraping API
            </a>
            <a href="/blog/best-open-source-web-scraping-tools" className="btn btn-ghost">
              Open source scraping tools
            </a>
          </>
        ) : null}
        {isTavily || isSerpapi || isScrapling || isScraperapi || isExa || isJina ? (
          <>
            <a href="/alternatives" className="btn btn-ghost">
              All alternatives
            </a>
            {isTavily || isSerpapi || isExa ? (
              <a href="/search" className="btn btn-ghost">
                Search
              </a>
            ) : null}
            {isExa || isJina ? (
              <a href="/mcp/web-search" className="btn btn-ghost">
                Web search MCP
              </a>
            ) : null}
            <a href="/web-scraping-api" className="btn btn-ghost">
              Web scraping API
            </a>
            <a href="/url-to-markdown" className="btn btn-ghost">
              URL to Markdown
            </a>
            {isExa || isJina ? (
              <>
                <a href="/glossary/html-to-markdown" className="btn btn-ghost">
                  HTML to Markdown
                </a>
                <a href="/tools/html-to-markdown" className="btn btn-ghost">
                  HTML to Markdown tool
                </a>
                <a href="/alternatives/tavily" className="btn btn-ghost">
                  Tavily alternatives
                </a>
              </>
            ) : null}
            {isTavily || isSerpapi || isExa ? (
              <a href="/blog/how-to-give-ai-agent-web-access" className="btn btn-ghost">
                Agent web access guide
              </a>
            ) : null}
            {isScraperapi ? (
              <a href="/blog/best-web-scraping-apis-for-llms" className="btn btn-ghost">
                Best web scraping APIs for LLMs
              </a>
            ) : null}
          </>
        ) : null}
        <a href="/docs" className="btn btn-ghost">
          Read the docs
        </a>
        <a href="/pricing" className="btn btn-ghost">
          Pricing
        </a>
        <a href={GITHUB_ENGINE} className="btn btn-ghost" target="_blank" rel="noopener noreferrer">
          GitHub
        </a>
        <a href="/signup" className="btn btn-violet">
          Start for free
        </a>
      </p>
    </main>
  );
}

function SwitchSection({ competitorName, notes }: { competitorName: string; notes: string[] }) {
  return (
    <section className="cmp-section" id="switch">
      <h2>How to switch to Webcrawl</h2>
      <ul>
        {notes.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
      <p>Scrape example (hosted REST):</p>
      <pre>
        <code>{WEBCRAWL_SWITCH_CURL}</code>
      </pre>
      <p>Search example:</p>
      <pre>
        <code>{WEBCRAWL_SWITCH_SEARCH_CURL}</code>
      </pre>
      <p>Hosted MCP config:</p>
      <pre>
        <code>{WEBCRAWL_MCP_HOSTED}</code>
      </pre>
      <p>Local MCP with API key:</p>
      <pre>
        <code>{WEBCRAWL_MCP_LOCAL}</code>
      </pre>
      <p>
        Auth uses <code>Authorization: Bearer</code> or <code>X-API-Key</code>. See <a href="/docs">/docs</a>,{" "}
        <a href="/pricing">/pricing</a>, and credit costs on <a href="/health">/health</a>. Moving off {competitorName}{" "}
        does not require matching their SDK; start with scrape/search and grow into crawl/map/extract.
      </p>
    </section>
  );
}

function FaqSection({ faqs }: { faqs: Competitor["faqs"] }) {
  return (
    <section className="cmp-section" id="faq">
      <h2>FAQ</h2>
      <dl className="cmp-faq">
        {faqs.map((f) => (
          <div key={f.question} className="cmp-faq-item">
            <dt>{f.question}</dt>
            <dd>{f.answer}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function RelatedSection({
  mode,
  related,
  competitorSlug,
}: {
  mode: Mode;
  related: Competitor[];
  competitorSlug?: string;
}) {
  if (related.length === 0) return null;
  const isFirecrawlCompare = mode === "compare" && competitorSlug === "firecrawl";
  const isTavilyPage = competitorSlug === "tavily";
  const isSerpapiPage = competitorSlug === "serpapi";
  const isScraplingPage = competitorSlug === "scrapling";
  const isScraperapiPage = competitorSlug === "scraperapi";
  const isExaPage = competitorSlug === "exa";
  const isJinaPage = competitorSlug === "jina-reader";
  const showCtrRelated =
    isTavilyPage || isSerpapiPage || isScraplingPage || isScraperapiPage || isExaPage || isJinaPage;
  return (
    <section className="cmp-section">
      <h2>Related comparisons</h2>
      <ul className="cmp-related">
        {related.map((c) => (
          <li key={c.slug}>
            {mode === "compare" ? (
              <>
                <a href={`/compare/${c.slug}`}>Webcrawl vs {c.name}</a>
                {" · "}
                <a href={`/alternatives/${c.slug}`}>{c.name} alternative</a>
              </>
            ) : (
              <>
                <a href={`/alternatives/${c.slug}`}>{c.name} alternative</a>
                {" · "}
                <a href={`/compare/${c.slug}`}>Webcrawl vs {c.name}</a>
              </>
            )}
          </li>
        ))}
        {isFirecrawlCompare ? (
          <>
            <li>
              <a href="/alternatives/firecrawl">Firecrawl alternatives</a>
              {" · "}
              <a href="/blog/open-source-firecrawl-alternative">Open-source Firecrawl alternative blog</a>
            </li>
            <li>
              <a href="/web-scraping-api">Web scraping API</a>
              {" · "}
              <a href="/scrape">Scrape</a>
              {" · "}
              <a href="/docs">Docs</a>
            </li>
          </>
        ) : null}
        {showCtrRelated ? (
          <>
            <li>
              {isTavilyPage ? (
                mode === "compare" ? (
                  <a href="/alternatives/tavily">Tavily alternatives</a>
                ) : (
                  <a href="/compare/tavily">MIT search API vs Tavily</a>
                )
              ) : isSerpapiPage ? (
                mode === "compare" ? (
                  <a href="/alternatives/serpapi">SerpAPI alternatives</a>
                ) : (
                  <a href="/compare/serpapi">MIT search API vs SerpAPI</a>
                )
              ) : isScraplingPage ? (
                mode === "compare" ? (
                  <a href="/alternatives/scrapling">Scrapling alternatives</a>
                ) : (
                  <a href="/compare/scrapling">Hosted scrape API vs Scrapling</a>
                )
              ) : isExaPage ? (
                mode === "compare" ? (
                  <a href="/alternatives/exa">Exa alternatives</a>
                ) : (
                  <a href="/compare/exa">{EXA_COMPARE_TITLE}</a>
                )
              ) : isJinaPage ? (
                mode === "compare" ? (
                  <a href="/alternatives/jina-reader">Jina Reader alternative</a>
                ) : (
                  <a href="/compare/jina-reader">MIT scrape API vs Jina Reader</a>
                )
              ) : mode === "compare" ? (
                <a href="/alternatives/scraperapi">ScraperAPI alternatives</a>
              ) : (
                <a href="/compare/scraperapi">MIT scrape API vs ScraperAPI</a>
              )}
              {" · "}
              {isExaPage && mode === "compare" ? (
                <>
                  <a href="/alternatives/firecrawl">Firecrawl alternatives</a>
                  {" · "}
                  <a href="/compare/firecrawl">Webcrawl vs Firecrawl</a>
                  {" · "}
                </>
              ) : null}
              {isTavilyPage || isSerpapiPage || isExaPage ? (
                <>
                  <a href="/search">Search</a>
                  {" · "}
                </>
              ) : null}
              {isExaPage || isJinaPage ? (
                <>
                  <a href="/mcp/web-search">Web search MCP</a>
                  {" · "}
                </>
              ) : null}
              {isExaPage ? (
                <>
                  <a href="/docs/mcp">MCP docs</a>
                  {" · "}
                </>
              ) : null}
              <a href="/web-scraping-api">Web scraping API</a>
            </li>
            <li>
              <a href="/url-to-markdown">URL to Markdown</a>
              {" · "}
              {isExaPage || isJinaPage ? (
                <>
                  <a href="/glossary/html-to-markdown">HTML to Markdown</a>
                  {" · "}
                  <a href="/tools/html-to-markdown">HTML to Markdown tool</a>
                  {" · "}
                </>
              ) : null}
              {isTavilyPage || isSerpapiPage || isExaPage ? (
                <>
                  <a href="/blog/how-to-give-ai-agent-web-access">How to give an AI agent web access</a>
                  {" · "}
                </>
              ) : null}
              {isScraperapiPage ? (
                <>
                  <a href="/blog/best-web-scraping-apis-for-llms">Best web scraping APIs for LLMs</a>
                  {" · "}
                </>
              ) : null}
              {isSerpapiPage || isExaPage || isJinaPage ? (
                <>
                  <a href="/alternatives/tavily">Tavily alternatives</a>
                  {" · "}
                </>
              ) : null}
              <a href="/docs">Docs</a>
            </li>
          </>
        ) : null}
        <li>
          <a href="/alternatives">All alternatives</a>
          {" · "}
          <a href="/docs">Docs</a>
          {" · "}
          <a href="/blog">Blog</a>
        </li>
      </ul>
    </section>
  );
}

function SourcesSection({ sources }: { sources: { label: string; url: string }[] }) {
  return (
    <section className="cmp-section">
      <h2>Sources</h2>
      <ol className="cmp-sources">
        {sources.map((s) => (
          <li key={s.url}>
            <a href={s.url} target="_blank" rel="noopener noreferrer">
              {s.label}
            </a>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function CompetitorJsonLd({
  mode,
  competitor,
  title,
  description,
  path,
}: {
  mode: Mode;
  competitor: Competitor;
  title: string;
  description: string;
  path: string;
}) {
  return <JsonLd data={competitorJsonLd(mode, competitor, title, description, path)} />;
}
