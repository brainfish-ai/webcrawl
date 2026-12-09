'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { Wordmark } from './Logo';
import { demos } from '@/lib/demos';

export function Header() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [pathname]);

  return (
    <header className="sticky top-0 z-30 px-4 pt-3">
      <div className="mx-auto flex h-[52px] max-w-site items-center gap-6 rounded-[14px] border border-line bg-white/[.86] pl-4 pr-2 shadow-nav backdrop-blur-[14px] backdrop-saturate-150">
        <Link href="/" className="flex shrink-0 items-center gap-2" aria-label="Webcrawl Collections demos home">
          <Wordmark />
          <span className="hidden font-mono text-xs text-ink-3 sm:inline">/ collections</span>
        </Link>

        <nav className="hidden items-center gap-1 text-sm text-ink-2 lg:flex" aria-label="Demos">
          {demos.map((d) => {
            const active = pathname === `/${d.id}`;
            return (
              <Link
                key={d.id}
                href={`/${d.id}`}
                aria-current={active ? 'page' : undefined}
                className={`rounded-lg px-2.5 py-1.5 transition-colors hover:bg-sunk hover:text-ink ${
                  active ? 'bg-sunk text-ink' : ''
                }`}
              >
                {d.short}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-3 text-sm text-ink-2">
          <a
            href="https://github.com/brainfish-ai/webcrawl"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden hover:text-ink sm:inline"
          >
            GitHub
          </a>
          <a
            href="https://webcrawl.app/docs"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden hover:text-ink sm:inline"
          >
            Docs
          </a>
          <a href="https://webcrawl.app" target="_blank" rel="noopener noreferrer" className="btn btn-ink btn-sm">
            Get API key
          </a>
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-card text-ink transition-colors hover:bg-sunk lg:hidden"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? 'Close menu' : 'Open menu'}
          >
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {open && (
        <div
          id="mobile-nav"
          className="mx-auto mt-2 max-w-site rounded-[14px] border border-line bg-white/[.96] p-2.5 shadow-pop backdrop-blur-[14px] lg:hidden"
        >
          <nav className="grid gap-0.5" aria-label="Demos">
            {demos.map((d) => (
              <Link
                key={d.id}
                href={`/${d.id}`}
                className="rounded-[10px] px-3 py-3 text-[15px] font-medium text-ink hover:bg-sunk"
              >
                {d.title}
              </Link>
            ))}
          </nav>
          <div className="mt-2 flex gap-4 border-t border-line px-3 pb-1 pt-3 text-sm text-ink-2">
            <a href="https://github.com/brainfish-ai/webcrawl" target="_blank" rel="noopener noreferrer">
              GitHub
            </a>
            <a href="https://webcrawl.app/docs" target="_blank" rel="noopener noreferrer">
              Docs
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
