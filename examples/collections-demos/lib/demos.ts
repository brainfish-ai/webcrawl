import type { DemoId } from '@/components/iso/scenes';

export interface DemoMeta {
  id: DemoId;
  fig: string;
  title: string;
  short: string;
  tagline: string;
  description: string;
  apis: string[];
}

export const demos: DemoMeta[] = [
  {
    id: 'competitor-research',
    fig: 'Fig 0.1',
    title: 'Competitor research',
    short: 'Competitors',
    tagline: 'Ask cited questions about a competitor’s pricing page.',
    description:
      'Index competitor pricing and product pages into a collection, then ask questions and get ranked passages with the source URL for each one.',
    apis: ['Collections'],
  },
  {
    id: 'compliance-risk',
    fig: 'Fig 0.2',
    title: 'Compliance and regulatory risk',
    short: 'Compliance',
    tagline: 'Match a policy draft against regulator guidance.',
    description:
      'Paste a policy clause or data practice and find the regulator guidance passages that apply to it, each linked back to the page it came from.',
    apis: ['Collections'],
  },
  {
    id: 'vendor-diligence',
    fig: 'Fig 0.3',
    title: 'Vendor and security due diligence',
    short: 'Vendors',
    tagline: 'Answer a security questionnaire from a vendor’s trust centre.',
    description:
      'Work through a sample security questionnaire and pull the evidence for each answer out of the vendor’s public trust and security pages.',
    apis: ['Collections'],
  },
  {
    id: 'support-kb',
    fig: 'Fig 0.4',
    title: 'Support and docs knowledge base',
    short: 'Docs + MCP',
    tagline: 'Give your coding agent your docs over MCP.',
    description:
      'Turn your docs into a collection and connect it to Cursor, Claude or any MCP client, so answers come back with links to the docs they used.',
    apis: ['Collections', 'MCP'],
  },
  {
    id: 'seo-agent',
    fig: 'Fig 0.5',
    title: 'SEO and AEO analysis agent',
    short: 'SEO agent',
    tagline: 'A Claude agent audits a site with Webcrawl tools.',
    description:
      'A Claude agent maps and crawls your site, checks live search results for your query, and returns content gaps and technical fixes with sources.',
    apis: ['Map', 'Crawl', 'Search', 'Claude'],
  },
];

export function getDemo(id: DemoId): DemoMeta {
  const demo = demos.find((d) => d.id === id);
  if (!demo) throw new Error(`Unknown demo: ${id}`);
  return demo;
}
