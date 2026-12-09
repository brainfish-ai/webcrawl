'use client';

import { useState } from 'react';
import { Card } from '@/components/Card';
import { Button } from '@/components/Button';
import { ROIPanel } from '@/components/ROIPanel';
import { Search, ExternalLink, Bell } from 'lucide-react';

export default function CompetitorResearchPage() {
  const [collectionId, setCollectionId] = useState('demo-competitor-research');
  const [question, setQuestion] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  const workflow = {
    manual: {
      title: 'Manual Competitive Analysis',
      steps: [
        'Visit each competitor website and navigate their pricing pages',
        'Screenshot or document feature tables and pricing tiers',
        'Check changelogs and release notes for new features',
        'Review documentation to understand product capabilities',
        'Compile findings into a spreadsheet or document',
        'Set calendar reminders to check for updates',
      ],
    },
    automated: {
      title: 'Automated Intelligence',
      capabilities: [
        'Collections index competitor sites, pricing, and docs',
        'Ask questions and get instant cited answers',
        'Monitors automatically track changes to pages',
        'Email or webhook alerts when pricing or features change',
        'Full audit trail with source URLs for every finding',
        'Search across all competitors at once',
      ],
    },
    impact: {
      title: 'Business Impact',
      benefits: [
        'Reduce analysis time from hours to seconds',
        'Never miss a competitor move with auto-alerts',
        'Source-cited answers for stakeholder reports',
        'Repeatable queries as market evolves',
        'No manual checking or calendar reminders',
        'Historical record of competitor changes',
      ],
    },
  };

  const calculator = {
    defaultHoursPerWeek: 5,
    defaultHourlyRate: 100,
    timeSavingsDescription: 'Product and marketing teams typically spend 4-8 hours per week on competitive research. Automated tracking and instant search reduces this to minutes.',
  };

  const demoQuestions = [
    'How does Vercel price seats?',
    'What authentication methods does Auth0 support?',
    'What features are in Stripe\'s latest release?',
    'How does Cloudflare price bandwidth?',
  ];

  const handleSearch = async () => {
    if (!question) return;
    setIsSearching(true);
    
    try {
      const response = await fetch('/api/collection-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          collectionId,
          q: question,
          k: 5,
        }),
      });

      const data = await response.json();
      setResults(data.results || []);
    } catch (error) {
      console.error('Search failed:', error);
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <div className="container mx-auto px-4 py-12 max-w-6xl">
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-3 bg-lime/10 rounded-lg">
            <Search className="w-8 h-8 text-lime" />
          </div>
          <div>
            <h1 className="text-4xl font-bold">Competitor Research</h1>
            <p className="text-gray-400">Track pricing, features, and product changes</p>
          </div>
        </div>
        <p className="text-lg text-gray-400">
          Build a collection from competitor sites, pricing pages, docs, and changelogs. 
          Get cited answers and automatic alerts when anything changes.
        </p>
      </div>

      <ROIPanel workflow={workflow} calculator={calculator} />

      <Card className="mb-8">
        <h2 className="text-2xl font-semibold mb-6">Demo Collection</h2>
        <p className="text-gray-400 mb-4">
          We have prebuilt a collection from public pricing and docs pages of Vercel, Stripe, 
          Cloudflare, and Auth0. Ask questions to see cited answers.
        </p>

        <div className="grid grid-cols-2 gap-2 mb-6">
          {demoQuestions.map((q) => (
            <button
              key={q}
              onClick={() => setQuestion(q)}
              className="p-3 text-sm text-left bg-bg border border-border rounded-lg hover:border-lime/50 transition-colors"
            >
              {q}
            </button>
          ))}
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-2">
              Your question
            </label>
            <input
              type="text"
              placeholder="e.g., How does Vercel price seats?"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              className="w-full px-4 py-2 bg-bg border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-lime"
            />
          </div>

          <Button onClick={handleSearch} disabled={!question || isSearching}>
            {isSearching ? 'Searching...' : 'Search Collection'}
          </Button>
        </div>

        {results.length > 0 && (
          <div className="mt-6 space-y-4">
            {results.map((result, i) => (
              <div key={i} className="p-4 bg-bg rounded-lg border border-border">
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <h3 className="font-semibold">{result.title}</h3>
                    {result.section && (
                      <p className="text-xs text-gray-500 mt-1">{result.section}</p>
                    )}
                  </div>
                  <span className="text-xs text-gray-500">
                    Score: {result.score.toFixed(2)}
                  </span>
                </div>
                <p className="text-sm text-gray-400 mb-3">{result.snippet}</p>
                <a
                  href={result.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-lime hover:underline flex items-center gap-1"
                >
                  {result.url}
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="mb-8">
        <div className="flex items-center gap-2 mb-4">
          <Bell className="w-5 h-5 text-lime" />
          <h2 className="text-2xl font-semibold">Change Monitoring</h2>
        </div>
        <p className="text-gray-400 mb-4">
          Add monitors to track competitor pages. Get email or webhook alerts when pricing, 
          features, or product updates change.
        </p>

        <div className="space-y-3 p-4 bg-bg rounded-lg border border-border">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-medium text-sm">Vercel Pricing</div>
              <div className="text-xs text-gray-500">https://vercel.com/pricing</div>
            </div>
            <span className="text-xs px-2 py-1 bg-lime/20 text-lime rounded">Active</span>
          </div>
          <div className="flex items-center justify-between">
            <div>
              <div className="font-medium text-sm">Stripe Changelog</div>
              <div className="text-xs text-gray-500">https://stripe.com/blog/changelog</div>
            </div>
            <span className="text-xs px-2 py-1 bg-lime/20 text-lime rounded">Active</span>
          </div>
        </div>

        <div className="mt-4 p-4 bg-lime/10 border border-lime/20 rounded-lg">
          <div className="text-sm font-medium mb-1">Setup your own monitors</div>
          <p className="text-xs text-gray-400">
            Use <code className="px-1 py-0.5 bg-bg rounded">POST /v1/monitors</code> with a URL 
            and check interval. You will receive alerts via email or webhook when the content changes.
          </p>
        </div>
      </Card>

      <Card>
        <h2 className="text-2xl font-semibold mb-4">Implementation</h2>
        <p className="text-gray-400 mb-4">
          Build your own competitor intelligence system with Collections and Monitors:
        </p>

        <pre className="p-4 bg-bg rounded-lg border border-border text-xs overflow-x-auto mb-4">
{`// 1. Create collection
const { collection } = await fetch('https://api.webcrawl.app/v1/collections', {
  method: 'POST',
  headers: { 'Authorization': 'Bearer YOUR_KEY' },
  body: JSON.stringify({ name: 'Competitors' })
}).then(r => r.json());

// 2. Add competitor sites
await fetch(\`https://api.webcrawl.app/v1/collections/\${collection.id}/sources\`, {
  method: 'POST',
  body: JSON.stringify({
    type: 'website',
    url: 'https://competitor.com',
    include: ['/pricing', '/docs', '/changelog']
  })
});

// 3. Search the collection
const { results } = await fetch(
  \`https://api.webcrawl.app/v1/collections/\${collection.id}/search\`,
  {
    method: 'POST',
    body: JSON.stringify({ q: 'enterprise pricing', k: 5 })
  }
).then(r => r.json());

// 4. Add monitors for changes
await fetch('https://api.webcrawl.app/v1/monitors', {
  method: 'POST',
  body: JSON.stringify({
    url: 'https://competitor.com/pricing',
    intervalMinutes: 60,
    webhookUrl: 'https://your-app.com/webhooks/competitor-change'
  })
});`}
        </pre>

        <p className="text-sm text-gray-400">
          <strong>APIs used:</strong> Collections (create, add sources, search), Monitors (create, track changes), 
          Scrape (parse pricing pages)
        </p>
      </Card>
    </div>
  );
}
