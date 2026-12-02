"use client";

import { Check, Copy } from "@phosphor-icons/react";
import posthog from "posthog-js";
import { useState } from "react";
import type { AgentPromptDef } from "../../src/content/agent-prompts";

function capturePromptCopy(properties: Record<string, string>) {
  try {
    posthog.capture("prompt_copy", properties);
  } catch {
    // Analytics must never break the copy action.
  }
}

type PromptBlockProps = {
  def: AgentPromptDef;
  /** hero = homepage popover; compact = always-visible tools / use-cases */
  size?: "hero" | "compact";
  className?: string;
};

export default function PromptBlock({ def, size = "compact", className = "" }: PromptBlockProps) {
  const [copied, setCopied] = useState(false);

  async function onCopy() {
    try {
      await navigator.clipboard?.writeText(def.prompt);
      setCopied(true);
      capturePromptCopy({
        page: def.page,
        prompt_id: def.id,
      });
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      // Clipboard can fail without permissions; keep UI quiet.
    }
  }

  return (
    <div className={`prompt-block prompt-block-${size} ${className}`.trim()}>
      <div className="prompt-block-bar">
        <span className="prompt-block-label">{def.label ?? "Paste in your coding agent"}</span>
        <button
          type="button"
          className="prompt-block-copy"
          onClick={onCopy}
          aria-label={copied ? "Copied" : "Copy prompt"}
        >
          {copied ? <Check size={14} weight="bold" aria-hidden="true" /> : <Copy size={14} weight="bold" aria-hidden="true" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <div className="prompt-block-inset">
        <p className="prompt-block-line">{def.prompt}</p>
      </div>
    </div>
  );
}
