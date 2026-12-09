import type { ReactNode } from 'react';
import { Card, CardHeader } from './Card';
import { CodeBlock } from './CodeBlock';

interface BuildItProps {
  description: ReactNode;
  code: string;
  label?: string;
  apis: string[];
}

export function BuildIt({ description, code, label = 'TypeScript', apis }: BuildItProps) {
  return (
    <Card>
      <CardHeader eyebrow="Build it yourself" title="The calls behind this demo" description={description} />
      <div className="grid gap-4 p-6">
        <CodeBlock code={code} label={label} />
        <p className="text-sm text-ink-3">
          <span className="font-semibold text-ink-2">APIs used:</span> {apis.join(', ')}.{' '}
          <a href="https://webcrawl.app/docs" target="_blank" rel="noopener noreferrer" className="link">
            Read the docs
          </a>
        </p>
      </div>
    </Card>
  );
}

export function DemoBody({ children }: { children: ReactNode }) {
  return <div className="mx-auto grid max-w-site gap-6 px-4 pt-6 sm:px-6">{children}</div>;
}
