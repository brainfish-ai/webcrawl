"use client";

import { useEffect } from "react";

/** Keeps the shell usable when one view throws, and says what broke. */
export default function ViewError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[webcrawl] view crashed", { message: error.message, digest: error.digest });
  }, [error]);

  return (
    <div className="card" role="alert">
      <h2>This view didn&apos;t load</h2>
      <p className="muted">{error.message || "Something went wrong while rendering."}</p>
      <button type="button" className="btn btn-sm" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
