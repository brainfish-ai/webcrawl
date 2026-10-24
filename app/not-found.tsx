import "./landing.css";

export default function NotFound() {
  return (
    <div className="lp">
      <main className="nf grid-bg">
        <div>
          <p className="eyebrow">404</p>
          <h1>This page isn&apos;t on the web.</h1>
          <p>The link may be broken, or the page may have moved.</p>
          <a className="btn btn-violet" href="/">Back home</a>
        </div>
      </main>
    </div>
  );
}
