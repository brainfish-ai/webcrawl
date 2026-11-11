import {
  FIRECRAWL_ALTERNATIVES_CHECKED,
  FIRECRAWL_ALTERNATIVES_INTRO,
  FIRECRAWL_ALTERNATIVES_RANKED,
} from "../../src/content/firecrawl-alternatives";

/** Ranked summary table for /alternatives/firecrawl (distinct from the benchmark blog post). */
export default function FirecrawlAlternativesRanked() {
  return (
    <section className="cmp-section" id="ranked">
      <h2>Best Firecrawl alternatives (ranked)</h2>
      <p>{FIRECRAWL_ALTERNATIVES_INTRO}</p>
      <p className="cmp-sub">Facts checked {FIRECRAWL_ALTERNATIVES_CHECKED} from public vendor materials and our sourced competitor pages.</p>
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
      <p>
        Want the origin story and hosted race numbers? Read{" "}
        <a href="/blog/open-source-firecrawl-alternative">We open-sourced a Firecrawl alternative</a>. For a head-to-head
        matrix, see <a href="/compare/firecrawl">Webcrawl vs Firecrawl</a>.
      </p>
    </section>
  );
}
