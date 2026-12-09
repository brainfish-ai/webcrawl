import type { Metadata } from 'next';
import { DemoHeader } from '@/components/DemoHeader';
import { ROIPanel } from '@/components/ROIPanel';
import { SearchPanel } from '@/components/SearchPanel';
import { BuildIt, DemoBody } from '@/components/BuildIt';

export const metadata: Metadata = { title: 'Competitor research' };

const workflow = {
  manual: {
    title: 'Manual competitive analysis',
    steps: [
      'Visit each competitor site and find the pricing page',
      'Copy plan names, limits and prices into a spreadsheet',
      'Read docs and changelogs to understand features',
      'Re-check the pages by hand when you suspect a change',
    ],
  },
  automated: {
    title: 'A competitor collection',
    capabilities: [
      'Index competitor pricing and product pages once',
      'Ask questions in plain language',
      'Get ranked passages with the source URL for each',
      'Optionally add a monitor to watch a page for changes',
    ],
  },
  impact: {
    title: 'What you get',
    benefits: [
      'Answers your team can verify by clicking through',
      'The same question can be re-run after a re-index',
      'One place to search across every competitor you add',
    ],
  },
};

const code = `const API = 'https://webcrawl.app';
const headers = {
  Authorization: \`Bearer \${process.env.WEBCRAWL_API_KEY}\`,
  'Content-Type': 'application/json',
};

// 1. Create a collection
const { collection } = await fetch(\`\${API}/v1/collections\`, {
  method: 'POST',
  headers,
  body: JSON.stringify({ name: 'Competitors' }),
}).then((r) => r.json());

// 2. Add a competitor's pricing page as a source
await fetch(\`\${API}/v1/collections/\${collection.id}/sources\`, {
  method: 'POST',
  headers,
  body: JSON.stringify({ type: 'website', url: 'https://vercel.com/pricing' }),
});

// 3. Search it (the field is "q")
const { results } = await fetch(\`\${API}/v1/collections/\${collection.id}/search\`, {
  method: 'POST',
  headers,
  body: JSON.stringify({ q: 'How are seats priced?', k: 5 }),
}).then((r) => r.json());

// Each result has title, section, snippet, url and score.`;

export default function CompetitorResearchPage() {
  return (
    <>
      <DemoHeader id="competitor-research" />
      <DemoBody>
        <SearchPanel
          endpoint="/api/competitor-search"
          eyebrow="Live demo"
          title="Ask the competitor collection"
          description="The seed script indexes one competitor pricing page (vercel.com/pricing). Ask about plans, limits or pricing."
          label="Your question"
          placeholder="How are seats priced?"
          examples={['What plans are available?', 'How are seats priced?', 'What is included in the free plan?']}
          submitLabel="Search"
          emptyHint="Pick a suggested question or ask your own. Results show the matching passage and the page it came from."
        />
        <ROIPanel
          workflow={workflow}
          calculator={{
            timeSavingsDescription:
              'Enter how long your team spends on competitive research each week and how much of that you expect a searchable, cited collection to save.',
          }}
        />
        <BuildIt
          description="Create a collection, add a source and search it. Everything runs server-side with your API key."
          code={code}
          apis={['Collections (create, add source, search)', 'Monitors (optional, for change alerts)']}
        />
      </DemoBody>
    </>
  );
}
