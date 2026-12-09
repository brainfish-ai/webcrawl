import Link from 'next/link';
import { Wordmark } from './Logo';
import { demos } from '@/lib/demos';

const resources = [
  { label: 'Collections docs', href: 'https://webcrawl.app/docs' },
  { label: 'Pricing', href: 'https://webcrawl.app/pricing' },
  { label: 'Source on GitHub', href: 'https://github.com/brainfish-ai/webcrawl' },
];

export function Footer() {
  return (
    <footer className="on-ink mt-24 bg-ink text-[#d4d6ce]">
      <div className="mx-auto grid max-w-site gap-10 px-6 py-14 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <span className="text-white">
            <Wordmark />
          </span>
          <p className="display mt-4 max-w-[30ch] text-lg italic text-[#d9f99d]">
            Example apps built on Webcrawl Collections.
          </p>
          <p className="mt-2 text-[13px] text-[#9a9d93]">
            Open source under MIT. Fork it, point it at your own collections and deploy.
          </p>
        </div>

        <div>
          <h2 className="mb-3 font-mono text-xs font-medium uppercase tracking-[.08em] text-lime">Demos</h2>
          <ul className="grid gap-2 text-sm">
            {demos.map((d) => (
              <li key={d.id}>
                <Link href={`/${d.id}`} className="text-white/90 hover:text-lime">
                  {d.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className="mb-3 font-mono text-xs font-medium uppercase tracking-[.08em] text-lime">Resources</h2>
          <ul className="grid gap-2 text-sm">
            {resources.map((r) => (
              <li key={r.href}>
                <a href={r.href} target="_blank" rel="noopener noreferrer" className="text-white/90 hover:text-lime">
                  {r.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto max-w-site px-6 py-5 text-xs text-[#9a9d93]">
          Built by the team behind Brainfish. Webcrawl is MIT-licensed.
        </p>
      </div>
    </footer>
  );
}
