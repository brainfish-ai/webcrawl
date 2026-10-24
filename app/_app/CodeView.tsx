"use client";

import type { ReactNode } from "react";
import type { Json } from "./types";

export type Lang = "curl" | "js" | "python";

export const LANGS: Array<[Lang, string]> = [
  ["curl", "cURL"],
  ["js", "JavaScript"],
  ["python", "Python"],
];

const BASE = "https://webcrawl.app";

function indent(text: string, pad: string) {
  return text.split("\n").join(`\n${pad}`);
}

/** Python literal for a JSON value (True/False/None instead of true/false/null). */
function py(v: unknown, pad = ""): string {
  if (v === null || v === undefined) return "None";
  if (typeof v === "boolean") return v ? "True" : "False";
  if (typeof v === "number") return String(v);
  if (typeof v === "string") return JSON.stringify(v);
  const next = `${pad}    `;
  if (Array.isArray(v)) return v.length ? `[\n${v.map((x) => next + py(x, next)).join(",\n")},\n${pad}]` : "[]";
  const entries = Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== undefined);
  return entries.length ? `{\n${entries.map(([k, x]) => `${next}${JSON.stringify(k)}: ${py(x, next)}`).join(",\n")},\n${pad}}` : "{}";
}

export function snippet(lang: Lang, endpoint: string, body: Json): string {
  const json = JSON.stringify(body, null, 2);
  const url = `${BASE}${endpoint}`;
  if (lang === "js") {
    return `const res = await fetch("${url}", {
  method: "POST",
  headers: {
    Authorization: \`Bearer \${process.env.WEBCRAWL_API_KEY}\`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify(${indent(json, "  ")}),
});

const data = await res.json();`;
  }
  if (lang === "python") {
    return `import os
import requests

res = requests.post(
    "${url}",
    headers={"Authorization": f"Bearer {os.environ['WEBCRAWL_API_KEY']}"},
    json=${py(JSON.parse(json), "    ")},
)

data = res.json()`;
  }
  return `curl ${url} \\
  -H "Authorization: Bearer $WEBCRAWL_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '${json.replace(/'/g, `'\\''`)}'`;
}

/* ---------- tiny highlighter ---------- */

const KEYWORDS: Record<Lang, RegExp> = {
  curl: /^(curl)$/,
  js: /^(const|await|let|return|new|async|function)$/,
  python: /^(import|from|as|return|def|None|True|False)$/,
};

// Order matters: comments, strings, flags, numbers, words, punctuation.
const TOKEN = /(#[^\n]*|\/\/[^\n]*)|(f?"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|(\s-{1,2}[A-Za-z][\w-]*)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_$][\w$]*)|(\$[A-Z_]+)/g;

function highlight(code: string, lang: Lang): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let k = 0;
  for (const m of code.matchAll(TOKEN)) {
    const i = m.index ?? 0;
    if (i > last) out.push(code.slice(last, i));
    const [t, comment, str, flag, num, word, env] = m;
    let cls = "";
    if (comment && lang !== "curl") cls = "cv-c";
    else if (str) {
      // A string followed by ":" is an object key.
      cls = /^\s*:/.test(code.slice(i + t.length)) ? "cv-k" : "cv-s";
    } else if (flag) cls = "cv-f";
    else if (num) cls = "cv-n";
    else if (env) cls = "cv-v";
    else if (word) {
      if (KEYWORDS[lang].test(word)) cls = "cv-kw";
      else if (/^(true|false|null|True|False|None)$/.test(word)) cls = "cv-b";
      else if (code[i + word.length] === "(") cls = "cv-fn";
      else if (lang === "js" && code[i + word.length] === ":") cls = "cv-k";
    }
    out.push(cls ? <span key={k++} className={cls}>{t}</span> : t);
    last = i + t.length;
  }
  if (last < code.length) out.push(code.slice(last));
  return out;
}

export function CodeView({ code, lang }: { code: string; lang: Lang }) {
  return (
    <pre className="code cv" aria-label={`${LANGS.find(([l]) => l === lang)?.[1]} request`}>
      <code>{highlight(code, lang)}</code>
    </pre>
  );
}
