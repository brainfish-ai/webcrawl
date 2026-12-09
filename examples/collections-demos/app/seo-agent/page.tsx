'use client';

import { useState } from 'react';
import { Card } from '@/components/Card';
import { Button } from '@/components/Button';
import { ROIPanel } from '@/components/ROIPanel';
import { LineChart, Sparkles, ExternalLink, Loader2, ChevronRight } from 'lucide-react';

interface ToolCall {
  id: string;
  name: string;
  input: any;
  status: 'running' | 'complete' | 'error';
  output?: any;
}

interface Finding {
  type: 'gap' | 'aeo' | 'technical';
  title: string;
  description: string;
  priority: 'high' | 'medium' | 'low';
  sources: string[];
}

interface AnalysisResult {
  contentGaps: Finding[];
  aeoOpportunities: Finding[];
  technicalIssues: Finding[];
  actionItems: Array<{ priority: number; action: string; impact: string }>;
}

export default function SEOAgentPage() {
  const [siteUrl, setSiteUrl] = useState('');
  const [query, setQuery] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [toolCalls, setToolCalls] = useState<ToolCall[]>([]);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleAnalyze = async () => {
    if (!siteUrl || !query) return;

    setIsAnalyzing(true);
    setError(null);
    setToolCalls([]);
    setResult(null);

    try {
      const response = await fetch('/api/seo-agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ siteUrl, query }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Analysis failed');
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error('Stream not available');

      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = JSON.parse(line.slice(6));
            
            if (data.type === 'tool_start') {
              setToolCalls(prev => [...prev, {
                id: data.id,
                name: data.name,
                input: data.input,
                status: 'running',
              }]);
            } else if (data.type === 'tool_complete') {
              setToolCalls(prev => prev.map(tc =>
                tc.id === data.id ? { ...tc, status: 'complete', output: data.output } : tc
              ));
            } else if (data.type === 'result') {
              setResult(data.result);
            } else if (data.type === 'error') {
              setError(data.error);
            }
          }
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Analysis failed');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const workflow = {
    manual: {
      title: 'Manual SEO Audit',
      steps: [
        'Manually crawl site and document page structure',
        'Check meta tags, headings, and technical SEO for each page',
        'Search Google for target queries and analyze top results',
        'Manually compare content and identify gaps',
        'Review robots.txt and AI crawler directives',
        'Compile findings into a report with screenshots',
      ],
    },
    automated: {
      title: 'AI-Powered Analysis',
      capabilities: [
        'Crawls and analyzes site structure automatically',
        'Checks technical SEO across all pages at once',
        'Searches live results and scrapes competitor pages',
        'AI identifies content gaps and opportunities',
        'Generates cited recommendations with source links',
        'Creates prioritized action list in minutes',
      ],
    },
    impact: {
      title: 'Business Impact',
      benefits: [
        'Complete audits in 5-10 minutes vs 4-8 hours',
        'Source-cited findings with direct links',
        'Repeatable analysis for ongoing optimization',
        'AEO insights for AI answer engine visibility',
        'No manual competitor research needed',
        'Actionable priorities, not just observations',
      ],
    },
  };

  const calculator = {
    defaultHoursPerWeek: 6,
    defaultHourlyRate: 125,
    timeSavingsDescription: 'Manual SEO audits and competitive analysis typically take 4-8 hours per site. The AI agent completes the same work in 5-10 minutes.',
  };

  return (
    <div className="container mx-auto px-4 py-12 max-w-6xl">
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-3 bg-lime/10 rounded-lg">
            <LineChart className="w-8 h-8 text-lime" />
          </div>
          <div>
            <h1 className="text-4xl font-bold">SEO & AEO Analysis Agent</h1>
            <p className="text-gray-400">Powered by Claude with Webcrawl tools</p>
          </div>
        </div>
        <p className="text-lg text-gray-400">
          A Claude agent audits your site for search engines and AI answer engines. It finds content gaps, 
          technical issues, and AEO opportunities by comparing your site to live search results.
        </p>
      </div>

      <ROIPanel workflow={workflow} calculator={calculator} />

      <Card className="mb-8">
        <h2 className="text-2xl font-semibold mb-6">Run Analysis</h2>
        
        <div className="space-y-4 mb-6">
          <div>
            <label className="block text-sm font-medium mb-2">
              Your site URL
            </label>
            <input
              type="url"
              placeholder="https://example.com"
              value={siteUrl}
              onChange={(e) => setSiteUrl(e.target.value)}
              disabled={isAnalyzing}
              className="w-full px-4 py-2 bg-bg border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-lime disabled:opacity-50"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium mb-2">
              Target query or topic
            </label>
            <input
              type="text"
              placeholder="e.g., web scraping API, managed database hosting"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              disabled={isAnalyzing}
              className="w-full px-4 py-2 bg-bg border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-lime disabled:opacity-50"
            />
          </div>
        </div>

        <div className="flex items-center gap-4">
          <Button
            onClick={handleAnalyze}
            disabled={!siteUrl || !query || isAnalyzing}
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Analyzing...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 mr-2" />
                Start Analysis
              </>
            )}
          </Button>
          <p className="text-sm text-gray-400">
            Crawl capped at 10 pages · Analysis takes 2-3 minutes
          </p>
        </div>

        {error && (
          <div className="mt-4 p-4 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400">
            {error}
          </div>
        )}
      </Card>

      {toolCalls.length > 0 && (
        <Card className="mb-8">
          <h3 className="text-xl font-semibold mb-4">Agent Activity</h3>
          <div className="space-y-3">
            {toolCalls.map((call) => (
              <div
                key={call.id}
                className="flex items-start gap-3 p-3 bg-bg rounded-lg border border-border"
              >
                {call.status === 'running' ? (
                  <Loader2 className="w-4 h-4 text-lime animate-spin mt-0.5 flex-shrink-0" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-lime mt-0.5 flex-shrink-0" />
                )}
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-sm">{call.name}</div>
                  <div className="text-xs text-gray-400 mt-1 break-all">
                    {JSON.stringify(call.input, null, 2).slice(0, 100)}...
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {result && (
        <div className="space-y-6">
          <Card>
            <h2 className="text-2xl font-semibold mb-6">Content Gaps</h2>
            <div className="space-y-4">
              {result.contentGaps.map((gap, i) => (
                <div key={i} className="p-4 bg-bg rounded-lg border border-border">
                  <div className="flex items-start justify-between mb-2">
                    <h3 className="font-semibold">{gap.title}</h3>
                    <span className={`text-xs px-2 py-1 rounded ${
                      gap.priority === 'high' ? 'bg-red-500/20 text-red-400' :
                      gap.priority === 'medium' ? 'bg-yellow-500/20 text-yellow-400' :
                      'bg-blue-500/20 text-blue-400'
                    }`}>
                      {gap.priority}
                    </span>
                  </div>
                  <p className="text-gray-400 text-sm mb-3">{gap.description}</p>
                  <div className="flex flex-wrap gap-2">
                    {gap.sources.map((source, j) => (
                      <a
                        key={j}
                        href={source}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-lime hover:underline flex items-center gap-1"
                      >
                        Source {j + 1}
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <h2 className="text-2xl font-semibold mb-6">AEO Opportunities</h2>
            <div className="space-y-4">
              {result.aeoOpportunities.map((opp, i) => (
                <div key={i} className="p-4 bg-bg rounded-lg border border-border">
                  <h3 className="font-semibold mb-2">{opp.title}</h3>
                  <p className="text-gray-400 text-sm mb-3">{opp.description}</p>
                  <div className="flex flex-wrap gap-2">
                    {opp.sources.map((source, j) => (
                      <a
                        key={j}
                        href={source}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-lime hover:underline flex items-center gap-1"
                      >
                        Source {j + 1}
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <h2 className="text-2xl font-semibold mb-6">Technical Issues</h2>
            <div className="space-y-4">
              {result.technicalIssues.map((issue, i) => (
                <div key={i} className="p-4 bg-bg rounded-lg border border-border">
                  <div className="flex items-start justify-between mb-2">
                    <h3 className="font-semibold">{issue.title}</h3>
                    <span className={`text-xs px-2 py-1 rounded ${
                      issue.priority === 'high' ? 'bg-red-500/20 text-red-400' :
                      issue.priority === 'medium' ? 'bg-yellow-500/20 text-yellow-400' :
                      'bg-blue-500/20 text-blue-400'
                    }`}>
                      {issue.priority}
                    </span>
                  </div>
                  <p className="text-gray-400 text-sm mb-3">{issue.description}</p>
                  <div className="flex flex-wrap gap-2">
                    {issue.sources.map((source, j) => (
                      <a
                        key={j}
                        href={source}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-lime hover:underline flex items-center gap-1"
                      >
                        Source {j + 1}
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <h2 className="text-2xl font-semibold mb-6">Prioritized Actions</h2>
            <div className="space-y-3">
              {result.actionItems.map((item, i) => (
                <div key={i} className="flex items-start gap-3 p-3 bg-bg rounded-lg">
                  <div className="w-6 h-6 rounded-full bg-lime text-bg flex items-center justify-center font-semibold text-sm flex-shrink-0">
                    {item.priority}
                  </div>
                  <div className="flex-1">
                    <div className="font-medium text-sm">{item.action}</div>
                    <div className="text-xs text-gray-400 mt-1">{item.impact}</div>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      <Card className="mt-8">
        <h2 className="text-2xl font-semibold mb-4">Use in Claude Desktop</h2>
        <p className="text-gray-400 mb-4">
          Run the same workflow directly in Claude Desktop or Claude Code using our MCP server. 
          The agent will have access to all Webcrawl tools.
        </p>
        
        <div className="space-y-4">
          <div>
            <div className="text-sm font-medium mb-2">1. Add Webcrawl MCP server</div>
            <pre className="p-4 bg-bg rounded-lg border border-border text-xs overflow-x-auto">
{`{
  "mcpServers": {
    "webcrawl": {
      "url": "https://webcrawl.app/mcp"
    }
  }
}`}
            </pre>
          </div>

          <div>
            <div className="text-sm font-medium mb-2">2. Use this prompt</div>
            <pre className="p-4 bg-bg rounded-lg border border-border text-sm overflow-x-auto whitespace-pre-wrap">
{`Analyze [YOUR_SITE_URL] for the query "[YOUR_QUERY]". Use web_map to discover pages (limit 10), web_crawl to read them, and web_search to find competitors. Check:
- Content gaps vs competitors
- Question-style queries for AEO
- Technical SEO (meta tags, headings, structured data)
- robots.txt and llms.txt

Create a cited report with prioritized actions.`}
            </pre>
          </div>
        </div>
      </Card>

      <div className="mt-8 p-4 bg-surface/50 border border-border rounded-lg text-sm text-gray-400">
        <p className="font-medium text-white mb-2">Disclaimer</p>
        <p>
          This tool analyzes content and technical SEO. It does not predict rankings or guarantee 
          citations by AI answer engines. Results are based on the current state of your site and 
          live search results at the time of analysis.
        </p>
      </div>
    </div>
  );
}
