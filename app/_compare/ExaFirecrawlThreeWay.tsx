import { EXA_FIRECRAWL_THREE_WAY } from "../../src/content/competitors";

/** Three-column Exa vs Firecrawl vs Webcrawl table for /compare/exa. Facts are sourced on the page. */
export default function ExaFirecrawlThreeWay() {
  return (
    <div className="cmp-grid-wrap">
      <table className="cmp-grid cmp-grid-three">
        <caption className="sr-only">
          Exa vs Firecrawl vs Webcrawl comparison across what each does, open source license, self-hosting, MCP and
          pricing
        </caption>
        <thead>
          <tr>
            <th scope="col">
              <span className="cmp-grid-th-inner">Topic</span>
            </th>
            <th scope="col">
              <span className="cmp-grid-th-inner">
                <span className="cmp-grid-swatch cmp-grid-swatch-dim" aria-hidden="true" />
                Exa
              </span>
            </th>
            <th scope="col">
              <span className="cmp-grid-th-inner">
                <span className="cmp-grid-swatch cmp-grid-swatch-dim" aria-hidden="true" />
                Firecrawl
              </span>
            </th>
            <th scope="col">
              <span className="cmp-grid-th-inner cmp-grid-th-hi">
                <span className="cmp-grid-swatch" aria-hidden="true" />
                Webcrawl
              </span>
            </th>
          </tr>
        </thead>
        <tbody>
          {EXA_FIRECRAWL_THREE_WAY.map((row) => (
            <tr key={row.topic}>
              <th scope="row">{row.topic}</th>
              <td>
                <div className="cmp-cell-detail">{row.exa}</div>
              </td>
              <td>
                <div className="cmp-cell-detail">{row.firecrawl}</div>
              </td>
              <td>
                <div className="cmp-cell-detail">{row.webcrawl}</div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="cmp-three-note">
        Exa facts from{" "}
        <a href="https://exa.ai/pricing" target="_blank" rel="noopener noreferrer">
          exa.ai/pricing
        </a>
        ,{" "}
        <a href="https://exa.ai/docs/get-started/exa-mcp" target="_blank" rel="noopener noreferrer">
          Exa MCP docs
        </a>{" "}
        and{" "}
        <a href="https://github.com/exa-labs/exa-mcp-server" target="_blank" rel="noopener noreferrer">
          exa-mcp-server
        </a>
        . Firecrawl facts from{" "}
        <a href="https://www.firecrawl.dev/pricing" target="_blank" rel="noopener noreferrer">
          firecrawl.dev/pricing
        </a>
        ,{" "}
        <a href="https://docs.firecrawl.dev/contributing/open-source-or-cloud" target="_blank" rel="noopener noreferrer">
          open source vs cloud
        </a>
        ,{" "}
        <a href="https://github.com/firecrawl/firecrawl" target="_blank" rel="noopener noreferrer">
          firecrawl GitHub
        </a>{" "}
        and{" "}
        <a href="https://docs.firecrawl.dev/mcp-server" target="_blank" rel="noopener noreferrer">
          Firecrawl MCP docs
        </a>
        . Webcrawl facts from this site&apos;s{" "}
        <a href="/pricing">pricing</a>, <a href="/docs">docs</a> and{" "}
        <a href="https://github.com/brainfish-ai/webcrawl" target="_blank" rel="noopener noreferrer">
          GitHub
        </a>
        .
      </p>
    </div>
  );
}
