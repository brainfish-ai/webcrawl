"use client";

import { GithubLogo, Key, Star } from "@phosphor-icons/react";
import posthog from "posthog-js";
import { useSignedIn } from "../_landing/authClient";
import { OPEN_SOURCE_URL } from "../_landing/SiteHeader";
import { formatStarCount } from "../../src/github-stars";

function captureCta(event: string, properties?: Record<string, string | number | boolean>) {
  try {
    posthog.capture(event, properties);
  } catch {
    // Analytics must never break navigation.
  }
}

export type DocsCtaActionsProps = {
  starCount: number | null;
  /** PostHog event for the GitHub star button. */
  starEvent?: string;
  /** PostHog event for the API key button. */
  apiKeyEvent?: string;
  /** Analytics location tag (docs_sidebar, blog_top, blog_end, ...). */
  location?: string;
  /** Extra PostHog properties (e.g. post_slug on blog). */
  properties?: Record<string, string | number | boolean>;
  /** stack = sidebar column; row = compact horizontal card. */
  layout?: "stack" | "row";
  /** Accessible name for the action group. */
  ariaLabel?: string;
};

export function DocsCtaActions({
  starCount,
  starEvent = "docs_github_star_click",
  apiKeyEvent = "docs_get_api_key_click",
  location = "docs_sidebar",
  properties,
  layout = "stack",
  ariaLabel = "Docs actions",
}: DocsCtaActionsProps) {
  const signedIn = useSignedIn();
  const apiHref = signedIn ? "/app/keys" : "/signup";
  const apiLabel = signedIn ? "API keys" : "Get an API key";
  const countLabel = starCount != null ? formatStarCount(starCount) : null;
  const layoutClass = layout === "row" ? "docs-cta-row" : "docs-cta-stack";

  return (
    <div className={`docs-cta ${layoutClass}`} role="group" aria-label={ariaLabel}>
      <a
        href={OPEN_SOURCE_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="docs-star"
        onClick={() =>
          captureCta(starEvent, {
            location,
            has_star_count: countLabel != null,
            ...(starCount != null ? { star_count: starCount } : {}),
            ...properties,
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
          captureCta(apiKeyEvent, {
            location,
            signed_in: signedIn,
            ...properties,
          })
        }
      >
        <Key size={14} weight="bold" aria-hidden="true" />
        <span>{apiLabel}</span>
      </a>
    </div>
  );
}
