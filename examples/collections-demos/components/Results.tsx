import { ArrowUpRight } from 'lucide-react';
import type { SearchResult } from '@/lib/webcrawl';
import { cleanResultSnippet, cleanResultTitle } from '@/lib/result-utils';

function host(url: string) {
  try {
    const u = new URL(url);
    return u.hostname.replace(/^www\./, '') + (u.pathname === '/' ? '' : u.pathname);
  } catch {
    return url;
  }
}

export function ResultItem({ result, index }: { result: SearchResult; index: number }) {
  const title = cleanResultTitle(result);
  const snippet = cleanResultSnippet(result);
  const section = result.section && result.section !== title ? result.section : null;

  return (
    <li className="group rounded-xl border border-line bg-card p-4 transition-colors hover:border-line-strong sm:p-5">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 font-mono text-[11px] text-ink-3">{String(index + 1).padStart(2, '0')}</span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <h3 className="text-[15px] tracking-[-0.01em]">{title}</h3>
            <span className="font-mono text-[11px] text-ink-3" title="Relevance score">
              {result.score.toFixed(3)}
            </span>
          </div>
          {section && <p className="mt-0.5 text-xs text-ink-3">§ {section}</p>}
          {snippet && <p className="mt-2 text-sm leading-relaxed text-ink-2">{snippet}</p>}
          <a
            href={result.url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-flex max-w-full items-center gap-1 font-mono text-xs text-olive hover:text-olive-d"
          >
            <span className="truncate">{host(result.url)}</span>
            <ArrowUpRight className="h-3 w-3 shrink-0" />
          </a>
        </div>
      </div>
    </li>
  );
}

export function ResultList({ results }: { results: SearchResult[] }) {
  return (
    <ol className="grid gap-3">
      {results.map((r, i) => (
        <ResultItem key={`${r.id}-${i}`} result={r} index={i} />
      ))}
    </ol>
  );
}
