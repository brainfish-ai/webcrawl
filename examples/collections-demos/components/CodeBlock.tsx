'use client';

import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface CodeBlockProps {
  code: string;
  label?: string;
  wrap?: boolean;
}

export function CodeBlock({ code, label, wrap = false }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="overflow-hidden rounded-xl border border-line bg-paper">
      <div className="flex items-center justify-between gap-3 border-b border-line bg-sunk px-3.5 py-2">
        <span className="text-[11px] font-semibold uppercase tracking-[.04em] text-ink-3">{label ?? 'Code'}</span>
        <button
          type="button"
          onClick={copy}
          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors ${
            copied
              ? 'border-[#15803d] bg-[#dcfce7] text-[#15803d]'
              : 'border-line bg-card text-ink hover:border-ink-3'
          }`}
          aria-label={copied ? 'Copied' : `Copy ${label ?? 'code'}`}
        >
          {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre
        className={`overflow-x-auto px-4 py-3.5 text-[12.5px] leading-[1.65] text-ink ${
          wrap ? 'whitespace-pre-wrap break-words' : ''
        }`}
      >
        <code>{code}</code>
      </pre>
    </div>
  );
}
