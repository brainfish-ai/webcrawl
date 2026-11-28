"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { copyText } from "./clipboard";

import type { MonacoLanguage } from "./MonacoEditorClient";

const MonacoEditorClient = dynamic(() => import("./MonacoEditorClient"), {
  ssr: false,
});

interface CodeSnippetEditorProps {
  code: string;
  language?: MonacoLanguage;
  label?: string;
}

const SNIPPET_LINE_HEIGHT = 20;
const SNIPPET_VERTICAL_PADDING = 28;

export function CodeSnippetEditor({
  code,
  language = "shell",
  label = "Shell",
}: CodeSnippetEditorProps) {
  const [mounted, setMounted] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [editorReady, setEditorReady] = useState(false);
  const [copied, setCopied] = useState(false);

  const lineCount = Math.max(1, code.split("\n").length);
  const estimatedHeight = lineCount * SNIPPET_LINE_HEIGHT + SNIPPET_VERTICAL_PADDING;
  const [contentHeight, setContentHeight] = useState(estimatedHeight);

  useEffect(() => {
    setContentHeight(estimatedHeight);
  }, [estimatedHeight]);

  useEffect(() => {
    const checkMobile = () => {
      const mobile = window.innerWidth < 640;
      setIsMobile((prev) => {
        if (prev && !mobile) {
          setEditorReady(false);
        }
        return mobile;
      });
    };
    checkMobile();
    setMounted(true);
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  const handleCopy = async () => {
    const ok = await copyText(code);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="tool-snippet-card">
      <div className="tool-snippet-header">
        <span className="tool-snippet-label">{label}</span>
        <button
          type="button"
          className={`tool-snippet-copy${copied ? " copied" : ""}`}
          onClick={handleCopy}
        >
          {copied ? "✓ Copied" : "Copy"}
        </button>
      </div>
      {!mounted || isMobile ? (
        <pre className="tool-snippet-pre">
          <code>{code}</code>
        </pre>
      ) : (
        <div
          className="tool-snippet-editor"
          style={{ height: `${Math.max(estimatedHeight, contentHeight)}px` }}
        >
          <MonacoEditorClient
            value={code}
            language={language}
            readOnly
            hideLineNumbers
            hideScrollbars
            lineHeight={SNIPPET_LINE_HEIGHT}
            onContentHeightChange={setContentHeight}
            onReady={() => setEditorReady(true)}
          />
          {!editorReady && (
            <pre className="tool-snippet-pre tool-snippet-pre-overlay" aria-hidden="true">
              <code>{code}</code>
            </pre>
          )}
        </div>
      )}
    </div>
  );
}
