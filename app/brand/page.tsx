import type { Metadata } from "next";
import SiteFooter from "../_landing/SiteFooter";
import SiteHeader from "../_landing/SiteHeader";
import { Logo, LogoMark, MARK_NAMES, Wordmark, type MarkId } from "../_landing/Logo";
import { IsoWordmark } from "../_landing/IsoWordmark";
import { getSsrUser } from "../session";
import "../landing.css";
import "./brand.css";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Brand | Webcrawl",
  description: "The Webcrawl mark, wordmark and how to use them.",
  robots: { index: false },
};

const IDS: MarkId[] = ["lift", "crawl", "drop"];
const SIZES = [16, 24, 32, 64];

export default async function BrandPage() {
  const user = await getSsrUser();
  return (
    <div className="lp">
      <SiteHeader signedIn={!!user} />
      <main className="br">
        <header className="br-head">
          <h1>The Webcrawl mark</h1>
          <p>
            Three directions, drawn with the same isometric hairlines as the rest of the site. Each one
            says a single thing about the product. Pick one and it replaces the mark in the header,
            dashboard and favicon.
          </p>
        </header>

        {IDS.map((id) => (
          <section key={id} className="br-concept" aria-labelledby={`br-${id}`}>
            <div className="br-hero">
              <LogoMark id={id} size={220} />
            </div>
            <div className="br-side">
              <h2 id={`br-${id}`}>{MARK_NAMES[id].name}</h2>
              <p className="br-idea">{MARK_NAMES[id].idea}</p>

              <h3>Lockups</h3>
              <div className="br-row br-lockups">
                <Logo id={id} size={22} />
                <Logo id={id} size={18} stacked />
              </div>

              <h3>Sizes</h3>
              <div className="br-row br-sizes">
                {SIZES.map((s) => (
                  <figure key={s}>
                    <LogoMark id={id} size={s} />
                    <figcaption>{s}px</figcaption>
                  </figure>
                ))}
              </div>

              <h3>Grounds</h3>
              <div className="br-row br-grounds">
                <div className="br-tile">
                  <LogoMark id={id} size={40} />
                </div>
                <div className="br-tile ink">
                  <LogoMark id={id} size={40} />
                </div>
                <div className="br-tile violet">
                  <LogoMark id={id} size={40} />
                </div>
                <div className="br-tile ink br-lock">
                  <Logo id={id} size={18} />
                </div>
              </div>
            </div>
          </section>
        ))}

        <section className="br-word" aria-labelledby="br-word">
          <h2 id="br-word">Wordmark</h2>
          <p className="br-idea">
            Always "Webcrawl": one word, capital W. Set in the site sans at semibold with tight tracking; the mark
            sits on the cap height, never on the baseline.
          </p>
          <div className="br-word-sample">
            <Wordmark size={72} />
          </div>
        </section>

        <section className="br-word" aria-labelledby="br-isoword">
          <h2 id="br-isoword">Isometric wordmark</h2>
          <p className="br-idea">
            The word drawn in the same hairlines as the marks, standing on its line with a little depth.
            The last letter is pulled forward: one page taken out of the web, clean. Use it large, on
            covers, social cards and the hero. Below 160px wide, use the flat wordmark.
          </p>
          <div className="br-iso-sample">
            <IsoWordmark width={560} />
          </div>
          <div className="br-row br-grounds">
            <div className="br-tile br-tile-wide">
              <IsoWordmark width={200} />
            </div>
            <div className="br-tile br-tile-wide ink">
              <IsoWordmark width={200} />
            </div>
            <div className="br-tile br-tile-wide violet">
              <IsoWordmark width={200} />
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
