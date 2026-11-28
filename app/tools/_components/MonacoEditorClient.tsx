"use client";

import "./monacoEnv";
import { useEffect, useRef, useState } from "react";
import * as monaco from "monaco-editor";
import Editor, { loader, type Monaco, type OnMount } from "@monaco-editor/react";

if (typeof window !== "undefined") {
  (window as unknown as { monaco?: typeof monaco }).monaco = monaco;
  loader.config({ monaco });
}

export type MonacoLanguage =
  | "html"
  | "markdown"
  | "shell"
  | "json"
  | "xml"
  | "javascript"
  | "typescript"
  | "python";

export interface MonacoEditorClientProps {
  value: string;
  onChange?: (value: string) => void;
  language: MonacoLanguage;
  readOnly?: boolean;
  placeholder?: string;
  hideLineNumbers?: boolean;
  hideScrollbars?: boolean;
  lineHeight?: number;
  onContentHeightChange?: (height: number) => void;
  onReady?: () => void;
}

const DEFAULT_MONO_FONT =
  "'Geist Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";

function defineWebcrawlLightTheme(monacoInstance: Monaco) {
  monacoInstance.editor.defineTheme("webcrawl-light", {
    base: "vs",
    inherit: true,
    rules: [
      { token: "", foreground: "11120f" },
      { token: "comment", foreground: "686c63" },
      { token: "keyword", foreground: "15803d", fontStyle: "bold" },
      { token: "type.identifier", foreground: "15803d", fontStyle: "bold" },
      { token: "string", foreground: "15803d" },
      { token: "number", foreground: "15803d" },
      { token: "tag", foreground: "11120f", fontStyle: "bold" },
      { token: "attribute.name", foreground: "474a43" },
      { token: "attribute.value", foreground: "15803d" },
      { token: "delimiter", foreground: "686c63" },
      { token: "delimiter.html", foreground: "686c63" },
      { token: "metatag", foreground: "474a43" },
      { token: "markup.heading", foreground: "15803d", fontStyle: "bold" },
      { token: "strong", foreground: "11120f", fontStyle: "bold" },
      { token: "emphasis", foreground: "474a43", fontStyle: "italic" },
      { token: "string.link", foreground: "15803d" },
    ],
    colors: {
      "editor.background": "#fcfcf9",
      "editor.foreground": "#11120f",
      "editor.lineHighlightBackground": "#f3f2ed",
      "editorGutter.background": "#fcfcf9",
      "editorLineNumber.foreground": "#94a3b8",
      "editorLineNumber.activeForeground": "#15803d",
      "editor.selectionBackground": "#dcfce7",
      "editor.inactiveSelectionBackground": "#effbd6",
      "editorCursor.foreground": "#15803d",
      "editorWhitespace.foreground": "#e5e4dc",
      "editorWidget.background": "#fcfcf9",
      "editorWidget.foreground": "#11120f",
      "editorWidget.border": "#e5e4dc",
    },
  });
}

function resolveMonoFontFamily(): string {
  if (typeof window === "undefined") return DEFAULT_MONO_FONT;
  const cssVar = getComputedStyle(document.body).getPropertyValue("--font-mono").trim();
  if (!cssVar) return DEFAULT_MONO_FONT;
  return `${cssVar}, ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;
}

export default function MonacoEditorClient({
  value,
  onChange,
  language,
  readOnly = false,
  placeholder,
  hideLineNumbers = false,
  hideScrollbars = false,
  lineHeight,
  onContentHeightChange,
  onReady,
}: MonacoEditorClientProps) {
  const [fontFamily, setFontFamily] = useState(DEFAULT_MONO_FONT);
  const contentSizeDisposableRef = useRef<monaco.IDisposable | null>(null);

  useEffect(() => {
    setFontFamily(resolveMonoFontFamily());
    return () => {
      contentSizeDisposableRef.current?.dispose();
      contentSizeDisposableRef.current = null;
    };
  }, []);

  const handleBeforeMount = (monacoInstance: Monaco) => {
    (window as unknown as { monaco?: typeof monaco }).monaco = monaco;
    defineWebcrawlLightTheme(monacoInstance);
  };

  const handleMount: OnMount = (editor) => {
    if (onContentHeightChange) {
      const reportHeight = (height: number) => {
        onContentHeightChange(Math.max(48, Math.ceil(height)));
      };
      reportHeight(editor.getContentHeight());
      contentSizeDisposableRef.current?.dispose();
      contentSizeDisposableRef.current = editor.onDidContentSizeChange((e) => {
        reportHeight(e.contentHeight);
      });
    }
    onReady?.();
  };

  return (
    <Editor
      height="100%"
      width="100%"
      language={language}
      value={value}
      onChange={readOnly ? undefined : (val) => onChange?.(val ?? "")}
      theme="webcrawl-light"
      beforeMount={handleBeforeMount}
      onMount={handleMount}
      loading={
        <div
          style={{
            height: "100%",
            width: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "#fcfcf9",
            color: "#686c63",
            fontFamily,
            fontSize: "13px",
          }}
        >
          Loading editor…
        </div>
      }
      options={{
        readOnly,
        placeholder,
        minimap: { enabled: false },
        lineNumbers: hideLineNumbers ? "off" : "on",
        glyphMargin: false,
        lineDecorationsWidth: hideLineNumbers ? 16 : undefined,
        lineNumbersMinChars: hideLineNumbers ? 0 : undefined,
        wordWrap: "on",
        scrollBeyondLastLine: false,
        fontSize: 13.5,
        lineHeight,
        fontFamily,
        padding: hideLineNumbers ? { top: 14, bottom: 14 } : { top: 12, bottom: 12 },
        renderLineHighlight: hideLineNumbers ? "none" : "line",
        occurrencesHighlight: hideLineNumbers ? "off" : "singleFile",
        selectionHighlight: !hideLineNumbers,
        overviewRulerLanes: 0,
        overviewRulerBorder: false,
        hideCursorInOverviewRuler: true,
        scrollbar: hideScrollbars
          ? {
              vertical: "hidden",
              horizontal: "hidden",
              handleMouseWheel: false,
              alwaysConsumeMouseWheel: false,
            }
          : undefined,
        cursorBlinking: "smooth",
        smoothScrolling: true,
        quickSuggestions: false,
        suggestOnTriggerCharacters: false,
        acceptSuggestionOnEnter: "off",
        tabCompletion: "off",
        wordBasedSuggestions: "off",
        folding: false,
        automaticLayout: true,
      }}
    />
  );
}
