import Link from 'next/link';
import { IsoScene } from '@/components/iso/IsoScene';
import { emptyScene } from '@/components/iso/scenes';

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-site flex-col items-center px-4 py-24 text-center">
      <div className="w-32">
        <IsoScene shapes={emptyScene()} />
      </div>
      <p className="eyebrow mt-8">404</p>
      <h1 className="display mt-2 text-4xl">Nothing indexed here.</h1>
      <p className="mt-3 text-ink-2">That page isn’t part of these demos.</p>
      <Link href="/" className="btn btn-primary mt-6">
        Back to the demos
      </Link>
    </div>
  );
}
