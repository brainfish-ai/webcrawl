'use client';

import { Button } from '@/components/Button';
import { Card, CardHeader } from '@/components/Card';
import { ResultList } from '@/components/Results';
import { EmptyState, ErrorState, LoadingState, SetupState } from '@/components/States';
import { useCollectionSearch } from '@/lib/use-collection-search';

const questions = [
  'What security certifications does the vendor hold?',
  'How is data encrypted in transit and at rest?',
  'What is the vendor’s incident response process?',
  'Where is customer data stored?',
  'What third-party audits has the vendor completed?',
];

function QuestionRow({ question, index }: { question: string; index: number }) {
  const search = useCollectionSearch('/api/vendor-search', 3);
  const busy = search.status === 'loading';
  const answered = search.status === 'done';

  return (
    <li className="border-t border-line first:border-t-0">
      <div className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center">
        <span className="font-mono text-[11px] text-ink-3">Q{String(index + 1).padStart(2, '0')}</span>
        <p className="flex-1 text-[15px] font-medium">{question}</p>
        <Button
          variant={answered ? 'secondary' : 'primary'}
          size="sm"
          loading={busy}
          onClick={() => search.run(question)}
          className="self-start sm:self-auto"
        >
          {busy ? 'Searching' : answered ? 'Search again' : 'Find evidence'}
        </Button>
      </div>

      {search.status !== 'idle' && (
        <div className="px-6 pb-5" aria-live="polite">
          {busy && <LoadingState title="Looking through the trust centre" />}
          {search.status === 'setup' && (
            <SetupState title="Connect a collection to run this demo">
              <p>{search.error}</p>
            </SetupState>
          )}
          {search.status === 'error' && (
            <ErrorState
              title="The search didn’t go through"
              action={
                <Button variant="secondary" size="sm" onClick={() => search.run(question)}>
                  Try again
                </Button>
              }
            >
              {search.error}
            </ErrorState>
          )}
          {answered && search.results.length === 0 && (
            <EmptyState title="No evidence found">
              The trust centre doesn’t appear to cover this. Flag it as a follow-up question for the vendor.
            </EmptyState>
          )}
          {answered && search.results.length > 0 && <ResultList results={search.results} />}
        </div>
      )}
    </li>
  );
}

export function Questionnaire() {
  return (
    <Card>
      <CardHeader
        eyebrow="Live demo"
        title="Sample security questionnaire"
        description="The seed script indexes one vendor trust centre (atlassian.com/trust). Find the evidence for each question, with the page it came from."
      />
      <ol>
        {questions.map((q, i) => (
          <QuestionRow key={q} question={q} index={i} />
        ))}
      </ol>
    </Card>
  );
}
