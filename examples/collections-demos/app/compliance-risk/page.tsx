import type { Metadata } from 'next';
import { Info } from 'lucide-react';
import { DemoHeader } from '@/components/DemoHeader';
import { ROIPanel } from '@/components/ROIPanel';
import { SearchPanel } from '@/components/SearchPanel';
import { BuildIt, DemoBody } from '@/components/BuildIt';

export const metadata: Metadata = { title: 'Compliance and regulatory risk' };

const workflow = {
  manual: {
    title: 'Manual policy review',
    steps: [
      'Find the regulator guidance that applies',
      'Read through it to locate the relevant sections',
      'Cross-reference the policy draft against each one',
      'Record which clauses apply, with links, for review',
    ],
  },
  automated: {
    title: 'A guidance collection',
    capabilities: [
      'Index regulator guidance pages into a collection',
      'Paste a clause or data practice to search with',
      'Get the matching guidance passages with source URLs',
      'Re-index when the guidance is updated',
    ],
  },
  impact: {
    title: 'What you get',
    benefits: [
      'A starting list of relevant guidance for each clause',
      'Links a reviewer can follow to the original text',
      'A repeatable check as policies change',
    ],
  },
};

const code = `const API = 'https://webcrawl.app';
const headers = {
  Authorization: \`Bearer \${process.env.WEBCRAWL_API_KEY}\`,
  'Content-Type': 'application/json',
};

const { collection } = await fetch(\`\${API}/v1/collections\`, {
  method: 'POST',
  headers,
  body: JSON.stringify({ name: 'UK GDPR guidance' }),
}).then((r) => r.json());

await fetch(\`\${API}/v1/collections/\${collection.id}/sources\`, {
  method: 'POST',
  headers,
  body: JSON.stringify({
    type: 'website',
    url: 'https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/lawful-basis/',
  }),
});

// Search with the policy text itself
const { results } = await fetch(\`\${API}/v1/collections/\${collection.id}/search\`, {
  method: 'POST',
  headers,
  body: JSON.stringify({ q: policyText, k: 5 }),
}).then((r) => r.json());`;

export default function ComplianceRiskPage() {
  return (
    <>
      <DemoHeader id="compliance-risk" />
      <DemoBody>
        <div className="flex items-start gap-3 rounded-xl border border-line bg-sunk px-4 py-3 text-sm text-ink-2">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-ink-3" />
          <p>
            This finds and cites relevant guidance. It is not legal advice and does not certify compliance. Check
            findings with qualified counsel.
          </p>
        </div>
        <SearchPanel
          endpoint="/api/compliance-search"
          eyebrow="Live demo"
          title="Check a clause against the guidance"
          description="The seed script indexes the UK ICO’s guidance on lawful basis for processing. Paste a clause or describe a data practice."
          label="Policy clause or data practice"
          placeholder="We collect email addresses and usage data to provide our service."
          examples={[
            'We collect email addresses to provide our service',
            'We use customer data for marketing with consent',
            'We process data to meet a legal obligation',
          ]}
          submitLabel="Check against guidance"
          multiline
          emptyHint="Paste a clause or pick an example. Matching guidance passages appear here with links to the ICO pages."
        />
        <ROIPanel
          workflow={workflow}
          calculator={{
            timeSavingsDescription:
              'Enter how long reviews take your team each week and how much you expect cited guidance search to save.',
          }}
        />
        <BuildIt
          description="Index the guidance once, then search it with the policy text."
          code={code}
          apis={['Collections (create, add source, search)']}
        />
      </DemoBody>
    </>
  );
}
