import { AuthCta } from "../_landing/authClient";
import FinalCta from "../_landing/FinalCta";
import { FeatureFigure } from "../_landing/Figures";
import JsonLd from "../_landing/JsonLd";
import SiteFooter from "../_landing/SiteFooter";
import SiteHeader, { OPEN_SOURCE_URL } from "../_landing/SiteHeader";
import { CodeSnippetEditor } from "../tools/_components/CodeSnippetEditor";
import type { ProductLander } from "../../src/content/product-landers";
import { breadcrumbJsonLd, faqPageJsonLd } from "../../src/seo/jsonld";

export default function ProductLanderPage({ page }: { page: ProductLander }) {
  return (
    <div className="lp product-lander">
      <JsonLd
        data={[
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: page.name, path: page.href },
          ]),
          faqPageJsonLd(page.faqs.map((f) => [f.question, f.answer] as const)),
        ]}
      />
      <SiteHeader />
      <main>
        <section className="hero">
          <div className="frame hero-grid">
            <div className="hero-copy">
              <p className="eyebrow">{page.eyebrow}</p>
              <h1>{page.headline}</h1>
              <p className="lead">{page.lead}</p>
              <div className="ctas">
                <AuthCta className="btn btn-violet" signedOutLabel="Start for free" signedInLabel="Open dashboard" />
                <a href={page.docsHref} className="btn btn-ghost">
                  Read the docs
                </a>
              </div>
              <p className="hero-note">
                <a href={OPEN_SOURCE_URL} target="_blank" rel="noopener noreferrer" className="fine-link">
                  Star on GitHub
                </a>
                {" · "}
                <a href="/signup" className="fine-link">
                  Get an API key
                </a>
                {" · "}
                <a href={`${page.href}.md`} className="fine-link">
                  Markdown
                </a>
              </p>
            </div>
            <div className="hero-art product-lander-art">
              <div className="fig-art">
                <FeatureFigure name={page.fig} />
              </div>
            </div>
          </div>
        </section>

        <section className="section" id="why">
          <div className="frame">
            <p className="eyebrow">For agents</p>
            <h2>Why developers pick {page.name.toLowerCase()}.</h2>
            <ul className="also" aria-label={`${page.name} highlights`}>
              {page.valueProps.map((v) => (
                <li key={v}>
                  <b>{page.name}</b> {v}
                </li>
              ))}
            </ul>
            <p className="muted-p" style={{ marginTop: 18 }}>
              Endpoint <code>{page.endpoint}</code>. {page.credits}.
            </p>
          </div>
        </section>

        <section className="section" id="example">
          <div className="frame">
            <p className="eyebrow">Example</p>
            <h2>{page.exampleTitle}</h2>
            <CodeSnippetEditor code={page.example} language="shell" label="Shell" />
            <div className="ctas" style={{ marginTop: 20 }}>
              <a className="btn btn-violet" href={page.docsHref}>
                {page.name} docs
              </a>
              <a className="btn btn-ghost" href={OPEN_SOURCE_URL} target="_blank" rel="noopener noreferrer">
                GitHub
              </a>
              <a className="btn btn-ghost" href="/signup">
                Sign up
              </a>
            </div>
          </div>
        </section>

        {page.related && page.related.length > 0 ? (
          <section className="section" id="related">
            <div className="frame">
              <p className="eyebrow">Related</p>
              <h2>Keep building</h2>
              <ul className="also" aria-label="Related pages">
                {page.related.map((r) => (
                  <li key={r.href}>
                    <a href={r.href}>{r.label}</a>
                    {r.href === "/crawl" ? " for whole-site or recursive crawling" : null}
                  </li>
                ))}
              </ul>
            </div>
          </section>
        ) : null}

        <section className="section" id="faq">
          <div className="frame split">
            <h2>Questions</h2>
            <div className="faq">
              {page.faqs.map((f) => (
                <details key={f.question}>
                  <summary>{f.question}</summary>
                  <p>{f.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <FinalCta />
      </main>
      <SiteFooter />
    </div>
  );
}
