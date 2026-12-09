import type { ReactNode } from 'react';

interface CardProps {
  children: ReactNode;
  className?: string;
  as?: 'div' | 'section';
}

export function Card({ children, className = '', as: Tag = 'section' }: CardProps) {
  return <Tag className={`rounded-2xl border border-line bg-card ${className}`}>{children}</Tag>;
}

interface CardHeaderProps {
  eyebrow?: string;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
}

export function CardHeader({ eyebrow, title, description, action }: CardHeaderProps) {
  return (
    <div className="flex flex-col gap-3 border-b border-line px-6 py-5 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow && <p className="eyebrow mb-1.5">{eyebrow}</p>}
        <h2 className="text-lg">{title}</h2>
        {description && <p className="mt-1 max-w-[62ch] text-sm text-ink-2">{description}</p>}
      </div>
      {action}
    </div>
  );
}
