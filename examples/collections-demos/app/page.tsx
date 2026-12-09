import Link from 'next/link';
import { Card } from '@/components/Card';
import { 
  Search, 
  Shield, 
  FileCheck, 
  TrendingUp, 
  MessageSquare,
  LineChart,
  ArrowRight 
} from 'lucide-react';

const demos = [
  {
    id: 'competitor-research',
    title: 'Competitor Research',
    description: 'Track pricing, features, and product changes across competitors. Get cited answers and automatic alerts when anything changes.',
    icon: Search,
    roi: 'Manual competitive analysis takes 4-8 hours per week. Automated tracking and instant search reduces this to minutes.',
    apis: ['Collections', 'Monitors', 'Scrape'],
  },
  {
    id: 'compliance-risk',
    title: 'Compliance & Regulatory Risk',
    description: 'Build a searchable library of regulator guidance and check policies against it. Get source-cited clauses and automatic update alerts.',
    icon: Shield,
    roi: 'Policy reviews take 2-6 hours each. Instant search with citations cuts research time by 70-90%.',
    apis: ['Collections', 'Parse', 'Monitors'],
  },
  {
    id: 'vendor-diligence',
    title: 'Vendor & Security Due Diligence',
    description: 'Create collections from vendor trust centers, security pages, and CVE databases. Answer questionnaires with sourced evidence.',
    icon: FileCheck,
    roi: 'Security questionnaires take 3-10 hours per vendor. Automated search and CVE checks reduce this to 30-60 minutes.',
    apis: ['Collections', 'Search', 'CVE'],
  },
  {
    id: 'sales-research',
    title: 'Sales & Account Research',
    description: 'Build account briefs from prospect websites, news, and public docs. Get cited intelligence for discovery calls.',
    icon: TrendingUp,
    roi: 'Pre-call research takes 1-2 hours per prospect. Automated intelligence gathering cuts this to 10-15 minutes.',
    apis: ['Collections', 'Web Search', 'Scrape'],
  },
  {
    id: 'support-kb',
    title: 'Support & Docs Knowledge Base',
    description: 'Give coding agents instant access to your docs via MCP. Search with citations from Cursor, Claude, or any MCP client.',
    icon: MessageSquare,
    roi: 'Engineers spend 30-60 minutes per day searching docs. Instant MCP search saves 15-30 minutes daily.',
    apis: ['Collections', 'MCP'],
  },
  {
    id: 'seo-agent',
    title: 'SEO & AEO Analysis Agent',
    description: 'Claude agent audits your site for search and AI answer engines. Finds content gaps, technical issues, and AEO opportunities with citations.',
    icon: LineChart,
    roi: 'Manual SEO audits take 4-8 hours per site. AI-powered analysis completes in 5-10 minutes with cited recommendations.',
    apis: ['Map', 'Crawl', 'Search', 'Collections', 'Claude'],
  },
];

export default function HomePage() {
  return (
    <div className="container mx-auto px-4 py-12">
      <div className="max-w-4xl mx-auto text-center mb-16">
        <h1 className="text-5xl font-bold mb-6 text-balance">
          Turn web content into business intelligence
        </h1>
        <p className="text-xl text-gray-400 mb-8 text-balance">
          Webcrawl Collections crawls websites, docs, and PDFs into searchable knowledge stores. 
          Get source-cited answers, automatic change tracking, and an audit trail of evidence.
        </p>
        <div className="flex items-center justify-center gap-4">
          <a
            href="https://webcrawl.app"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-6 py-3 bg-lime text-bg rounded-lg font-medium hover:bg-lime-dark transition-colors"
          >
            Get API Key
            <ArrowRight className="w-4 h-4" />
          </a>
          <a
            href="https://github.com/brainfish-ai/webcrawl"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-6 py-3 bg-surface border border-border rounded-lg font-medium hover:bg-surface/80 transition-colors"
          >
            View on GitHub
          </a>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-6 max-w-6xl mx-auto">
        {demos.map((demo) => {
          const Icon = demo.icon;
          return (
            <Link key={demo.id} href={`/${demo.id}`}>
              <Card className="h-full hover:border-lime/50 transition-all cursor-pointer group">
                <div className="flex items-start gap-4">
                  <div className="p-3 bg-lime/10 rounded-lg group-hover:bg-lime/20 transition-colors">
                    <Icon className="w-6 h-6 text-lime" />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-xl font-semibold mb-2 group-hover:text-lime transition-colors">
                      {demo.title}
                    </h3>
                    <p className="text-gray-400 mb-4">{demo.description}</p>
                    <div className="space-y-2">
                      <p className="text-sm text-gray-500">{demo.roi}</p>
                      <div className="flex flex-wrap gap-2">
                        {demo.apis.map((api) => (
                          <span
                            key={api}
                            className="text-xs px-2 py-1 bg-surface border border-border rounded"
                          >
                            {api}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-5 h-5 text-gray-600 group-hover:text-lime transition-colors" />
                </div>
              </Card>
            </Link>
          );
        })}
      </div>

      <div className="max-w-4xl mx-auto mt-16">
        <Card>
          <h2 className="text-2xl font-semibold mb-4">How it works</h2>
          <div className="space-y-4 text-gray-400">
            <div className="flex items-start gap-3">
              <div className="w-6 h-6 rounded-full bg-lime text-bg flex items-center justify-center font-semibold text-sm flex-shrink-0">
                1
              </div>
              <div>
                <strong className="text-white">Create a collection</strong> and add sources: websites, 
                GitHub repos, PDFs, or sitemaps.
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-6 h-6 rounded-full bg-lime text-bg flex items-center justify-center font-semibold text-sm flex-shrink-0">
                2
              </div>
              <div>
                <strong className="text-white">Search with scope</strong> by domain, path, file type, 
                or source. Get ranked results with citations.
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-6 h-6 rounded-full bg-lime text-bg flex items-center justify-center font-semibold text-sm flex-shrink-0">
                3
              </div>
              <div>
                <strong className="text-white">Add monitors</strong> to track changes. Get alerts when 
                pricing, features, policies, or guidance updates.
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-6 h-6 rounded-full bg-lime text-bg flex items-center justify-center font-semibold text-sm flex-shrink-0">
                4
              </div>
              <div>
                <strong className="text-white">Connect via MCP</strong> to give Cursor, Claude, or 
                any agent instant access to your collections.
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
