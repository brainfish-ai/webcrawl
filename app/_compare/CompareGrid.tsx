import type { Competitor } from "../../src/content/competitors";
import { comparisonGrid, type Mark } from "./marks";

function MarkIcon({ mark, label }: { mark: Mark; label: string }) {
  const title = mark === "yes" ? "Yes" : mark === "no" ? "No" : "Partial";
  return (
    <span className={`cmp-mark cmp-mark-${mark}`} title={`${title}: ${label}`}>
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
        {mark === "yes" ? (
          <path d="M3.5 8.2 L6.5 11.2 L12.5 4.8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        ) : mark === "no" ? (
          <>
            <path d="M4.5 4.5 L11.5 11.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M11.5 4.5 L4.5 11.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </>
        ) : (
          <path d="M4 8 H12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        )}
      </svg>
      <span className="sr-only">{title}</span>
    </span>
  );
}

/** Accessible comparison table with isometric-styled headers and yes/no/partial marks. */
export default function CompareGrid({ competitor }: { competitor: Competitor }) {
  const rows = comparisonGrid(competitor);
  const extras = competitor.extraCompareRows ?? [];
  return (
    <div className="cmp-grid-wrap">
      <table className="cmp-grid">
        <caption className="sr-only">
          Webcrawl vs {competitor.name} comparison across open source, self-hosting, MCP, pricing and endpoints
        </caption>
        <thead>
          <tr>
            <th scope="col">
              <span className="cmp-grid-th-inner">Topic</span>
            </th>
            <th scope="col">
              <span className="cmp-grid-th-inner cmp-grid-th-hi">
                <span className="cmp-grid-swatch" aria-hidden="true" />
                Webcrawl
              </span>
            </th>
            <th scope="col">
              <span className="cmp-grid-th-inner">
                <span className="cmp-grid-swatch cmp-grid-swatch-dim" aria-hidden="true" />
                {competitor.name}
              </span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.topic}>
              <th scope="row">{row.topic}</th>
              <td>
                <div className="cmp-cell">
                  <MarkIcon mark={row.webcrawlMark} label={row.webcrawlLabel} />
                  <div>
                    <div className="cmp-cell-label">{row.webcrawlLabel}</div>
                    <div className="cmp-cell-detail">{row.webcrawlDetail}</div>
                  </div>
                </div>
              </td>
              <td>
                <div className="cmp-cell">
                  <MarkIcon mark={row.competitorMark} label={row.competitorLabel} />
                  <div>
                    <div className="cmp-cell-label">{row.competitorLabel}</div>
                    <div className="cmp-cell-detail">{row.competitorDetail}</div>
                  </div>
                </div>
              </td>
            </tr>
          ))}
          {extras.map((row) => (
            <tr key={row.topic}>
              <th scope="row">{row.topic}</th>
              <td>
                <div className="cmp-cell-detail">{row.webcrawl}</div>
              </td>
              <td>
                <div className="cmp-cell-detail">{row.competitor}</div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
