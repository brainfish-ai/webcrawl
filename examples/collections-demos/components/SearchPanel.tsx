'use client';

import { useId, useState, type FormEvent } from 'react';
import { Search } from 'lucide-react';
import { Button } from './Button';
import { Card, CardHeader } from './Card';
import { ResultList } from './Results';
import { EmptyState, ErrorState, LoadingState, SetupState } from './States';
import { useCollectionSearch } from '@/lib/use-collection-search';

interface SearchPanelProps {
  endpoint: string;
  eyebrow: string;
  title: string;
  description: string;
  label: string;
  placeholder: string;
  examples: string[];
  submitLabel: string;
  multiline?: boolean;
  emptyHint: string;
}

export function SearchPanel({
  endpoint,
  eyebrow,
  title,
  description,
  label,
  placeholder,
  examples,
  submitLabel,
  multiline = false,
  emptyHint,
}: SearchPanelProps) {
  const [value, setValue] = useState('');
  const search = useCollectionSearch(endpoint, 5);
  const inputId = useId();
  const busy = search.status === 'loading';

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    if (value.trim()) search.run(value);
  };

  const pick = (example: string) => {
    setValue(example);
    search.run(example);
  };

  return (
    <Card>
      <CardHeader eyebrow={eyebrow} title={title} description={description} />

      <div className="grid gap-6 p-6">
        <form onSubmit={submit} className="grid gap-3">
          <label htmlFor={inputId} className="label">
            {label}
          </label>
          <div className={`flex flex-col gap-3 ${multiline ? '' : 'sm:flex-row'}`}>
            {multiline ? (
              <textarea
                id={inputId}
                rows={3}
                maxLength={500}
                placeholder={placeholder}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit();
                }}
                className="field resize-y"
              />
            ) : (
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" />
                <input
                  id={inputId}
                  type="text"
                  maxLength={500}
                  placeholder={placeholder}
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  className="field pl-10"
                />
              </div>
            )}
            <Button type="submit" loading={busy} disabled={!value.trim()} className={multiline ? 'self-start' : 'h-11'}>
              {busy ? 'Searching' : submitLabel}
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-xs text-ink-3">Try</span>
            {examples.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => pick(ex)}
                disabled={busy}
                className="rounded-full border border-line bg-card px-3 py-1 text-left text-[13px] text-ink-2 transition-colors hover:border-ink hover:text-ink disabled:opacity-50"
              >
                {ex}
              </button>
            ))}
          </div>
        </form>

        <div aria-live="polite">
          {search.status === 'idle' && <EmptyState title="No search yet">{emptyHint}</EmptyState>}
          {search.status === 'loading' && (
            <LoadingState title="Searching the collection">Ranking passages for “{search.query}”.</LoadingState>
          )}
          {search.status === 'setup' && (
            <SetupState title="Connect a collection to run this demo">
              <p>{search.error}</p>
            </SetupState>
          )}
          {search.status === 'error' && (
            <ErrorState
              title="The search didn’t go through"
              action={
                <Button variant="secondary" size="sm" onClick={() => search.run(search.query)}>
                  Try again
                </Button>
              }
            >
              {search.error}
            </ErrorState>
          )}
          {search.status === 'done' && search.results.length === 0 && (
            <EmptyState title="No matching passages">
              Nothing in this collection matched “{search.query}”. Try different wording.
            </EmptyState>
          )}
          {search.status === 'done' && search.results.length > 0 && (
            <div>
              <p className="mb-3 text-sm text-ink-3">
                {search.results.length} passages for <span className="text-ink">“{search.query}”</span>
              </p>
              <ResultList results={search.results} />
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
