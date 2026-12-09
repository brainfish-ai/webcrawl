'use client';

import { useState } from 'react';
import { Card } from '@/components/Card';
import { Button } from '@/components/Button';
import { ROIPanel } from '@/components/ROIPanel';
import { FileCheck, ExternalLink } from 'lucide-react';
import { cleanResultTitle, cleanResultSnippet } from '@/lib/result-utils';

export default function VendorDiligencePage() {
  const [questionnaire, setQuestionnaire] = useState<string[]>([]);
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
    setIsProcessing(true);
    setError(null);
    
    try {
      const response = await fetch('/api/vendor-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          q: question,
          k: 3,
        }),
      });

      const data = await response.json();
      
      if (!response.ok) {
        setError(data.error || 'Search failed');
      } else {
        setAnswers(prev => ({ ...prev, [question]: data.results || [] }));
      }
    } catch (error) {
      console.error('Answer failed:', error);
      setError('Search failed. Please try again.');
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
          This demo uses a collection built from a vendor trust center. 
          Run the seed script to create your own demo collection.
        </p>

        <Button onClick={handleGenerate} className="mb-6">
          Generate Sample Questionnaire
        </Button>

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
                    {answers[question].map((result: any, j: number) => {
                      const title = cleanResultTitle(result);
                      const snippet = cleanResultSnippet(result);
                      
                      return (
                        <div key={j} className="text-sm">
                          <p className="text-gray-400 mb-2">{snippet}</p>
                          <a
                            href={result.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-lime hover:underline flex items-center gap-1"
                          >
                            Source: {title}
                            {result.section && ` → ${result.section}`}
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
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
