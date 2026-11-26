"use client";

import { useState, type ReactNode } from "react";

export function DocsTabs({ children }: { children: ReactNode }) {
  const tabs = Array.isArray(children) ? children : [children];
  const [active, setActive] = useState(0);

  return (
    <div className="docs-tabs">
      <div className="docs-tabs-bar" role="tablist">
        {tabs.map((tab: any, i: number) => (
          <button
            key={i}
            type="button"
            role="tab"
            aria-selected={active === i}
            onClick={() => setActive(i)}
            className="docs-tab-btn"
          >
            {tab?.props?.label || `Tab ${i + 1}`}
          </button>
        ))}
      </div>
      <div className="docs-tabs-content">
        {tabs[active]}
      </div>
    </div>
  );
}

export function DocsTab({ children }: { label?: string; children: ReactNode }) {
  return <div className="docs-tab-panel">{children}</div>;
}
