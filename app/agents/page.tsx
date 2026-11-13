import type { Metadata } from "next";
import { ArrowRight, BracketsCurly, GlobeHemisphereWest, PlugsConnected } from "@phosphor-icons/react/dist/ssr";
import { AuthCta } from "../_landing/authClient";
import AgentStory from "../_landing/AgentStory";
import FinalCta from "../_landing/FinalCta";
import { AgentConnect } from "../_landing/Interactive";
import SiteFooter from "../_landing/SiteFooter";
import SiteHeader from "../_landing/SiteHeader";
import { pageMetadata } from "../../src/seo/site";
import "../landing.css";

export const runtime = "nodejs";
export const revalidate = 3600;

export const metadata: Metadata = pageMetadata({
  title: "Agents | Webcrawl",
  description:
    "Connect the open-source Webcrawl MCP server to ChatGPT, Cursor or Claude. Live search, scrape, crawl, map and extract for AI agents.",
  path: "/agents",
});

const CHANNELS = [
  { icon: PlugsConnected, title: "MCP", text: "Connect ChatGPT, Cursor, or Claude with one URL." },
  { icon: BracketsCurly, title: "REST API", text: "Use the same search, scrape, and crawl tools from any app." },
  { icon: GlobeHemisphereWest, title: "Open source", text: "MIT-licensed engine, CLI and MCP. Hosted or self-hosted." },
];

export default function AgentsPage() {
  return (
    <div className="lp agents-page">
      <SiteHeader />
      <main>
        <section className="agents-hero">
          <div className="frame agents-hero-grid">
            <div className="agents-hero-copy">
              <p className="eyebrow">Built for agents</p>
              <h1>Give your agent the whole web.</h1>
              <p className="lead">
                One connection for live search, clean pages, and deep crawls. Webcrawl is an open-source Firecrawl
                alternative with a hosted MCP server, REST API and MIT-licensed engine.
              </p>
              <div className="ctas">
                <AuthCta className="btn btn-violet" signedOutLabel="Start for free" signedInLabel="Open dashboard" />
                <a href="#connect" className="btn btn-ghost">
                  Connect an agent <ArrowRight size={16} />
                </a>
              </div>
              <p className="hero-note">
                MCP, REST API, and CLI access. 1,000 free credits a month.{" "}
                <a href="/mcp/web-search" className="fine-link">
                  Web search MCP setup
                </a>
                .
              </p>
            </div>
            <div className="agents-hero-art">
              <AgentStory />
            </div>
          </div>
        </section>
        <section className="section agents-connect" id="connect">
          <div className="frame">
            <p className="eyebrow">Connect once</p>
            <h2>Use the tools your agent already knows.</h2>
            <p className="muted-p">
              Add Webcrawl to your agent in under a minute. Sign in once, then let it search, scrape, and crawl without
              managing another key.
            </p>
            <AgentConnect />
          </div>
        </section>
        <section className="section agents-channels">
          <div className="frame">
            <p className="eyebrow">One web layer</p>
            <h2>From prompt to page to answer.</h2>
            <div className="agents-channel-grid">
              {CHANNELS.map(({ icon: Icon, title, text }) => (
                <article className="agents-channel" key={title}>
                  <Icon size={22} weight="duotone" />
                  <h3>{title}</h3>
                  <p>{text}</p>
                </article>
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
