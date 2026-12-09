import type { Metadata } from 'next';
import { DemoHeader } from '@/components/DemoHeader';
import { ROIPanel } from '@/components/ROIPanel';
import { CodeBlock } from '@/components/CodeBlock';
import { Card, CardHeader } from '@/components/Card';
import { DemoBody } from '@/components/BuildIt';

export const metadata: Metadata = { title: 'Support and docs knowledge base' };

const workflow = {
  manual: {
    title: 'Searching docs by hand',
    steps: [
      'Leave the editor and search the docs site',
      'Open several results to find the right page',
      'Copy examples back into the editor',
      'Lose track of where each snippet came from',
    ],
  },
  automated: {
    title: 'Docs over MCP',
    capabilities: [
      'Index your docs into a collection',
      'Your agent searches it from Cursor, Claude or any MCP client',
      'Scope by path, site or document type',
      'Answers include links to the pages used',
    ],
  },
  impact: {
    title: 'What you get',
    benefits: [
      'Fewer trips out of the editor',
      'Code suggestions you can trace to the docs',
      'Internal docs available to the same agent',
    ],
  },
};

const mcpConfig = `{
  "mcpServers": {
    "webcrawl": {
      "url": "https://webcrawl.app/mcp"
    }
  }
}`;

const createCollection = `curl -X POST https://webcrawl.app/v1/collections \\
  -H "Authorization: Bearer $WEBCRAWL_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"name": "Next.js docs"}'

curl -X POST https://webcrawl.app/v1/collections/COLLECTION_ID/sources \\
  -H "Authorization: Bearer $WEBCRAWL_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"type": "website", "url": "https://nextjs.org/docs/app"}'`;

const prompt = `I need to handle file uploads in a Next.js server action. Search my "Next.js docs" collection for:
- server actions that receive FormData
- limits on request body size
- error handling for uploads

Cite the docs pages you used.`;

const tools = [
  { name: 'collections_list', body: 'List your collections with document counts.', ask: 'List my collections' },
  {
    name: 'collection_search',
    body: 'Search a collection, optionally scoped by source, site, path or type.',
    ask: 'Search my Next.js docs for "server actions" under /app',
  },
  { name: 'collection_read', body: 'Read the full content of one indexed document.', ask: 'Read the server actions page in full' },
  {
    name: 'collection_add_source',
    body: 'Add a website, GitHub repo or sitemap to a collection.',
    ask: 'Add https://docs.stripe.com/api to my API docs collection',
  },
  { name: 'collection_status', body: 'Show build status and document counts.', ask: 'Is my docs collection done indexing?' },
];

export default function SupportKBPage() {
  return (
    <>
      <DemoHeader id="support-kb" />
      <DemoBody>
        <Card>
          <CardHeader
            eyebrow="Set up in three steps"
            title="Connect your docs to your agent"
            description="No UI needed here: once the MCP server is added, your agent calls the collection tools directly."
          />
          <ol className="grid gap-px bg-line lg:grid-cols-3">
            <li className="flex flex-col gap-3 bg-card p-6">
              <span className="fig-no">01</span>
              <h3 className="text-[15px]">Add the MCP server</h3>
              <p className="text-sm text-ink-3">
                Add this to your client’s MCP settings: Cursor settings, <code className="text-[12px]">claude_desktop_config.json</code> or{' '}
                <code className="text-[12px]">~/.claude.json</code>.
              </p>
              <CodeBlock code={mcpConfig} label="mcp.json" />
            </li>
            <li className="flex flex-col gap-3 bg-card p-6">
              <span className="fig-no">02</span>
              <h3 className="text-[15px]">Create a docs collection</h3>
              <p className="text-sm text-ink-3">Index the docs, wiki or help centre your team searches most.</p>
              <CodeBlock code={createCollection} label="Shell" />
            </li>
            <li className="flex flex-col gap-3 bg-card p-6">
              <span className="fig-no">03</span>
              <h3 className="text-[15px]">Ask your agent</h3>
              <p className="text-sm text-ink-3">Name the collection in your prompt and ask for citations.</p>
              <CodeBlock code={prompt} label="Prompt" wrap />
            </li>
          </ol>
        </Card>

        <Card>
          <CardHeader eyebrow="Reference" title="Collection tools on the MCP server" />
          <ul className="grid gap-px bg-line sm:grid-cols-2 lg:grid-cols-3">
            {tools.map((t) => (
              <li key={t.name} className="bg-card p-5">
                <code className="text-[13px] font-semibold text-olive">{t.name}</code>
                <p className="mt-1.5 text-sm text-ink-2">{t.body}</p>
                <p className="mt-3 border-l-2 border-lime pl-3 text-[13px] italic text-ink-3">“{t.ask}”</p>
              </li>
            ))}
          </ul>
        </Card>

        <ROIPanel
          workflow={workflow}
          calculator={{
            timeSavingsDescription:
              'Enter how long your engineers spend searching docs each week and how much you expect in-editor search to save.',
          }}
        />
      </DemoBody>
    </>
  );
}
