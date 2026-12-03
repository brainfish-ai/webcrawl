"use client";

import { Check, Copy } from "@phosphor-icons/react";
import posthog from "posthog-js";
import { Children, isValidElement, useState, type ReactNode } from "react";

function captureCopy(event: string, properties?: Record<string, string>) {
  try {
    posthog.capture(event, properties);
  } catch {
    // Analytics must never break the copy action.
  }
}

function textFromChildren(node: ReactNode): string {
  return Children.toArray(node)
    .map((child) => {
      if (typeof child === "string" || typeof child === "number") return String(child);
      if (isValidElement<{ children?: ReactNode }>(child)) {
        return textFromChildren(child.props.children);
      }
      return "";
    })
    .join("");
}

export function DocsCode({
  children,
  copyEvent = "docs_code_copy",
  copyProperties,
}: {
  children?: ReactNode;
  copyEvent?: string;
  copyProperties?: Record<string, string>;
}) {
  const [copied, setCopied] = useState(false);
  const text = textFromChildren(children).replace(/\n$/, "");

  async function onCopy() {
    try {
      await navigator.clipboard?.writeText(text);
      setCopied(true);
      captureCopy(copyEvent, {
        snippet_length: String(text.length),
        ...copyProperties,
      });
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      // Clipboard can fail without permissions; keep UI quiet.
    }
  }

  return (
    <div className="docs-pre-wrap">
      <button
        type="button"
        className="docs-pre-copy"
        onClick={onCopy}
        aria-label={copied ? "Copied" : "Copy code"}
      >
        {copied ? <Check size={14} weight="bold" aria-hidden="true" /> : <Copy size={14} weight="bold" aria-hidden="true" />}
        {copied ? "Copied" : "Copy"}
      </button>
      <pre>{children}</pre>
    </div>
  );
}
