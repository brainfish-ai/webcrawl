import type { Metadata } from 'next';
import { DemoHeader } from '@/components/DemoHeader';
import { ROIPanel } from '@/components/ROIPanel';
import { BuildIt, DemoBody } from '@/components/BuildIt';
import { Questionnaire } from './Questionnaire';

export const metadata: Metadata = { title: 'Vendor and security due diligence' };

const workflow = {
  manual: {
    title: 'Manual security review',
    steps: [
      'Send the questionnaire to the vendor and wait',
      'Read their trust centre and security pages',
      'Cross-check each answer against their public docs',
      'Collect links and screenshots as evidence',
    ],
  },
  automated: {
    title: 'A vendor collection',
    capabilities: [
      'Index the vendor’s trust and security pages',
      'Search each question against them',
      'Get passages with source URLs as evidence',
      'See where the public docs are silent',
    ],
  },
  impact: {
    title: 'What you get',
    benefits: [
      'Draft answers backed by the vendor’s own pages',
      'A clear list of gaps to raise with the vendor',
      'The same process for every vendor you review',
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
  body: JSON.stringify({ name: 'Vendor: Atlassian' }),
}).then((r) => r.json());

await fetch(\`\${API}/v1/collections/\${collection.id}/sources\`, {
  method: 'POST',
  headers,
  body: JSON.stringify({ type: 'website', url: 'https://www.atlassian.com/trust' }),
});

const evidence = {};
for (const question of questionnaire) {
  const { results } = await fetch(\`\${API}/v1/collections/\${collection.id}/search\`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ q: question, k: 3 }),
  }).then((r) => r.json());
  evidence[question] = results; // each with url, title and snippet
}`;

export default function VendorDiligencePage() {
  return (
    <>
      <DemoHeader id="vendor-diligence" />
      <DemoBody>
        <Questionnaire />
        <ROIPanel
          workflow={workflow}
          calculator={{
            timeSavingsDescription:
              'Enter how long vendor reviews take your team each week and how much you expect cited evidence search to save.',
          }}
        />
        <BuildIt
          description="Index a vendor’s trust centre and search it once per question."
          code={code}
          apis={['Collections (create, add source, search)']}
        />
      </DemoBody>
    </>
  );
}
