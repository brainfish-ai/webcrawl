"use client";

import { GithubLogo, Key, Star } from "@phosphor-icons/react";
import posthog from "posthog-js";
import { useSignedIn } from "../_landing/authClient";
import { OPEN_SOURCE_URL } from "../_landing/SiteHeader";
import { formatStarCount } from "../../src/github-stars";

function captureDocsCta(event: string, properties?: Record<string, string | number | boolean>) {
  try {
    posthog.capture(event, properties);
  } catch {
    // Analytics must never break docs navigation.
  }
}

export function DocsCtaActions({ starCount }: { starCount: number | null }) {
  const signedIn = useSignedIn();
  const apiHref = signedIn ? "/app/keys" : "/signup";
  const apiLabel = signedIn ? "API keys" : "Get an API key";
  const countLabel = starCount != null ? formatStarCount(starCount) : null;

  return (
    <div className="docs-cta docs-cta-stack" role="group" aria-label="Docs actions">
      <a
        href={OPEN_SOURCE_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="docs-star"
        onClick={() =>
          captureDocsCta("docs_github_star_click", {
            location: "docs_sidebar",
            has_star_count: countLabel != null,
            ...(starCount != null ? { star_count: starCount } : {}),
          })
        }
      >
        <span className="docs-star-action">
          <Star size={14} weight="fill" aria-hidden="true" />
          Star
        </span>
        {countLabel ? (
          <span className="docs-star-count" aria-label={`${starCount!.toLocaleString()} stars on GitHub`}>
            <GithubLogo size={13} weight="fill" aria-hidden="true" />
            {countLabel}
          </span>
        ) : (
          <span className="docs-star-count docs-star-count-quiet">
            <GithubLogo size={13} weight="fill" aria-hidden="true" />
            GitHub
          </span>
        )}
      </a>
      <a
        href={apiHref}
        className="btn btn-sm btn-violet docs-cta-key"
        onClick={() =>
          captureDocsCta("docs_get_api_key_click", {
            location: "docs_sidebar",
            signed_in: signedIn,
          })
        }
      >
        <Key size={14} weight="bold" aria-hidden="true" />
        <span>{apiLabel}</span>
      </a>
    </div>
  );
}
