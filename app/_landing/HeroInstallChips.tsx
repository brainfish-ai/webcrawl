"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { HOME_PROMPT } from "../../src/content/agent-prompts";
import PromptBlock from "./PromptBlock";

const svgProps = { viewBox: "0 0 24 24", fill: "currentColor", "aria-hidden": true } as const;
const OPEN_DELAY_MS = 120;
const CLOSE_DELAY_MS = 180;

function AnthropicLogo() {
  return (
    <svg {...svgProps}>
      <path d="M17.3041 3.541h-3.6718l6.696 16.918H24Zm-10.6082 0L0 20.459h3.7442l1.3693-3.5527h7.0052l1.3693 3.5528h3.7442L10.5363 3.5409Zm-.3712 10.2232 2.2914-5.9456 2.2914 5.9456Z" />
    </svg>
  );
}

function OpenAILogo() {
  return (
    <svg {...svgProps} fillRule="evenodd">
      <path d="M9.205 8.658v-2.26c0-.19.072-.333.238-.428l4.543-2.616c.619-.357 1.356-.523 2.117-.523 2.854 0 4.662 2.212 4.662 4.566 0 .167 0 .357-.024.547l-4.71-2.759a.797.797 0 00-.856 0l-5.97 3.473zm10.609 8.8V12.06c0-.333-.143-.57-.429-.737l-5.97-3.473 1.95-1.118a.433.433 0 01.476 0l4.543 2.617c1.309.76 2.189 2.378 2.189 3.948 0 1.808-1.07 3.473-2.76 4.163zM7.802 12.703l-1.95-1.142c-.167-.095-.239-.238-.239-.428V5.899c0-2.545 1.95-4.472 4.591-4.472 1 0 1.927.333 2.712.928L8.23 5.067c-.285.166-.428.404-.428.737v6.898zM12 15.128l-2.795-1.57v-3.33L12 8.658l2.795 1.57v3.33L12 15.128zm1.796 7.23c-1 0-1.927-.332-2.712-.927l4.686-2.712c.285-.166.428-.404.428-.737v-6.898l1.974 1.142c.167.095.238.238.238.428v5.233c0 2.545-1.974 4.472-4.614 4.472zm-5.637-5.303l-4.544-2.617c-1.308-.761-2.188-2.378-2.188-3.948A4.482 4.482 0 014.21 6.327v5.423c0 .333.143.571.428.738l5.947 3.449-1.95 1.118a.432.432 0 01-.476 0zm-.262 3.9c-2.688 0-4.662-2.021-4.662-4.519 0-.19.024-.38.047-.57l4.686 2.71c.286.167.571.167.856 0l5.97-3.448v2.26c0 .19-.07.333-.237.428l-4.543 2.616c-.619.357-1.356.523-2.117.523zm5.899 2.83a5.947 5.947 0 005.827-4.756C22.287 18.339 24 15.84 24 13.296c0-1.665-.713-3.282-1.998-4.448.119-.5.19-.999.19-1.498 0-3.401-2.759-5.947-5.946-5.947-.642 0-1.26.095-1.88.31A5.962 5.962 0 0010.205 0a5.947 5.947 0 00-5.827 4.757C1.713 5.447 0 7.945 0 10.49c0 1.666.713 3.283 1.998 4.448-.119.5-.19 1-.19 1.499 0 3.401 2.759 5.946 5.946 5.946.642 0 1.26-.095 1.88-.309a5.96 5.96 0 004.162 1.713z" />
    </svg>
  );
}

/** Generic MCP / coding-agent mark (not a vendor logo). */
function McpLogo() {
  return (
    <svg {...svgProps}>
      <path d="M12 2.5a3.5 3.5 0 0 0-3.5 3.5v1.1A4.5 4.5 0 0 0 4 11.5v1a4.5 4.5 0 0 0 4.5 4.5h.1V19a3.5 3.5 0 1 0 7 0v-2h.1a4.5 4.5 0 0 0 4.5-4.5v-1a4.5 4.5 0 0 0-4.5-4.4V6A3.5 3.5 0 0 0 12 2.5Zm-1.5 3.5a1.5 1.5 0 1 1 3 0v1.05h-3V6Zm-2 5.5a2.5 2.5 0 0 1 2.5-2.45h3A2.5 2.5 0 0 1 16.5 12.5v1a2.5 2.5 0 0 1-2.5 2.5h-3A2.5 2.5 0 0 1 8.5 13.5v-1ZM12 17.5a1.5 1.5 0 0 1 1.5 1.5 1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 1.5-1.5Z" />
    </svg>
  );
}

const CHIPS: { href: string; label: string; icon: ReactNode }[] = [
  { href: "/integrations/claude-code", label: "Claude", icon: <AnthropicLogo /> },
  { href: "/integrations/codex", label: "OpenAI Codex", icon: <OpenAILogo /> },
  { href: "/agents", label: "Any MCP client", icon: <McpLogo /> },
];

function useFinePointer(): boolean {
  const [fine, setFine] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    const sync = () => setFine(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  return fine;
}

/**
 * Round logo chips under the hero CTAs. Hover / focus / tap reveals a
 * paste-prompt popover anchored below the row (Clay-style).
 */
export default function HeroInstallChips() {
  const rootRef = useRef<HTMLDivElement>(null);
  const openTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [open, setOpen] = useState(false);
  const finePointer = useFinePointer();
  const popoverId = useId();

  const clearTimers = useCallback(() => {
    if (openTimer.current) clearTimeout(openTimer.current);
    if (closeTimer.current) clearTimeout(closeTimer.current);
    openTimer.current = null;
    closeTimer.current = null;
  }, []);

  const show = useCallback(() => {
    clearTimers();
    setOpen(true);
  }, [clearTimers]);

  const hide = useCallback(() => {
    clearTimers();
    setOpen(false);
  }, [clearTimers]);

  const scheduleShow = useCallback(() => {
    clearTimers();
    openTimer.current = setTimeout(() => setOpen(true), OPEN_DELAY_MS);
  }, [clearTimers]);

  const scheduleHide = useCallback(() => {
    clearTimers();
    closeTimer.current = setTimeout(() => setOpen(false), CLOSE_DELAY_MS);
  }, [clearTimers]);

  useEffect(() => () => clearTimers(), [clearTimers]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: Event) => {
      const target = event.target as Node | null;
      if (target && rootRef.current && !rootRef.current.contains(target)) hide();
    };
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") hide();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, hide]);

  function onRowPointerEnter() {
    if (finePointer) scheduleShow();
  }

  function onRowPointerLeave() {
    if (finePointer) scheduleHide();
  }

  function onPopoverPointerEnter() {
    if (finePointer) {
      clearTimers();
      setOpen(true);
    }
  }

  function onPopoverPointerLeave() {
    if (finePointer) scheduleHide();
  }

  function onFocusWithin() {
    show();
  }

  function onBlurWithin(event: FocusEvent<HTMLDivElement>) {
    const next = event.relatedTarget as Node | null;
    if (next && rootRef.current?.contains(next)) return;
    scheduleHide();
  }

  function onRowPointerUp(event: PointerEvent<HTMLDivElement>) {
    // Touch / coarse pointer: tap the row to toggle (chip links still navigate on click).
    if (finePointer) return;
    if ((event.target as HTMLElement | null)?.closest("a.hero-install-chip")) return;
    event.preventDefault();
    setOpen((value) => !value);
  }

  function onRowKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      hide();
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      if ((event.target as HTMLElement | null)?.closest("a.hero-install-chip")) return;
      event.preventDefault();
      setOpen((value) => !value);
    }
  }

  return (
    <div
      className={`hero-install${open ? " is-open" : ""}`}
      ref={rootRef}
      onFocus={onFocusWithin}
      onBlur={onBlurWithin}
    >
      <div
        className="hero-install-row"
        onPointerEnter={onRowPointerEnter}
        onPointerLeave={onRowPointerLeave}
        onPointerUp={onRowPointerUp}
        onKeyDown={onRowKeyDown}
        aria-expanded={open}
        aria-controls={popoverId}
      >
        <span className="hero-install-label">or install directly with</span>
        <div className="hero-install-chips" role="list" aria-label="Install options">
          {CHIPS.map((chip) => (
            <a
              key={chip.href}
              className="hero-install-chip"
              href={chip.href}
              role="listitem"
              aria-label={chip.label}
              title={chip.label}
            >
              {chip.icon}
            </a>
          ))}
        </div>
      </div>
      <div
        id={popoverId}
        className="hero-prompt-popover"
        role="region"
        aria-label="Paste prompt for your coding agent"
        aria-hidden={!open}
        onPointerEnter={onPopoverPointerEnter}
        onPointerLeave={onPopoverPointerLeave}
      >
        <PromptBlock def={HOME_PROMPT} size="hero" />
      </div>
    </div>
  );
}
