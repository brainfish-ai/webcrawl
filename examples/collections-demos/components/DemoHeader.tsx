import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { IsoScene } from './iso/IsoScene';
import { demoScenes, type DemoId } from './iso/scenes';
import { getDemo } from '@/lib/demos';

export function DemoHeader({ id }: { id: DemoId }) {
  const demo = getDemo(id);
  const scene = demoScenes[id]();

  return (
    <div className="mx-auto max-w-site px-4 pt-10 sm:px-6">
      <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-ink-3 hover:text-ink">
        <ArrowLeft className="h-3.5 w-3.5" />
        All demos
      </Link>

      <div className="iso-hover mt-4 grid overflow-hidden rounded-2xl border border-line bg-card md:grid-cols-[1.25fr_1fr]">
        <div className="flex flex-col justify-center p-6 sm:p-10">
          <p className="eyebrow">{demo.fig}</p>
          <h1 className="display mt-3 text-[clamp(32px,4.4vw,48px)]">{demo.title}</h1>
          <p className="mt-4 max-w-[52ch] text-[17px] text-ink-2">{demo.description}</p>
          <div className="mt-6 flex flex-wrap gap-2">
            {demo.apis.map((api) => (
              <span key={api} className="chip">
                {api}
              </span>
            ))}
          </div>
        </div>
        <div className="stage grid min-h-[220px] place-items-center border-t border-line p-8 md:border-l md:border-t-0">
          <IsoScene shapes={scene} className="max-h-[230px] max-w-[300px]" />
        </div>
      </div>
    </div>
  );
}
