import type { Metadata } from 'next';
import { DemoHeader } from '@/components/DemoHeader';
import { ROIPanel } from '@/components/ROIPanel';
import { CodeBlock } from '@/components/CodeBlock';
import { Card, CardHeader } from '@/components/Card';
import { DemoBody } from '@/components/BuildIt';
import { SeoAgent } from './SeoAgent';

export const metadata: Metadata = { title: 'SEO and AEO analysis agent' };

const workflow = {
  manual: {
    title: 'Manual SEO audit',
    steps: [
      'Crawl the site and list its pages',
      'Check titles, headings and structured data page by page',
      'Search the target query and read the top results',
      'Review robots.txt and AI crawler rules',
      'Write up findings with links',
    ],
  },
  automated: {
    title: 'An agent with Webcrawl tools',
    capabilities: [
      'Maps and crawls up to 10 pages of your site',
      'Searches the live web for your query',
      'Compares your pages with what ranks',
      'Returns findings with source links',
    ],
  },
  impact: {
    title: 'What you get',
    benefits: [
      'A prioritised list of fixes to review',
      'Every finding linked to the page behind it',
      'The same audit, re-runnable after changes',
    ],
  },
};

const mcpConfig = `{
  "mcpServers": {
    "webcrawl": { "url": "https://webcrawl.app/mcp" }
  }
}`;

const prompt = `Analyse https://example.com for the query "web scraping API".
Use web_map to find pages (limit 10), web_crawl to read them and web_search to see what ranks.
Report content gaps, question-style queries worth answering, technical SEO issues
(titles, headings, structured data) and robots.txt / llms.txt, with a source link for each finding.
Finish with a prioritised action list.`;

export default function SEOAgentPage() {
  return (
    <>
      <DemoHeader id="seo-agent" />
      <DemoBody>
        <SeoAgent />
        <ROIPanel
          workflow={workflow}
          calculator={{
            timeSavingsDescription:
              'Enter how long audits take your team each week and how much you expect an agent-drafted, cited report to save.',
          }}
        />
        <Card>
          <CardHeader
            eyebrow="Run it in your own agent"
            title="Same workflow in Claude Desktop or Claude Code"
            description="Add the Webcrawl MCP server and use this prompt. The agent gets the same map, crawl, scrape and search tools."
          />
          <div className="grid gap-4 p-6 lg:grid-cols-2">
            <CodeBlock code={mcpConfig} label="mcp.json" />
            <CodeBlock code={prompt} label="Prompt" wrap />
          </div>
        </Card>
        <p className="px-1 text-xs text-ink-3">
          This analyses content and technical SEO at the time of the run. It does not predict rankings or guarantee
          citation by AI answer engines.
        </p>
      </DemoBody>
    </>
  );
}
