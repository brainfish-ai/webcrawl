import { AppFigure } from "./_app/AppFigures";
import SiteHeader from "./_landing/SiteHeader";
import "./landing.css";

export default function NotFound() {
  return (
    <div className="lp">
      <SiteHeader signedIn={false} />
      <main className="nf grid-bg">
        <div>
          <div className="nf-art">
            <AppFigure name="tray" />
          </div>
          <h1>This page isn&apos;t on the web.</h1>
          <p>The link may be broken, or the page may have moved.</p>
          <div className="nf-actions">
            <a className="btn btn-violet" href="/">
              Back home
            </a>
            <a className="btn btn-ghost" href="/app">
              Open dashboard
            </a>
          </div>
        </div>
      </main>
    </div>
  );
}
