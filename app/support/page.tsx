import type { Metadata } from "next";
import SiteFooter from "../_landing/SiteFooter";
import SiteHeader from "../_landing/SiteHeader";
import { SUPPORT_EMAIL } from "../../src/site/legal.js";
import { pageMetadata } from "../../src/seo/site";
import "../landing.css";
import "./support.css";

export const runtime = "nodejs";
export const revalidate = 3600;

export const metadata: Metadata = pageMetadata({
  title: "Support | Webcrawl",
  description: "Get help with Webcrawl: your account, the API, the MCP server and the ChatGPT plugin.",
  path: "/support",
});

const LINKS = [
  ["Docs and quickstart", "/docs", "Install, REST endpoints, MCP setup and self-hosting."],
  ["Connect an agent (MCP, CLI, API)", "/agents", "Setup for ChatGPT, Claude, Cursor, Codex and the REST API."],
  ["Pricing and credits", "/pricing", "What each plan includes and how credits are counted."],
  ["Alternatives", "/alternatives", "Citeable alternatives and Webcrawl vs competitor pages."],
  ["Compare to Firecrawl", "/compare/firecrawl", "License, hosting, MCP and pricing side by side."],
  ["Open-source issues", "https://github.com/brainfish-ai/webcrawl-anything/issues", "Bugs and feature requests for the local CLI and MCP server."],
  ["Privacy policy", "/privacy", "How Brainfish handles personal data."],
  ["Terms of service", "/terms", "The terms that apply to your use of Webcrawl."],
] as const;

export default function SupportPage() {
  return (
    <div className="lp">
      <SiteHeader />
      <main className="sp">
        <header className="sp-head">
          <h1>Support</h1>
          <p>
            Webcrawl is built by Brainfish Pty Ltd. Email us about your account, billing, the API, the MCP server or
            the ChatGPT plugin.
          </p>
          <a className="sp-mail" href={`mailto:${SUPPORT_EMAIL}`}>
            {SUPPORT_EMAIL}
          </a>
        </header>

        <section className="sp-section" aria-labelledby="sp-include">
          <h2 id="sp-include">What to include</h2>
          <ul>
            <li>The email address on your Webcrawl account.</li>
            <li>The tool or endpoint you used (for example <code>web_read</code> or <code>/v1/search</code>) and the URL or query.</li>
            <li>The run ID or monitor ID if you have one, and roughly when it happened.</li>
          </ul>
          <p className="sp-note">
            To ask for your account and its data to be deleted, email us from the address on the account.
            To disconnect ChatGPT, remove Webcrawl from the connected apps in your ChatGPT settings.
          </p>
        </section>

        <section className="sp-section" aria-labelledby="sp-self">
          <h2 id="sp-self">Find it yourself</h2>
          <ul className="sp-links">
            {LINKS.map(([title, href, blurb]) => (
              <li key={href}>
                <a href={href} {...(href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                  {title}
                </a>
                <span>{blurb}</span>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
