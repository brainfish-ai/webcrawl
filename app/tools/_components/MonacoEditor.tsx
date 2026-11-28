"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";

const MonacoEditorClient = dynamic(() => import("./MonacoEditorClient"), {
  ssr: false,
  loading: () => (
    <div
      style={{
        height: "100%",
        width: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#fcfcf9",
        color: "#686c63",
        fontFamily: "var(--font-mono), ui-monospace, monospace",
        fontSize: "13px",
      }}
    >
      Loading editor…
    </div>
  ),
});

interface MonacoEditorProps {
  value: string;
  onChange?: (value: string) => void;
  language: "html" | "markdown";
  readOnly?: boolean;
  placeholder?: string;
  height?: string;
}

export function MonacoEditor({
  value,
  onChange,
  language,
  readOnly = false,
  placeholder,
  height = "100%",
}: MonacoEditorProps) {
  const [mounted, setMounted] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 640);
    };
    checkMobile();
    setMounted(true);
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  if (!mounted) {
    return (
      <div
        className="tool-monaco-wrap"
        style={{
          height,
          background: "#fcfcf9",
        }}
      />
    );
  }

  if (isMobile) {
    return (
      <textarea
        className="tool-input-area tool-mobile-textarea"
        value={value}
        onChange={readOnly ? undefined : (e) => onChange?.(e.target.value)}
        placeholder={placeholder}
        readOnly={readOnly}
        spellCheck={false}
        aria-label={language === "html" ? "HTML input" : "Markdown output"}
      />
    );
  }

  return (
    <div className="tool-monaco-wrap" style={{ height }}>
      <div className="tool-monaco-inner">
        <MonacoEditorClient
          value={value}
          onChange={onChange}
          language={language}
          readOnly={readOnly}
          placeholder={placeholder}
        />
      </div>
    </div>
  );
}
