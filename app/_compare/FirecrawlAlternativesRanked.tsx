import {
  FIRECRAWL_ALTERNATIVES_CHECKED,
  FIRECRAWL_ALTERNATIVES_INTRO,
  FIRECRAWL_ALTERNATIVES_OPEN_SOURCE,
  FIRECRAWL_ALTERNATIVES_PRICING,
  FIRECRAWL_ALTERNATIVES_RANKED,
} from "../../src/content/firecrawl-alternatives";

/** Ranked summary table for /alternatives/firecrawl (distinct from the benchmark blog post). */
export default function FirecrawlAlternativesRanked() {
  return (
    <>
      <section className="cmp-section" id="ranked">
        <h2>Firecrawl alternatives compared</h2>
        <p>{FIRECRAWL_ALTERNATIVES_INTRO}</p>
        <p className="cmp-sub">
          Facts checked {FIRECRAWL_ALTERNATIVES_CHECKED} from public vendor materials and our sourced competitor pages.
        </p>
        <div className="rank-table-wrap">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Product</th>
                <th>License</th>
                <th>MCP</th>
                <th>Self-host</th>
                <th>Free tier</th>
                <th>Best for</th>
              </tr>
            </thead>
            <tbody>
              {FIRECRAWL_ALTERNATIVES_RANKED.map((row) => (
                <tr key={row.rank}>
                  <td>{row.rank}</td>
                  <td>
                    <a href={row.href}>{row.name}</a>
                  </td>
                  <td>{row.license}</td>
                  <td>{row.mcp}</td>
                  <td>{row.selfHost}</td>
                  <td>{row.freeTier}</td>
                  <td>{row.bestFor}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ol>
          {FIRECRAWL_ALTERNATIVES_RANKED.map((row) => (
            <li key={`note-${row.rank}`}>
              <strong>{row.name}.</strong> {row.note}
            </li>
          ))}
        </ol>
      </section>

      <section className="cmp-section" id="open-source">
        <h2>Open source and self-hosted Firecrawl alternatives</h2>
        <p>{FIRECRAWL_ALTERNATIVES_OPEN_SOURCE}</p>
        <p>
          Sources:{" "}
          <a href="https://github.com/brainfish-ai/webcrawl" target="_blank" rel="noopener noreferrer">
            Webcrawl GitHub
          </a>
          ,{" "}
          <a href="https://github.com/unclecode/crawl4ai" target="_blank" rel="noopener noreferrer">
            Crawl4AI GitHub
          </a>
          ,{" "}
          <a href="https://github.com/D4Vinci/Scrapling" target="_blank" rel="noopener noreferrer">
            Scrapling GitHub
          </a>
          ,{" "}
          <a href="https://github.com/jina-ai/reader" target="_blank" rel="noopener noreferrer">
            Jina Reader GitHub
          </a>
          ,{" "}
          <a
            href="https://docs.firecrawl.dev/contributing/open-source-or-cloud"
            target="_blank"
            rel="noopener noreferrer"
          >
            Firecrawl open source vs cloud
          </a>
          .
        </p>
      </section>

      <section className="cmp-section" id="pricing">
        <h2>Pricing and credits</h2>
        <p>{FIRECRAWL_ALTERNATIVES_PRICING}</p>
        <p>
          Sources:{" "}
          <a href="/pricing">Webcrawl pricing</a>,{" "}
          <a href="/health">Webcrawl /health creditSchedule</a>,{" "}
          <a href="https://www.firecrawl.dev/pricing" target="_blank" rel="noopener noreferrer">
            Firecrawl pricing
          </a>
          ,{" "}
          <a href="https://docs.crawl4ai.com/" target="_blank" rel="noopener noreferrer">
            Crawl4AI docs
          </a>
          ,{" "}
          <a href="https://scrapling.readthedocs.io/en/latest/" target="_blank" rel="noopener noreferrer">
            Scrapling docs
          </a>
          .
        </p>
        <p>
          Want the origin story? Read{" "}
          <a href="/blog/open-source-firecrawl-alternative">We open-sourced a Firecrawl alternative</a>. For a
          head-to-head matrix, see <a href="/compare/firecrawl">Webcrawl vs Firecrawl</a>.
        </p>
      </section>
    </>
  );
}
