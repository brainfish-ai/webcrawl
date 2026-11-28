"use client";

import { useEffect, useState } from "react";
import type { DemoCard } from "../../src/demo";
import { Favicon, Photo } from "./Icons";
import MarkdownView from "./Markdown";

/**
 * Results rendered as the real-world object they stand for: a receipt for
 * shopping, a boarding pass for flights, a photo-led stay card for hotels, a listing
 * flyer for homes, a business card for local, a clipping for news, and a
 * plain page for anything else. Pure presentational; safe in server and client.
 */
export interface ObjectProps {
  category: string;
  query: string;
  cards: DemoCard[];
  markdown?: string;
  title?: string;
  compact?: boolean;
}

const host = (s: string) => s.replace(/^www\./, "");
const clip = (s: string | undefined, n: number) => (!s ? "" : s.length > n ? `${s.slice(0, n - 1)}…` : s);

export default function ResultObject(p: ObjectProps) {
  if (p.markdown) {return <Page {...p} />;}
  switch (p.category) {
    case "shopping":
      return <Receipt {...p} />;
    case "flights":
      return <BoardingPass {...p} />;
    case "hotels":
      return <StayCard {...p} />;
    case "real-estate":
      return <Listing {...p} />;
    case "business":
      return <BizCard {...p} />;
    case "security":
      return p.cards.some((c) => c.kind === "cve") ? <Advisory {...p} /> : <Page {...p} />;
    case "news":
      return <Clipping {...p} />;
    default:
      return <Page {...p} />;
  }
}

function Receipt({ query, cards, compact }: ObjectProps) {
  const rows = cards.filter((c) => c.price).slice(0, compact ? 3 : 5);
  const best = rows.find((c) => c.best) ?? rows[0];
  const worst = rows.reduce((m, c) => Math.max(m, c.priceValue ?? 0), 0);
  const saved = best?.priceValue && worst ? worst - best.priceValue : 0;
  const photo = rows.find((c) => c.image)?.image;
  return (
    <article className="obj receipt" aria-label="Price comparison receipt">
      <header>
        <Photo src={photo} alt={clip(best?.title, 60)} className="receipt-photo" fallback={null} />
        <strong>Webcrawl price check</strong>
        <span>{clip(query, 34)}</span>
      </header>
      <ol>
        {rows.map((c, i) => (
          <li key={i} className={c === best ? "is-best" : ""}>
            <Favicon src={c.url} />
            <a href={c.url} target="_blank" rel="noreferrer nofollow">{clip(c.subtitle || host(c.source), 22)}</a>
            <span className="dots" aria-hidden="true" />
            <span>{c.price}</span>
          </li>
        ))}
      </ol>
      {best && (
        <footer>
          <div className="total">
            <span>Best price</span>
            <span>{best.price}</span>
          </div>
          {saved > 1 && <p>You save ${Math.round(saved)} vs. the dearest store</p>}
          <div className="barcode" aria-hidden="true" />
        </footer>
      )}
    </article>
  );
}

function parseRoute(query: string, cards: DemoCard[]): [string, string, string, string] {
  const code = cards.map((c) => c.subtitle ?? "").find((s) => /^[A-Z]{3} → [A-Z]{3}$/.test(s));
  const [fromName, toName] = query.split(/\s+to\s+/i).map((s) => s.trim());
  if (code) {
    const [a, b] = code.split(" → ");
    return [a, b, fromName || a, toName || b];
  }
  const ab = (s = "") => s.replace(/[^a-z]/gi, "").slice(0, 3).toUpperCase() || "---";
  return [ab(fromName), ab(toName), fromName || "", toName || ""];
}

function BoardingPass({ query, cards, compact }: ObjectProps) {
  const [from, to, fromName, toName] = parseRoute(query, cards);
  const priced = cards.filter((c) => c.price);
  const best = priced.find((c) => c.best) ?? priced[0];
  const airline = cards.find((c) => c.kind === "flight" && c.title && !/\$|flights? from/i.test(c.title))?.title;
  const duration = cards.flatMap((c) => c.meta ?? []).find((m) => /hour|h\b/i.test(m));
  return (
    <article className="obj pass" aria-label="Cheapest fare as a boarding pass">
      <div className="pass-main">
        <div className="pass-top">
          <span>Boarding pass</span>
          <span>{airline ? clip(airline, 18) : "Cheapest fare"}</span>
        </div>
        <div className="route">
          <div>
            <b>{from}</b>
            <span>{clip(fromName, 14)}</span>
          </div>
          <svg viewBox="0 0 60 12" aria-hidden="true"><path d="M0 6h52M46 1l6 5-6 5" fill="none" stroke="currentColor" strokeWidth="1.4" /></svg>
          <div>
            <b>{to}</b>
            <span>{clip(toName, 14)}</span>
          </div>
        </div>
        {!compact && (
          <dl>
            <div><dt>Fares found</dt><dd>{priced.length}</dd></div>
            <div><dt>Duration</dt><dd>{duration ?? "-"}</dd></div>
            <div><dt>Via</dt><dd>{best ? clip(host(best.source), 16) : "-"}</dd></div>
          </dl>
        )}
      </div>
      <div className="pass-stub">
        <span>From</span>
        <b>{best?.price ?? "-"}</b>
        {best && <a href={best.url} target="_blank" rel="noreferrer nofollow">Book</a>}
      </div>
    </article>
  );
}

const HOTEL = (
  <svg viewBox="0 0 120 70" aria-hidden="true"><path d="M8 62h104M18 62V20h40v42M58 62V32h44v30M26 28h8v8h-8zM42 28h8v8h-8zM26 44h8v8h-8zM42 44h8v8h-8zM66 40h28M66 48h28M74 62v-8h12v8" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
);

/** "¥14,000/night" → ["¥14,000", "/night"] so the unit can sit quieter than the amount. */
const splitRate = (p = ""): [string, string] => {
  const m = p.match(/^(.*?)(\s*\/\s*night)$/i);
  return m ? [m[1], "/night"] : [p, ""];
};
const splitTitle = (t = "") => t.split(/\s+[–-]\s+/) as [string, string | undefined];

function SourcePill({ c }: { c: DemoCard }) {
  return (
    <span className="stay-src">
      <Favicon src={c.url} />
      {clip(host(c.source), 24)}
    </span>
  );
}

/**
 * Hotels: the stay itself, not a generic key card. Leads with the room/hotel
 * photo from the listing and always credits the site the listing came from.
 */
function StayCard({ cards, compact }: ObjectProps) {
  const best = cards.find((c) => c.best) ?? cards[0];
  if (!best) {return null;}
  const others = compact ? [] : cards.filter((c) => c !== best).slice(0, 4);
  const [name, note] = splitTitle(best.title);
  const [amount, unit] = splitRate(best.price);
  const hero = (
    <article className="obj stay" aria-label={`Best value stay: ${name}`}>
      <div className={best.image ? "stay-photo is-real" : "stay-photo"}>
        <Photo src={best.image} alt={`${name} room`} fallback={HOTEL} />
        <span className="stay-tag">Best value</span>
        <SourcePill c={best} />
      </div>
      <div className="stay-body">
        <div className="stay-head">
          <a className="stay-name" href={best.url} target="_blank" rel="noreferrer nofollow">{clip(name, 48)}</a>
          {best.badge && <span className="stay-stars" aria-label={`${best.badge.length} star hotel`}>{best.badge}</span>}
        </div>
        {(note || best.subtitle) && <span className="stay-note">{clip(note || best.subtitle, 56)}</span>}
        {best.meta && best.meta.length > 0 && (
          <ul className="stay-meta">{best.meta.slice(0, 3).map((m) => <li key={m}>{clip(m, 22)}</li>)}</ul>
        )}
        <div className="stay-foot">
          <span className="stay-rate"><b>{amount || "-"}</b>{unit && <small>{unit}</small>}</span>
          <a className="stay-book" href={best.url} target="_blank" rel="noreferrer nofollow">
            View on {clip(host(best.source), 18)}
          </a>
        </div>
      </div>
    </article>
  );
  if (others.length === 0) {return hero;}
  return (
    <div className="stays">
      {hero}
      <ol className="stay-stack" aria-label="More stays">
        {others.map((c, i) => {
          const [n, sub] = splitTitle(c.title);
          const [a, u] = splitRate(c.price);
          return (
            <li key={`${c.url}-${i}`}>
              <a href={c.url} target="_blank" rel="noreferrer nofollow">
                <span className={c.image ? "stack-thumb is-real" : "stack-thumb"}>
                  <Photo src={c.image} alt="" fallback={HOTEL} />
                </span>
                <span className="stack-text">
                  <span className="stay-stack-top">
                    <span className="stack-street">{clip(n, 34)}</span>
                    {c.badge && <span className="stay-stars">{c.badge}</span>}
                  </span>
                  {(sub || c.subtitle) && <span className="stack-meta">{clip(sub || c.subtitle, 40)}</span>}
                  <span className="stay-stack-bottom">
                    <span className="stack-src"><Favicon src={c.url} />{clip(host(c.source), 22)}</span>
                    {a && <span className="stay-stack-rate"><b>{a}</b>{u}</span>}
                  </span>
                </span>
              </a>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

const HOUSE = (
  <svg viewBox="0 0 120 70" aria-hidden="true"><path d="M10 62V34l28-20 28 20v28M66 62V24h44v38M76 34h8v8h-8zM92 34h8v8h-8zM76 48h8v8h-8zM92 48h8v8h-8zM30 62V46h16v16" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
);

function Listing(p: ObjectProps) {
  const c = p.cards.find((x) => x.best) ?? p.cards[0];
  const rest = p.cards.filter((x) => x !== c);
  if (p.compact || rest.length === 0) {return <ListingHero {...p} />;}
  return (
    <div className="listings">
      <ListingHero {...p} />
      <ol className="listing-stack" aria-label="More listings">
        {rest.map((r, i) => {
          const [street, ...tail] = r.title.split(/,\s*/);
          return (
            <li key={`${r.url}-${i}`}>
              <a href={r.url} target="_blank" rel="noreferrer nofollow">
                <span className={r.image ? "stack-thumb is-real" : "stack-thumb"}>
                  <Photo src={r.image} alt="" fallback={HOUSE} />
                </span>
                <span className="stack-text">
                  <b>{r.price ?? "Price on request"}</b>
                  <span className="stack-street">{clip(street, 42)}</span>
                  <span className="stack-meta">
                    {[tail[0], ...(r.meta ?? []).slice(0, 2)].filter(Boolean).join(", ")}
                  </span>
                </span>
                <span className="stack-src"><Favicon src={r.url} size={12} />{host(r.source)}</span>
              </a>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function ListingHero({ cards, compact }: ObjectProps) {
  const c = cards.find((x) => x.best) ?? cards[0];
  const more = cards.length - 1;
  const [street, suburb] = (c?.title ?? "").split(/,\s*/);
  return (
    <article className="obj listing" aria-label="Rental listing">
      <div className={c?.image ? "listing-photo is-real" : "listing-photo"}>
        <Photo
          src={c?.image}
          alt={street ? `Photo of ${street}` : "Listing photo"}
          fallback={HOUSE}
        />
        <span className="tag">For rent</span>
      </div>
      <div className="listing-body">
        <div className="listing-head">
          <b className="listing-price">{c?.price}</b>
          {c?.source && <span className="listing-src"><Favicon src={c.url} size={14} />{host(c.source)}</span>}
        </div>
        <a href={c?.url} target="_blank" rel="noreferrer nofollow">{street}</a>
        <span>{suburb}</span>
        <ul>{(c?.meta ?? []).slice(0, 3).map((m) => <li key={m}>{m}</li>)}</ul>
        {compact && more > 0 && <small>+{more} more nearby</small>}
      </div>
    </article>
  );
}

function BizCard({ cards }: ObjectProps) {
  const c = cards[0];
  const phone = cards.flatMap((x) => x.meta ?? []).find((m) => /\+?\d[\d\s()-]{6,}/.test(m));
  return (
    <article className="obj bizcard" aria-label="Business card">
      <b>{clip(c?.title, 36)}</b>
      <span className="biz-rule" aria-hidden="true" />
      {phone && <span>{phone}</span>}
      {c?.url && (
        <a className="biz-site" href={c.url} target="_blank" rel="noreferrer nofollow">
          <Favicon src={c.url} />
          {host(c.source)}
        </a>
      )}
      <span className="biz-count">{cards.length} places found</span>
    </article>
  );
}

const sevOf = (badge?: string) =>
  (badge?.match(/critical|high|medium|low/i)?.[0] ?? "none").toLowerCase();

function Advisory({ query, cards, compact }: ObjectProps) {
  const rows = cards.filter((c) => c.kind === "cve");
  const [lead, ...rest] = rows;
  const sev = sevOf(lead?.badge);
  return (
    <article className="obj advisory" aria-label="Security advisory">
      <header className="adv-head">
        <span>Security advisory</span>
        <span>{clip(query, 28)}</span>
      </header>
      {lead && (
        <div className="adv-lead">
          <div className="adv-top">
            <a href={lead.url} target="_blank" rel="noreferrer nofollow">{lead.title}</a>
            {lead.badge && <span className={`adv-sev sev-${sev}`}>{lead.badge}</span>}
          </div>
          {lead.subtitle && <p>{clip(lead.subtitle, compact ? 100 : 180)}</p>}
          {(lead.meta?.length ?? 0) > 0 && (
            <ul className="adv-meta">
              {lead.meta!.slice(0, compact ? 2 : 4).map((m) => <li key={m}>{m}</li>)}
            </ul>
          )}
        </div>
      )}
      {!compact && rest.length > 0 && (
        <ol className="adv-rest">
          {rest.slice(0, 4).map((c) => (
            <li key={c.title}>
              <span className={`adv-dot sev-${sevOf(c.badge)}`} aria-hidden="true" />
              <a href={c.url} target="_blank" rel="noreferrer nofollow">{c.title}</a>
              <span className="adv-rest-meta">{clip(c.meta?.[0], 30)}</span>
              <span className="adv-rest-score">{c.badge?.split(" ")[0] ?? "-"}</span>
            </li>
          ))}
        </ol>
      )}
      <footer className="adv-foot">
        <span>{rows.length} record{rows.length === 1 ? "" : "s"}</span>
        <span>NVD · OSV</span>
      </footer>
    </article>
  );
}

function Clipping({ cards, compact }: ObjectProps) {
  const [lead, ...rest] = cards;
  return (
    <article className="obj clipping" aria-label="News clipping">
      <span className="clip-mast">The Daily Web</span>
      <a className="clip-head" href={lead?.url} target="_blank" rel="noreferrer nofollow">{clip(lead?.title, 80)}</a>
      {lead?.subtitle && <p>{clip(lead.subtitle, compact ? 90 : 160)}</p>}
      {!compact && (
        <ul>
          {rest.slice(0, 2).map((c, i) => (
            <li key={i}><a href={c.url} target="_blank" rel="noreferrer nofollow">{clip(c.title, 70)}</a><span className="src"><Favicon src={c.url} size={12} />{host(c.source)}</span></li>
          ))}
        </ul>
      )}
    </article>
  );
}

const PAGE_SIZE = 3;

function Page({ cards, markdown, title, query }: ObjectProps) {
  const [page, setPage] = useState(0);
  const totalPages = Math.max(1, Math.ceil(cards.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);

  useEffect(() => {
    setPage(0);
  }, [query, cards]);

  const visible = cards.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  return (
    <article className="obj page" aria-label="Clean page">
      <div className="page-bar"><i /><i /><i /><span>{clip(title || query, 40)}</span></div>
      {markdown ? (
        <MarkdownView markdown={markdown} />
      ) : (
        <>
          <ul>
            {visible.map((c, i) => (
              <li key={`${safePage}-${i}`}>
                <a href={c.url} target="_blank" rel="noreferrer nofollow">
                  {clip(c.title, 70)}
                  {c.price ? ` · ${c.price}` : ""}
                </a>
                {c.subtitle && <span className="page-sub">{clip(c.subtitle, 96)}</span>}
                <span className="src"><Favicon src={c.url} size={12} />{host(c.source)}</span>
              </li>
            ))}
          </ul>
          {cards.length > 0 && (
            <nav className="page-foot" aria-label="Results pagination">
              <span className="page-count">
                {safePage * PAGE_SIZE + 1}–{Math.min((safePage + 1) * PAGE_SIZE, cards.length)} of {cards.length}
              </span>
              <div className="page-nav">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  disabled={safePage === 0}
                >
                  Prev
                </button>
                {Array.from({ length: totalPages }, (_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    className={idx === safePage ? "on" : undefined}
                    aria-current={idx === safePage ? "page" : undefined}
                    onClick={() => setPage(idx)}
                  >
                    {idx + 1}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                  disabled={safePage >= totalPages - 1}
                >
                  Next
                </button>
              </div>
            </nav>
          )}
        </>
      )}
    </article>
  );
}
