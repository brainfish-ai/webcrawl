'use client';

import { useId, useState, type FormEvent } from 'react';
import { ArrowUpRight, Check } from 'lucide-react';
import { Button } from '@/components/Button';
import { Card, CardHeader } from '@/components/Card';
import { EmptyState, ErrorState, LoadingState, SetupState } from '@/components/States';

interface ToolCall {
  id: string;
  name: string;
  input: Record<string, unknown>;
  status: 'running' | 'complete';
}

interface Finding {
  title: string;
  description: string;
  priority?: 'high' | 'medium' | 'low';
  sources: string[];
}

interface AnalysisResult {
  contentGaps: Finding[];
  aeoOpportunities: Finding[];
  technicalIssues: Finding[];
  actionItems: Array<{ priority: number; action: string; impact: string }>;
}

type Status = 'idle' | 'running' | 'done' | 'setup' | 'error';

const priorityCls: Record<string, string> = {
  high: 'border-[#f3c9c2] bg-danger-soft text-danger',
  medium: 'border-[#ecd9a6] bg-[#fdf7e7] text-[#8a5a00]',
  low: 'border-line bg-sunk text-ink-2',
};

function summarize(input: Record<string, unknown>) {
  return Object.entries(input)
    .map(([k, v]) => `${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`)
    .join(' · ');
}

function FindingList({ eyebrow, title, items }: { eyebrow: string; title: string; items: Finding[] }) {
  return (
    <Card>
      <CardHeader eyebrow={eyebrow} title={title} />
      {items.length === 0 ? (
        <p className="px-6 py-5 text-sm text-ink-3">Nothing to report in this category.</p>
      ) : (
        <ul>
          {items.map((f, i) => (
            <li key={i} className="border-t border-line px-6 py-4 first:border-t-0">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h3 className="text-[15px] tracking-[-0.01em]">{f.title}</h3>
                {f.priority && (
                  <span className={`chip ${priorityCls[f.priority] ?? priorityCls.low}`}>{f.priority}</span>
                )}
              </div>
              <p className="mt-1.5 text-sm text-ink-2">{f.description}</p>
              {f.sources?.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1">
                  {f.sources.map((s, j) => (
                    <a
                      key={j}
                      href={s}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-mono text-xs text-olive hover:text-olive-d"
                    >
                      Source {j + 1}
                      <ArrowUpRight className="h-3 w-3" />
                    </a>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export function SeoAgent() {
  const [siteUrl, setSiteUrl] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  const [toolCalls, setToolCalls] = useState<ToolCall[]>([]);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const siteId = useId();
  const queryId = useId();
  const running = status === 'running';

  const analyze = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!siteUrl || !query) return;
    setStatus('running');
    setError(null);
    setToolCalls([]);
    setResult(null);

    try {
      const res = await fetch('/api/seo-agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ siteUrl, query }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || `Analysis failed (${res.status}).`);
        setStatus(res.status === 503 && data.setup ? 'setup' : 'error');
        return;
      }

      const reader = res.body?.getReader();
      if (!reader) throw new Error('The response stream was not available.');
      const decoder = new TextDecoder();
      let buffer = '';
      let failed = false;
      let finished = false;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const data = JSON.parse(line.slice(6));
          if (data.type === 'tool_start') {
            setToolCalls((prev) => [...prev, { id: data.id, name: data.name, input: data.input ?? {}, status: 'running' }]);
          } else if (data.type === 'tool_complete') {
            setToolCalls((prev) => prev.map((tc) => (tc.id === data.id ? { ...tc, status: 'complete' } : tc)));
          } else if (data.type === 'result') {
            setResult(data.result);
            finished = true;
          } else if (data.type === 'error') {
            setError(data.error);
            failed = true;
          }
        }
      }
      setStatus(failed ? 'error' : finished ? 'done' : 'error');
      if (!failed && !finished) setError('The agent stopped before returning a report.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Analysis failed.');
      setStatus('error');
    }
  };

  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader
          eyebrow="Live demo"
          title="Run an analysis"
          description="The agent maps up to 10 pages of your site, reads them, searches the live web for your query and writes a cited report. Limited to 3 runs per hour."
        />
        <form onSubmit={analyze} className="grid gap-4 p-6 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <div>
            <label htmlFor={siteId} className="label">
              Site URL
            </label>
            <input
              id={siteId}
              type="url"
              required
              placeholder="https://example.com"
              value={siteUrl}
              onChange={(e) => setSiteUrl(e.target.value)}
              disabled={running}
              className="field"
            />
          </div>
          <div>
            <label htmlFor={queryId} className="label">
              Target query
            </label>
            <input
              id={queryId}
              type="text"
              required
              maxLength={200}
              placeholder="web scraping API"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              disabled={running}
              className="field"
            />
          </div>
          <Button type="submit" loading={running} disabled={!siteUrl || !query} className="h-11">
            {running ? 'Analysing' : 'Start analysis'}
          </Button>
        </form>

        <div className="border-t border-line p-6" aria-live="polite">
          {status === 'idle' && (
            <EmptyState title="The agent’s tool calls will stream here">
              Each call to map, crawl, scrape or search shows up as the agent makes it.
            </EmptyState>
          )}
          {status === 'setup' && (
            <SetupState title="Add your API keys to run the agent">
              <p>{error}</p>
            </SetupState>
          )}
          {status === 'error' && (
            <ErrorState
              title="The analysis didn’t finish"
              action={
                <Button variant="secondary" size="sm" onClick={() => analyze()}>
                  Try again
                </Button>
              }
            >
              {error}
            </ErrorState>
          )}
          {running && toolCalls.length === 0 && (
            <LoadingState title="Starting the agent">Claude is planning which pages to read first.</LoadingState>
          )}
          {toolCalls.length > 0 && (
            <div className={status === 'error' ? 'mt-5' : ''}>
              <p className="fig-no mb-3">Agent activity · {toolCalls.length} tool calls</p>
              <ol className="overflow-hidden rounded-xl border border-line">
                {toolCalls.map((call) => (
                  <li key={call.id} className="flex items-start gap-3 border-t border-line bg-card px-4 py-3 first:border-t-0">
                    <span className="mt-1 grid h-4 w-4 shrink-0 place-items-center text-olive">
                      {call.status === 'running' ? <span className="spinner" /> : <Check className="h-3.5 w-3.5" />}
                    </span>
                    <div className="min-w-0">
                      <code className="text-[13px] font-semibold">{call.name}</code>
                      <p className="truncate font-mono text-xs text-ink-3">{summarize(call.input)}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      </Card>

      {result && (
        <>
          <Card>
            <CardHeader eyebrow="Report" title="Prioritised actions" />
            <ol>
              {result.actionItems.map((item, i) => (
                <li key={i} className="flex gap-4 border-t border-line px-6 py-4 first:border-t-0">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border-[1.5px] border-ink bg-lime font-mono text-xs font-semibold">
                    {item.priority}
                  </span>
                  <div>
                    <p className="font-medium">{item.action}</p>
                    <p className="mt-0.5 text-sm text-ink-3">{item.impact}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>
          <div className="grid gap-6 lg:grid-cols-3">
            <FindingList eyebrow="Content" title="Content gaps" items={result.contentGaps} />
            <FindingList eyebrow="AEO" title="Answer engine opportunities" items={result.aeoOpportunities} />
            <FindingList eyebrow="Technical" title="Technical issues" items={result.technicalIssues} />
          </div>
        </>
      )}
    </div>
  );
}
