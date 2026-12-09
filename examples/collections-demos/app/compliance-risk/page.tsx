'use client';

import { useState } from 'react';
import { Card } from '@/components/Card';
import { Button } from '@/components/Button';
import { ROIPanel } from '@/components/ROIPanel';
import { Shield, ExternalLink, AlertTriangle } from 'lucide-react';

export default function ComplianceRiskPage() {
  const [policyText, setPolicyText] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const [isChecking, setIsChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const workflow = {
    manual: {
      title: 'Manual Policy Review',
      steps: [
        'Download PDFs of regulator guidance and standards',
        'Read through hundreds of pages to find relevant sections',
        'Cross-reference policy draft against requirements',
        'Document applicable clauses with page numbers',
        'Set up alerts or subscriptions for guidance updates',
        'Repeat process for each policy review',
      ],
    },
    automated: {
      title: 'Automated Compliance Check',
      capabilities: [
        'Collections parse and index regulator guidance PDFs',
        'Search finds relevant clauses in seconds',
        'Every finding includes source URL and citation',
        'Monitors track when guidance is updated',
        'Check policies against standards automatically',
        'Full audit trail for compliance documentation',
      ],
    },
    impact: {
      title: 'Business Impact',
      benefits: [
        'Automated search vs manual PDF reading',
        'Complete audit trail with source citations',
        'Never miss guidance updates with auto-alerts',
        'Repeatable checks as requirements evolve',
        'Reduces compliance research time by 70-90%',
        'Source-backed findings for auditor review',
      ],
    },
  };

  const calculator = {
    defaultHoursPerWeek: 4,
    defaultHourlyRate: 150,
    timeSavingsDescription: 'Compliance teams typically spend hours per policy review researching applicable guidance. Automated search with citations reduces manual research work.',
  };

  const examplePolicies = [
    'We collect email addresses and usage data to provide our service',
    'We use cookies to track user preferences and analytics',
    'User data is stored on AWS servers in the US region',
    'We may share anonymized data with third-party analytics providers',
  ];

  const handleCheck = async () => {
    if (!policyText) return;
    setIsChecking(true);
    setError(null);

    try {
      const response = await fetch('/api/compliance-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          q: policyText,
          k: 5,
        }),
      });

      const data = await response.json();
      
      if (!response.ok) {
        setError(data.error || 'Check failed');
        setResults([]);
      } else {
        setResults(data.results || []);
      }
    } catch (error) {
      console.error('Check failed:', error);
      setError('Check failed. Please try again.');
      setResults([]);
    } finally {
      setIsChecking(false);
    }
  };

  return (
    <div className="container mx-auto px-4 py-12 max-w-6xl">
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-3 bg-lime/10 rounded-lg">
            <Shield className="w-8 h-8 text-lime" />
          </div>
          <div>
            <h1 className="text-4xl font-bold">Compliance & Regulatory Risk</h1>
            <p className="text-gray-400">Check policies against regulator guidance</p>
          </div>
        </div>
        <p className="text-lg text-gray-400">
          Build a searchable library of regulator guidance, privacy frameworks, and standards. 
          Check draft policies against requirements and get source-cited clauses.
        </p>
      </div>

      <ROIPanel workflow={workflow} calculator={calculator} />

      <div className="mb-8 p-4 bg-yellow-500/10 border border-yellow-500/20 rounded-lg flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-yellow-500 flex-shrink-0 mt-0.5" />
        <div className="text-sm text-yellow-200">
          <strong>Disclaimer:</strong> This tool helps find and cite relevant guidance. 
          It is not legal advice and does not certify compliance. Always consult with qualified 
          legal counsel for compliance matters.
        </div>
      </div>

      <Card className="mb-8">
        <h2 className="text-2xl font-semibold mb-6">Demo Collection</h2>
        <p className="text-gray-400 mb-4">
          This demo uses a collection built from privacy regulator guidance. 
          Run the seed script to create your own demo collection.
        </p>

        <div className="grid grid-cols-2 gap-2 mb-6">
          {examplePolicies.map((policy) => (
            <button
              key={policy}
              onClick={() => setPolicyText(policy)}
              className="p-3 text-sm text-left bg-bg border border-border rounded-lg hover:border-lime/50 transition-colors"
            >
              {policy}
            </button>
          ))}
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-2">
              Policy draft or feature description
            </label>
            <textarea
              placeholder="Paste policy text, feature description, or data handling practice..."
              value={policyText}
              onChange={(e) => setPolicyText(e.target.value)}
              rows={4}
              className="w-full px-4 py-2 bg-bg border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-lime resize-none"
            />
          </div>

          <Button onClick={handleCheck} disabled={!policyText || isChecking}>
            {isChecking ? 'Checking...' : 'Check Against Guidance'}
          </Button>
        </div>

        {results.length > 0 && (
          <div className="mt-6 space-y-4">
            <h3 className="font-semibold">Relevant Guidance</h3>
            {results.map((result, i) => (
              <div key={i} className="p-4 bg-bg rounded-lg border border-border">
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <h4 className="font-semibold text-sm">{result.title}</h4>
                    {result.section && (
                      <p className="text-xs text-gray-500 mt-1">{result.section}</p>
                    )}
                  </div>
                  <span className="text-xs px-2 py-1 bg-lime/20 text-lime rounded">
                    {result.type}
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

      <Card>
        <h2 className="text-2xl font-semibold mb-4">Implementation</h2>
        <p className="text-gray-400 mb-4">
          Build your own compliance knowledge base with Collections and Parse:
        </p>

        <pre className="p-4 bg-bg rounded-lg border border-border text-xs overflow-x-auto mb-4">
{`// 1. Create collection
const { collection } = await fetch('https://api.webcrawl.app/v1/collections', {
  method: 'POST',
  body: JSON.stringify({ name: 'GDPR Guidance' })
}).then(r => r.json());

// 2. Add guidance sources
// Website source (regulator pages)
await fetch(\`https://api.webcrawl.app/v1/collections/\${collection.id}/sources\`, {
  method: 'POST',
  body: JSON.stringify({
    type: 'website',
    url: 'https://ico.org.uk/for-organisations/guide-to-data-protection'
  })
});

// Parse and add PDF guidance documents
const pdf = await fetch('https://api.webcrawl.app/v1/parse', {
  method: 'POST',
  body: JSON.stringify({
    url: 'https://example.com/gdpr-guidance.pdf'
  })
}).then(r => r.json());

// 3. Check policy against guidance
const { results } = await fetch(
  \`https://api.webcrawl.app/v1/collections/\${collection.id}/search\`,
  {
    method: 'POST',
    body: JSON.stringify({
      q: policyText,
      scope: { type: 'pdf' },  // Search only PDF sources
      k: 10
    })
  }
).then(r => r.json());

// Results include source URLs for audit trail`}
        </pre>

        <p className="text-sm text-gray-400">
          <strong>APIs used:</strong> Collections (create, add sources, search), Parse (PDF guidance documents), 
          Monitors (track guidance updates)
        </p>
      </Card>
    </div>
  );
}
