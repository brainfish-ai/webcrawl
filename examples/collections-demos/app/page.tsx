import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { IsoScene } from '@/components/iso/IsoScene';
import { demoScenes, heroScene } from '@/components/iso/scenes';
import { demos } from '@/lib/demos';

const steps = [
  {
    no: '01',
    title: 'Create a collection',
    body: 'Add websites, docs sites or sitemaps as sources. Webcrawl crawls and indexes them for you.',
  },
  {
    no: '02',
    title: 'Search with scope',
    body: 'Query by meaning and keyword, scoped by source, path or type. Every passage comes back with its URL.',
  },
  {
    no: '03',
    title: 'Answer with citations',
    body: 'Show the passages in your app, or hand them to an agent so its answer links back to the source.',
  },
  {
    no: '04',
    title: 'Connect over MCP',
    body: 'Point Cursor, Claude or any MCP client at webcrawl.app/mcp to search your collections from the editor.',
  },
];

export default function HomePage() {
  return (
    <>
      <section className="hero-bg border-b border-line">
        <div className="mx-auto grid max-w-site items-center gap-10 px-4 pb-16 pt-12 sm:px-6 md:grid-cols-[1fr_1.05fr] md:pb-20 md:pt-16">
          <div className="flex flex-col items-start">
            <a
              href="https://github.com/brainfish-ai/webcrawl/tree/main/examples/collections-demos"
              target="_blank"
              rel="noopener noreferrer"
              className="pill mb-6 hover:border-line-strong"
            >
              <span className="pill-dot" aria-hidden="true" />
              Open-source examples, MIT licensed
            </a>
            <h1 className="display max-w-[14ch] text-[clamp(40px,5.4vw,64px)]">
              Collections, put to work.
            </h1>
            <p className="mt-5 max-w-[44ch] text-lg text-ink-2">
              Five business workflows built on Webcrawl Collections. Each one turns public web pages into a
              searchable store and answers with the source of every passage.
            </p>
            <div className="mt-7 flex flex-wrap gap-2.5">
              <Link href="#demos" className="btn btn-primary">
                Explore the demos
              </Link>
              <a href="https://webcrawl.app" target="_blank" rel="noopener noreferrer" className="btn">
                Get an API key
              </a>
            </div>
            <p className="mt-4 text-[13px] text-ink-3">
              Runs on the hosted API at webcrawl.app. Keys stay on the server.
            </p>
          </div>

          <div className="iso-hover mx-auto w-full max-w-[520px] md:ml-auto">
            <IsoScene shapes={heroScene()} title="A grid of crawled pages with one page lifted out as a cited answer" />
          </div>
        </div>
      </section>

      <section id="demos" className="scroll-mt-24 border-b border-line py-20 md:py-24">
        <div className="mx-auto max-w-site px-4 sm:px-6">
          <p className="eyebrow">Demos</p>
          <h2 className="display mt-3 max-w-[18ch] text-[clamp(30px,3.6vw,44px)]">
            Five workflows. Every answer cited.
          </h2>
          <p className="mt-4 max-w-[60ch] text-ink-2">
            Each demo includes a business case you fill in with your own numbers, a live search against a seeded
            collection, and the code to build it yourself.
          </p>

          <div className="mt-12 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
            {demos.map((demo) => (
              <Link
                key={demo.id}
                href={`/${demo.id}`}
                className="iso-hover group flex flex-col bg-card p-6 transition-colors hover:bg-[#fdfdfb]"
              >
                <div className="flex items-center justify-between">
                  <span className="fig-no">{demo.fig}</span>
                  <ArrowRight className="h-4 w-4 text-ink-3 transition-transform group-hover:translate-x-0.5 group-hover:text-ink" />
                </div>
                <div className="my-5 grid h-[150px] place-items-center">
                  <IsoScene shapes={demoScenes[demo.id]()} className="max-h-[150px] max-w-[190px]" />
                </div>
                <h3 className="text-[15px] tracking-[-0.01em]">{demo.title}</h3>
                <p className="mt-1.5 text-sm text-ink-3">{demo.tagline}</p>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {demo.apis.map((api) => (
                    <span key={api} className="chip">
                      {api}
                    </span>
                  ))}
                </div>
              </Link>
            ))}
            <div className="flex flex-col justify-between bg-sunk p-6">
              <div>
                <span className="fig-no">Your turn</span>
                <h3 className="mt-5 text-[15px]">Build your own</h3>
                <p className="mt-1.5 text-sm text-ink-3">
                  Fork the repo, run the seed script against your own sources and deploy to Vercel.
                </p>
              </div>
              <a
                href="https://github.com/brainfish-ai/webcrawl/tree/main/examples/collections-demos"
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-sm mt-6 self-start"
              >
                View the source
              </a>
            </div>
          </div>
        </div>
      </section>

      <section className="py-20 md:py-24">
        <div className="mx-auto max-w-site px-4 sm:px-6">
          <p className="eyebrow">How it works</p>
          <h2 className="display mt-3 max-w-[18ch] text-[clamp(30px,3.6vw,44px)]">From pages to cited answers.</h2>
          <ol className="mt-12 grid border-y border-line sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((s, i) => (
              <li
                key={s.no}
                className={`p-6 ${i ? 'border-t border-line sm:border-t-0' : ''} ${
                  i % 2 ? 'sm:border-l' : ''
                } ${i === 2 ? 'sm:border-t lg:border-t-0' : ''} ${i === 3 ? 'sm:border-t lg:border-t-0' : ''} ${
                  i === 2 ? 'lg:border-l' : ''
                } border-line`}
              >
                <span className="fig-no">{s.no}</span>
                <h3 className="mt-3 text-[15px]">{s.title}</h3>
                <p className="mt-1.5 text-sm text-ink-3">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  );
}
