import type { ReactNode } from "react";
import FinalCta from "../_landing/FinalCta";
import JsonLd from "../_landing/JsonLd";
import SiteFooter from "../_landing/SiteFooter";
import SiteHeader from "../_landing/SiteHeader";

export function SeoShell({
  children,
  jsonLd,
  wide,
}: {
  children: ReactNode;
  jsonLd?: object | object[];
  wide?: boolean;
}) {
  return (
    <div className="lp">
      {jsonLd ? <JsonLd data={jsonLd} /> : null}
      <SiteHeader />
      <main className={`seo${wide ? " seo-wide" : ""}`}>{children}</main>
      <FinalCta />
      <SiteFooter />
    </div>
  );
}

export function SeoCrumbs({ items }: { items: { name: string; href: string }[] }) {
  return (
    <p className="seo-kicker">
      {items.map((item, i) => (
        <span key={item.href}>
          {i > 0 ? <span aria-hidden="true"> / </span> : null}
          {i === items.length - 1 ? <span>{item.name}</span> : <a href={item.href}>{item.name}</a>}
        </span>
      ))}
    </p>
  );
}

export function SeoFaq({ faqs }: { faqs: { question: string; answer: string }[] }) {
  return (
    <section className="seo-section seo-faq" id="faq">
      <h2>FAQ</h2>
      {faqs.map((f) => (
        <details key={f.question}>
          <summary>{f.question}</summary>
          <p>{f.answer}</p>
        </details>
      ))}
    </section>
  );
}
