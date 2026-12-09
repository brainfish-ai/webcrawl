'use client';

import { Card } from '@/components/Card';
import { ROIPanel } from '@/components/ROIPanel';
import { MessageSquare, Copy, CheckCircle } from 'lucide-react';
import { useState } from 'react';

export default function SupportKBPage() {
  const [copiedSection, setCopiedSection] = useState<string | null>(null);

  const workflow = {
    manual: {
      title: 'Manual Docs Search',
      steps: [
        'Open docs site in browser and use search',
        'Click through multiple results to find answer',
        'Copy-paste code examples and descriptions',
        'Open multiple tabs to compare approaches',
        'No citation trail for where code came from',
        'Repeat process multiple times per day',
      ],
    },
    automated: {
      title: 'MCP Integration',
      capabilities: [
        'Collections index your docs automatically',
        'Agent searches from Cursor, Claude, or any MCP client',
        'Instant answers with source URLs',
        'Scoped search by path, section, or doc type',
        'No context switching to browser',
        'Full citation trail in agent responses',
      ],
    },
    impact: {
      title: 'Business Impact',
      benefits: [
        'Engineers save 15-30 minutes daily',
        'No tab switching during development',
        'Source-cited code examples',
        'Instant access to internal docs',
        'Repeatable queries as docs evolve',
        'Reduced onboarding time for new engineers',
      ],
    },
  };

  const calculator = {
    defaultHoursPerWeek: 2.5,
    defaultHourlyRate: 120,
    timeSavingsDescription: 'Engineers typically spend 30-60 minutes per day searching docs and copying examples. MCP integration saves 15-30 minutes daily.',
  };

  const handleCopy = (section: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSection(section);
    setTimeout(() => setCopiedSection(null), 2000);
  };

  const mcpConfig = `{
  "mcpServers": {
    "webcrawl": {
      "url": "https://webcrawl.app/mcp"
    }
  }
}`;

  const examplePrompt = `Search my Next.js docs collection for server actions with file uploads.`;

  const cursorPrompt = `I need to implement file uploads in a Next.js server action. Search the Next.js docs collection (collection ID: my-nextjs-docs) for examples of:
- Server actions with file handling
- FormData in server components
- Error handling for uploads

Show me the relevant docs with source URLs.`;

  return (
    <div className="container mx-auto px-4 py-12 max-w-6xl">
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-3 bg-lime/10 rounded-lg">
            <MessageSquare className="w-8 h-8 text-lime" />
          </div>
          <div>
            <h1 className="text-4xl font-bold">Support & Docs Knowledge Base</h1>
            <p className="text-gray-400">Give agents instant access via MCP</p>
          </div>
        </div>
        <p className="text-lg text-gray-400">
          Build collections from your docs and connect them to Cursor, Claude, or any MCP client. 
          Search with citations without leaving your editor.
        </p>
      </div>

      <ROIPanel workflow={workflow} calculator={calculator} />

      <Card className="mb-8">
        <h2 className="text-2xl font-semibold mb-6">MCP Setup</h2>
        <p className="text-gray-400 mb-4">
          Connect Webcrawl Collections to Cursor, Claude Desktop, or any MCP client in one step.
        </p>

        <div className="space-y-6">
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-semibold">1. Add MCP Server</h3>
              <button
                onClick={() => handleCopy('config', mcpConfig)}
                className="text-xs text-gray-400 hover:text-lime flex items-center gap-1"
              >
                {copiedSection === 'config' ? (
                  <>
                    <CheckCircle className="w-3 h-3" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    Copy
                  </>
                )}
              </button>
            </div>
            <p className="text-sm text-gray-400 mb-3">
              Add this to your MCP settings file:
            </p>
            <pre className="p-4 bg-bg rounded-lg border border-border text-xs overflow-x-auto">
              {mcpConfig}
            </pre>
            <p className="text-xs text-gray-500 mt-2">
              <strong>Cursor:</strong> Settings → Features → Model Context Protocol<br />
              <strong>Claude Desktop:</strong> <code>claude_desktop_config.json</code><br />
              <strong>Claude Code:</strong> <code>~/.claude.json</code>
            </p>
          </div>

          <div>
            <h3 className="font-semibold mb-2">2. Create Your Collection</h3>
            <p className="text-sm text-gray-400 mb-3">
              Index your docs, internal wikis, or support articles:
            </p>
            <pre className="p-4 bg-bg rounded-lg border border-border text-xs overflow-x-auto">
{`curl -X POST https://api.webcrawl.app/v1/collections \\
  -H "Authorization: Bearer YOUR_KEY" \\
  -d '{"name": "My Docs"}'

# Add your docs site
curl -X POST https://api.webcrawl.app/v1/collections/COLLECTION_ID/sources \\
  -H "Authorization: Bearer YOUR_KEY" \\
  -d '{
    "type": "website",
    "url": "https://docs.yoursite.com",
    "include": ["/guides", "/api"]
  }'`}
            </pre>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-semibold">3. Use in Your Agent</h3>
              <button
                onClick={() => handleCopy('prompt', cursorPrompt)}
                className="text-xs text-gray-400 hover:text-lime flex items-center gap-1"
              >
                {copiedSection === 'prompt' ? (
                  <>
                    <CheckCircle className="w-3 h-3" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    Copy
                  </>
                )}
              </button>
            </div>
            <p className="text-sm text-gray-400 mb-3">
              Example prompt for Cursor or Claude:
            </p>
            <div className="p-4 bg-bg rounded-lg border border-border text-sm whitespace-pre-wrap">
              {cursorPrompt}
            </div>
          </div>
        </div>
      </Card>

      <Card className="mb-8">
        <h2 className="text-2xl font-semibold mb-4">Available MCP Tools</h2>
        <div className="space-y-4">
          <div className="p-4 bg-bg rounded-lg border border-border">
            <h3 className="font-semibold text-sm mb-2">collections_list</h3>
            <p className="text-xs text-gray-400 mb-2">
              List all your collections with document counts and metadata.
            </p>
            <code className="text-xs text-lime">
              List my collections
            </code>
          </div>

          <div className="p-4 bg-bg rounded-lg border border-border">
            <h3 className="font-semibold text-sm mb-2">collection_search</h3>
            <p className="text-xs text-gray-400 mb-2">
              Search within a collection with optional scope filters (source, site, path, type).
            </p>
            <code className="text-xs text-lime">
              Search my-docs-collection for "authentication middleware" in /api paths
            </code>
          </div>

          <div className="p-4 bg-bg rounded-lg border border-border">
            <h3 className="font-semibold text-sm mb-2">collection_read</h3>
            <p className="text-xs text-gray-400 mb-2">
              Read the full content of a specific document with its metadata.
            </p>
            <code className="text-xs text-lime">
              Read document at https://docs.example.com/api/auth
            </code>
          </div>

          <div className="p-4 bg-bg rounded-lg border border-border">
            <h3 className="font-semibold text-sm mb-2">collection_add_source</h3>
            <p className="text-xs text-gray-400 mb-2">
              Add a website, GitHub repo, or sitemap to a collection.
            </p>
            <code className="text-xs text-lime">
              Add https://docs.stripe.com/api to my-collection
            </code>
          </div>

          <div className="p-4 bg-bg rounded-lg border border-border">
            <h3 className="font-semibold text-sm mb-2">collection_status</h3>
            <p className="text-xs text-gray-400 mb-2">
              Get build status, document counts, and storage info for a collection.
            </p>
            <code className="text-xs text-lime">
              Show status of my-docs-collection
            </code>
          </div>
        </div>
      </Card>

      <Card className="mb-8">
        <h2 className="text-2xl font-semibold mb-4">Use Cases</h2>
        <div className="space-y-4">
          <div>
            <h3 className="font-semibold text-sm mb-2">Internal Documentation</h3>
            <p className="text-xs text-gray-400">
              Index Notion wikis, Confluence pages, or internal docs. Engineers get instant 
              answers without leaving their editor.
            </p>
          </div>
          <div>
            <h3 className="font-semibold text-sm mb-2">Support Knowledge Base</h3>
            <p className="text-xs text-gray-400">
              Support agents use Claude or Cursor to search help articles, troubleshooting 
              guides, and known issues with citations.
            </p>
          </div>
          <div>
            <h3 className="font-semibold text-sm mb-2">Code Examples Library</h3>
            <p className="text-xs text-gray-400">
              Index GitHub repos with examples. Agents find and suggest relevant code patterns 
              with source links.
            </p>
          </div>
          <div>
            <h3 className="font-semibold text-sm mb-2">API Documentation</h3>
            <p className="text-xs text-gray-400">
              Developers ask questions about API endpoints and get cited examples from your 
              OpenAPI specs and guides.
            </p>
          </div>
        </div>
      </Card>

      <Card>
        <h2 className="text-2xl font-semibold mb-4">Implementation</h2>
        <pre className="p-4 bg-bg rounded-lg border border-border text-xs overflow-x-auto">
{`// Create collection from your docs
const { collection } = await fetch('https://api.webcrawl.app/v1/collections', {
  method: 'POST',
  body: JSON.stringify({ name: 'Next.js Docs' })
}).then(r => r.json());

// Add docs site as source
await fetch(\`https://api.webcrawl.app/v1/collections/\${collection.id}/sources\`, {
  method: 'POST',
  body: JSON.stringify({
    type: 'website',
    url: 'https://nextjs.org/docs',
    include: ['/app', '/pages']
  })
});

// Search from your agent via MCP
// Agent calls collection_search tool with:
// - collection_id: collection.id
// - query: "server actions file upload"
// - scope: { path: "/app" }

// Results include source URLs for citations`}
        </pre>
      </Card>
    </div>
  );
}
