'use client';

import { useState } from 'react';
import { Card } from '@/components/Card';
import { Button } from '@/components/Button';
import { ROIPanel } from '@/components/ROIPanel';
import { TrendingUp, ExternalLink, FileText } from 'lucide-react';

export default function SalesResearchPage() {
  const [prospectUrl, setProspectUrl] = useState('');
  const [brief, setBrief] = useState<any>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  const workflow = {
    manual: {
      title: 'Manual Account Research',
      steps: [
        'Visit prospect website and navigate product pages',
        'Google search for recent news and press releases',
        'Check LinkedIn for company size and key contacts',
        'Read their blog and documentation for tech stack clues',
        'Screenshot or note key information',
        'Compile findings into a brief or CRM notes',
      ],
    },
    automated: {
      title: 'Automated Intelligence',
      capabilities: [
        'Web search finds recent news and company info',
        'Crawl prospect site for products and tech details',
        'Collections index their docs and blog posts',
        'AI summarizes key intelligence with citations',
        'Generate account brief in 10-15 minutes',
        'All findings link back to source URLs',
      ],
    },
    impact: {
      title: 'Business Impact',
      benefits: [
        'Pre-call research in 10-15 minutes vs 1-2 hours',
        'Source-cited intelligence for discovery calls',
        'Repeatable process for every prospect',
        'No manual note-taking or screenshots',
        'Intelligence ready before first contact',
        'Focus time on strategy, not research',
      ],
    },
  };

  const calculator = {
    defaultHoursPerWeek: 10,
    defaultHourlyRate: 85,
    timeSavingsDescription: 'Sales teams typically spend 1-2 hours per prospect on pre-call research. Automated intelligence gathering reduces this to 10-15 minutes.',
  };

  const handleGenerate = async () => {
    if (!prospectUrl) return;
    setIsGenerating(true);

    try {
      // In a real implementation, this would:
      // 1. Web search for company news
      // 2. Crawl their site
      // 3. Build a collection
      // 4. Generate a brief with citations
      
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      setBrief({
        company: 'Acme Corp',
        industry: 'SaaS',
        keyFindings: [
          {
            title: 'Recent product launch',
            detail: 'Launched new analytics platform last quarter',
            source: 'https://example.com/blog/new-analytics',
          },
          {
            title: 'Growing engineering team',
            detail: '15 engineering positions open, focus on backend and data',
            source: 'https://example.com/careers',
          },
          {
            title: 'Current tech stack',
            detail: 'React, Node.js, PostgreSQL mentioned in job postings',
            source: 'https://example.com/careers/senior-engineer',
          },
        ],
        painPoints: [
          'Scaling infrastructure for growing user base',
          'Need for better observability and monitoring',
        ],
        opportunities: [
          'New analytics product needs reliable web scraping',
          'Engineering expansion = budget for new tools',
        ],
      });
    } catch (error) {
      console.error('Generation failed:', error);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="container mx-auto px-4 py-12 max-w-6xl">
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-3 bg-lime/10 rounded-lg">
            <TrendingUp className="w-8 h-8 text-lime" />
          </div>
          <div>
            <h1 className="text-4xl font-bold">Sales & Account Research</h1>
            <p className="text-gray-400">Generate cited intelligence briefs</p>
          </div>
        </div>
        <p className="text-lg text-gray-400">
          Build account briefs from prospect websites, news, and public docs. Get cited intelligence 
          for discovery calls in minutes instead of hours.
        </p>
      </div>

      <ROIPanel workflow={workflow} calculator={calculator} />

      <Card className="mb-8">
        <h2 className="text-2xl font-semibold mb-6">Generate Account Brief</h2>
        
        <div className="space-y-4 mb-6">
          <div>
            <label className="block text-sm font-medium mb-2">
              Prospect company website
            </label>
            <input
              type="url"
              placeholder="https://prospect-company.com"
              value={prospectUrl}
              onChange={(e) => setProspectUrl(e.target.value)}
              disabled={isGenerating}
              className="w-full px-4 py-2 bg-bg border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-lime disabled:opacity-50"
            />
          </div>

          <Button onClick={handleGenerate} disabled={!prospectUrl || isGenerating}>
            {isGenerating ? 'Generating...' : 'Generate Brief'}
          </Button>
        </div>

        {brief && (
          <div className="space-y-6">
            <div className="p-4 bg-lime/10 border border-lime/20 rounded-lg">
              <div className="flex items-center gap-2 mb-2">
                <FileText className="w-5 h-5 text-lime" />
                <h3 className="font-semibold text-lime">Account Brief: {brief.company}</h3>
              </div>
              <p className="text-sm text-gray-400">Industry: {brief.industry}</p>
            </div>

            <div>
              <h3 className="font-semibold mb-3">Key Findings</h3>
              <div className="space-y-3">
                {brief.keyFindings.map((finding: any, i: number) => (
                  <div key={i} className="p-4 bg-bg rounded-lg border border-border">
                    <h4 className="font-medium text-sm mb-1">{finding.title}</h4>
                    <p className="text-sm text-gray-400 mb-2">{finding.detail}</p>
                    <a
                      href={finding.source}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-lime hover:underline flex items-center gap-1"
                    >
                      Source
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="font-semibold mb-3">Potential Pain Points</h3>
              <ul className="space-y-2">
                {brief.painPoints.map((point: string, i: number) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-gray-400">
                    <span className="text-lime mt-1">•</span>
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="font-semibold mb-3">Sales Opportunities</h3>
              <ul className="space-y-2">
                {brief.opportunities.map((opp: string, i: number) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-gray-400">
                    <span className="text-lime mt-1">→</span>
                    <span>{opp}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </Card>

      <Card>
        <h2 className="text-2xl font-semibold mb-4">Implementation</h2>
        <p className="text-gray-400 mb-4">
          Build your own sales intelligence system:
        </p>

        <pre className="p-4 bg-bg rounded-lg border border-border text-xs overflow-x-auto mb-4">
{`// 1. Search for company news and info
const { results: news } = await fetch('https://api.webcrawl.app/v1/search', {
  method: 'POST',
  body: JSON.stringify({
    query: 'Company Name product launch news',
    limit: 10
  })
}).then(r => r.json());

// 2. Create collection and crawl their site
const { collection } = await fetch('https://api.webcrawl.app/v1/collections', {
  method: 'POST',
  body: JSON.stringify({ name: 'Prospect: Company Name' })
}).then(r => r.json());

await fetch(\`https://api.webcrawl.app/v1/collections/\${collection.id}/sources\`, {
  method: 'POST',
  body: JSON.stringify({
    type: 'website',
    url: 'https://prospect.com',
    include: ['/products', '/blog', '/careers']
  })
});

// 3. Search collection for key intelligence
const { results: products } = await fetch(
  \`https://api.webcrawl.app/v1/collections/\${collection.id}/search\`,
  {
    method: 'POST',
    body: JSON.stringify({
      q: 'technical infrastructure challenges',
      k: 5
    })
  }
).then(r => r.json());

// 4. Generate brief with cited sources
// All results include source URLs for citation`}
        </pre>

        <p className="text-sm text-gray-400">
          <strong>APIs used:</strong> Search (company news), Collections (prospect site), 
          Crawl (blog and docs), Scrape (key pages)
        </p>
      </Card>
    </div>
  );
}
