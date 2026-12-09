'use client';

import { useState } from 'react';
import { Card } from '@/components/Card';
import { Button } from '@/components/Button';
import { ROIPanel } from '@/components/ROIPanel';
import { FileCheck, ExternalLink, Shield } from 'lucide-react';

export default function VendorDiligencePage() {
  const [vendorUrl, setVendorUrl] = useState('');
  const [questionnaire, setQuestionnaire] = useState<string[]>([]);
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [isProcessing, setIsProcessing] = useState(false);

  const workflow = {
    manual: {
      title: 'Manual Security Questionnaire',
      steps: [
        'Send 50-200 question security questionnaire to vendor',
        'Wait days or weeks for vendor to respond',
        'Review vendor trust center and security pages manually',
        'Search CVE databases for vendor product vulnerabilities',
        'Cross-reference answers against their public documentation',
        'Compile evidence and screenshots for each answer',
      ],
    },
    automated: {
      title: 'Automated Due Diligence',
      capabilities: [
        'Collection indexes vendor trust center and docs',
        'CVE search finds known vulnerabilities automatically',
        'Answer questionnaires with cited evidence',
        'Every response includes source URL for verification',
        'Identify gaps where vendor docs are silent',
        'Generate evidence package in minutes',
      ],
    },
    impact: {
      title: 'Business Impact',
      benefits: [
        'Answer questionnaires with cited evidence',
        'No waiting for vendor responses',
        'Source-backed answers for audit purposes',
        'Instant CVE and security posture checks',
        'Repeatable process for vendor reviews',
        'Evidence package ready for stakeholders',
      ],
    },
  };

  const calculator = {
    defaultHoursPerWeek: 6,
    defaultHourlyRate: 125,
    timeSavingsDescription: 'Security and procurement teams typically spend hours per vendor questionnaire. Automated search and CVE checks with source citations reduce manual research.',
  };

  const sampleQuestions = [
    'What security certifications does the vendor hold?',
    'How is data encrypted in transit and at rest?',
    'What is the vendor\'s incident response process?',
    'Where is customer data stored geographically?',
    'What third-party security audits have been performed?',
  ];

  const handleGenerate = () => {
    setQuestionnaire(sampleQuestions);
    setAnswers({});
  };

  const handleAnswer = async (question: string) => {
    if (!vendorUrl) return;
    
    setIsProcessing(true);
    try {
      const response = await fetch('/api/collection-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          collectionId: 'demo-vendor-trust',
          q: question,
          k: 3,
        }),
      });

      const data = await response.json();
      setAnswers(prev => ({ ...prev, [question]: data.results || [] }));
    } catch (error) {
      console.error('Answer failed:', error);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="container mx-auto px-4 py-12 max-w-6xl">
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-3 bg-lime/10 rounded-lg">
            <FileCheck className="w-8 h-8 text-lime" />
          </div>
          <div>
            <h1 className="text-4xl font-bold">Vendor & Security Due Diligence</h1>
            <p className="text-gray-400">Answer questionnaires with sourced evidence</p>
          </div>
        </div>
        <p className="text-lg text-gray-400">
          Create collections from vendor trust centers, security pages, and terms. Answer security 
          questionnaires with cited evidence and check for CVE vulnerabilities.
        </p>
      </div>

      <ROIPanel workflow={workflow} calculator={calculator} />

      <Card className="mb-8">
        <h2 className="text-2xl font-semibold mb-6">Demo Collection</h2>
        <p className="text-gray-400 mb-4">
          We have prebuilt a collection from public trust centers and security pages of major SaaS vendors. 
          Generate a sample questionnaire to see cited answers.
        </p>

        <div className="space-y-4 mb-6">
          <div>
            <label className="block text-sm font-medium mb-2">
              Vendor trust center or security page (optional for demo)
            </label>
            <input
              type="url"
              placeholder="https://vendor.com/trust"
              value={vendorUrl}
              onChange={(e) => setVendorUrl(e.target.value)}
              className="w-full px-4 py-2 bg-bg border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-lime"
            />
          </div>

          <Button onClick={handleGenerate}>
            Generate Sample Questionnaire
          </Button>
        </div>

        {questionnaire.length > 0 && (
          <div className="space-y-4">
            <h3 className="font-semibold">Security Questionnaire</h3>
            {questionnaire.map((question, i) => (
              <div key={i} className="border border-border rounded-lg">
                <div className="p-4 bg-bg flex items-start justify-between">
                  <div className="flex-1">
                    <div className="text-sm font-medium mb-1">{question}</div>
                  </div>
                  <Button
                    variant="secondary"
                    onClick={() => handleAnswer(question)}
                    disabled={isProcessing}
                    className="ml-4"
                  >
                    Find Answer
                  </Button>
                </div>
                
                {answers[question] && (
                  <div className="p-4 border-t border-border space-y-3">
                    {answers[question].map((result: any, j: number) => (
                      <div key={j} className="text-sm">
                        <p className="text-gray-400 mb-2">{result.snippet}</p>
                        <a
                          href={result.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-lime hover:underline flex items-center gap-1"
                        >
                          Source: {result.title}
                          {result.section && ` → ${result.section}`}
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="mb-8">
        <div className="flex items-center gap-2 mb-4">
          <Shield className="w-5 h-5 text-lime" />
          <h2 className="text-2xl font-semibold">CVE & Vulnerability Check</h2>
        </div>
        <p className="text-gray-400 mb-4">
          Search CVE databases automatically for known vulnerabilities in vendor products.
        </p>

        <div className="space-y-3 p-4 bg-bg rounded-lg border border-border">
          <div className="flex items-start justify-between">
            <div>
              <div className="font-medium text-sm">Vendor Product X</div>
              <div className="text-xs text-gray-500">Last checked: 2 hours ago</div>
            </div>
            <span className="text-xs px-2 py-1 bg-green-500/20 text-green-400 rounded">
              0 High CVEs
            </span>
          </div>
          <div className="text-xs text-gray-400">
            Use <code className="px-1 py-0.5 bg-surface rounded">web_search</code> with 
            <code className="px-1 py-0.5 bg-surface rounded ml-1">category: "security"</code> and 
            <code className="px-1 py-0.5 bg-surface rounded ml-1">subcategory: "cve"</code> to 
            search the CVE database.
          </div>
        </div>
      </Card>

      <Card>
        <h2 className="text-2xl font-semibold mb-4">Implementation</h2>
        <p className="text-gray-400 mb-4">
          Build your own vendor due diligence system:
        </p>

        <pre className="p-4 bg-bg rounded-lg border border-border text-xs overflow-x-auto mb-4">
{`// 1. Create collection from vendor trust center
const { collection } = await fetch('https://api.webcrawl.app/v1/collections', {
  method: 'POST',
  body: JSON.stringify({ name: 'Vendor X Security' })
}).then(r => r.json());

await fetch(\`https://api.webcrawl.app/v1/collections/\${collection.id}/sources\`, {
  method: 'POST',
  body: JSON.stringify({
    type: 'website',
    url: 'https://vendor.com/trust',
    include: ['/security', '/privacy', '/compliance']
  })
});

// 2. Answer security questions
for (const question of securityQuestionnaire) {
  const { results } = await fetch(
    \`https://api.webcrawl.app/v1/collections/\${collection.id}/search\`,
    {
      method: 'POST',
      body: JSON.stringify({ q: question, k: 3 })
    }
  ).then(r => r.json());
  
  // Each result includes source URL for citation
  answers[question] = results;
}

// 3. Check for CVE vulnerabilities
const { results: cves } = await fetch('https://api.webcrawl.app/v1/search', {
  method: 'POST',
  body: JSON.stringify({
    query: 'vendor product name',
    category: 'security',
    subcategory: 'cve'
  })
}).then(r => r.json());`}
        </pre>

        <p className="text-sm text-gray-400">
          <strong>APIs used:</strong> Collections (vendor trust center), Search (CVE database), 
          Parse (security PDFs), Scrape (compliance pages)
        </p>
      </Card>
    </div>
  );
}
