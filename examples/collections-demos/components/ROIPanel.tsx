'use client';

import { useId, useState } from 'react';
import { Card, CardHeader } from './Card';

interface ROIPanelProps {
  workflow: {
    manual: { title: string; steps: string[] };
    automated: { title: string; capabilities: string[] };
    impact: { title: string; benefits: string[] };
  };
  calculator: {
    timeSavingsDescription: string;
  };
}

function Column({ no, title, items }: { no: string; title: string; items: string[] }) {
  return (
    <div className="bg-card p-6">
      <p className="fig-no">{no}</p>
      <h3 className="mt-3 text-[15px] tracking-[-0.01em]">{title}</h3>
      <ul className="mt-3 grid gap-2 text-sm text-ink-2">
        {items.map((item) => (
          <li key={item} className="flex gap-2.5">
            <span className="mt-[0.7em] h-[1.5px] w-2.5 shrink-0 bg-olive" aria-hidden="true" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function NumberField({
  label,
  value,
  onChange,
  prefix,
  suffix,
  max,
  step,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  prefix?: string;
  suffix?: string;
  max?: number;
  step: number;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
      </label>
      <div className="relative">
        {prefix && (
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-ink-3">
            {prefix}
          </span>
        )}
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min={0}
          max={max}
          step={step}
          value={value || ''}
          placeholder="0"
          onChange={(e) => {
            const n = e.target.value === '' ? 0 : Number(e.target.value);
            onChange(Number.isFinite(n) ? Math.min(Math.max(n, 0), max ?? Infinity) : 0);
          }}
          className={`field font-mono ${prefix ? 'pl-7' : ''} ${suffix ? 'pr-10' : ''}`}
        />
        {suffix && (
          <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm text-ink-3">
            {suffix}
          </span>
        )}
      </div>
    </div>
  );
}

const money = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;

export function ROIPanel({ workflow, calculator }: ROIPanelProps) {
  const [hoursPerWeek, setHoursPerWeek] = useState(0);
  const [hourlyRate, setHourlyRate] = useState(0);
  const [timeSavedPercent, setTimeSavedPercent] = useState(0);

  const weeklyHours = (hoursPerWeek * timeSavedPercent) / 100;
  const monthly = weeklyHours * hourlyRate * 4;
  const yearly = monthly * 12;
  const hasEstimate = weeklyHours > 0 && hourlyRate > 0;

  return (
    <Card>
      <CardHeader
        eyebrow="Business case"
        title="Where the time goes, and what changes"
        description="The figures below come only from what you enter. Nothing is assumed."
      />

      <div className="grid gap-px bg-line md:grid-cols-3">
        <Column no="01 · Today" title={workflow.manual.title} items={workflow.manual.steps} />
        <Column no="02 · With Webcrawl" title={workflow.automated.title} items={workflow.automated.capabilities} />
        <Column no="03 · Outcome" title={workflow.impact.title} items={workflow.impact.benefits} />
      </div>

      <div className="border-t border-line p-6">
        <h3 className="text-[15px]">Estimate it for your team</h3>
        <p className="mt-1 max-w-[70ch] text-sm text-ink-2">{calculator.timeSavingsDescription}</p>

        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <NumberField label="Hours per week on this today" value={hoursPerWeek} onChange={setHoursPerWeek} step={0.5} suffix="h" />
          <NumberField
            label="Share of that you expect to save"
            value={timeSavedPercent}
            onChange={setTimeSavedPercent}
            step={5}
            max={100}
            suffix="%"
          />
          <NumberField label="Loaded hourly cost" value={hourlyRate} onChange={setHourlyRate} step={1} prefix="$" />
        </div>

        <div className="mt-5" aria-live="polite">
          {hasEstimate ? (
            <dl className="grid grid-cols-1 overflow-hidden rounded-xl border border-line sm:grid-cols-3">
              {[
                ['Hours a week', `${weeklyHours.toFixed(1)}h`],
                ['Per month', money(monthly)],
                ['Per year', money(yearly)],
              ].map(([k, v], i) => (
                <div
                  key={k}
                  className={`bg-lime-soft/60 px-5 py-4 ${i ? 'border-t border-line sm:border-l sm:border-t-0' : ''}`}
                >
                  <dt className="fig-no">{k} · your estimate</dt>
                  <dd className="mt-1 font-sans text-[28px] font-semibold tracking-[-0.03em]">{v}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="rounded-xl border border-dashed border-line-strong bg-paper px-5 py-4 text-sm text-ink-3">
              Enter your hours, the share you expect to save and your hourly cost to see an estimate.
            </p>
          )}
        </div>
      </div>
    </Card>
  );
}
