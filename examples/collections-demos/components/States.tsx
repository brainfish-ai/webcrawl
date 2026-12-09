import type { ReactNode } from 'react';
import { IsoScene } from './iso/IsoScene';
import { emptyScene, errorScene, loadingScene, setupScene } from './iso/scenes';

interface StateProps {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}

function StateFrame({
  art,
  title,
  children,
  action,
  tone = 'default',
  role,
}: StateProps & { art: ReactNode; tone?: 'default' | 'error'; role?: 'status' | 'alert' }) {
  return (
    <div
      role={role}
      className={`flex flex-col items-center gap-5 rounded-xl border px-6 py-8 text-center sm:flex-row sm:text-left ${
        tone === 'error' ? 'border-[#f3c9c2] bg-danger-soft' : 'border-dashed border-line-strong bg-paper'
      }`}
    >
      <div className="w-24 shrink-0 sm:w-28">{art}</div>
      <div className="min-w-0">
        <p className={`font-semibold ${tone === 'error' ? 'text-danger' : 'text-ink'}`}>{title}</p>
        {children && <div className="mt-1 text-sm text-ink-2">{children}</div>}
        {action && <div className="mt-3">{action}</div>}
      </div>
    </div>
  );
}

export function EmptyState(props: StateProps) {
  return <StateFrame {...props} art={<IsoScene shapes={emptyScene()} />} />;
}

export function SetupState(props: StateProps) {
  return <StateFrame {...props} art={<IsoScene shapes={setupScene()} />} />;
}

export function ErrorState(props: StateProps) {
  return <StateFrame {...props} tone="error" role="alert" art={<IsoScene shapes={errorScene()} state="error" />} />;
}

export function LoadingState({ title, children }: StateProps) {
  return (
    <div role="status" aria-live="polite" className="rounded-xl border border-line bg-paper p-5">
      <div className="flex items-center gap-5">
        <div className="w-20 shrink-0">
          <IsoScene shapes={loadingScene()} state="busy" />
        </div>
        <div>
          <p className="font-semibold">{title}</p>
          {children && <p className="mt-1 text-sm text-ink-2">{children}</p>}
        </div>
      </div>
      <div className="mt-5 grid gap-3" aria-hidden="true">
        {[0, 1].map((k) => (
          <div key={k} className="rounded-lg border border-line bg-card p-4">
            <div className="skeleton h-3.5 w-2/5" />
            <div className="skeleton mt-3 h-3 w-full" />
            <div className="skeleton mt-2 h-3 w-4/5" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** A 503 from our API routes means the collection ID env var is unset. */
export function isSetupError(status: number | null) {
  return status === 503;
}
