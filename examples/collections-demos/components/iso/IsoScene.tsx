import type { CSSProperties } from 'react';
import { linePath, project, slab, topLine, topTick, type SlabGeom, type Vec3 } from './geometry';

export interface SlabShape extends SlabGeom {
  kind: 'slab';
  hi?: boolean;
  fill?: boolean;
  ghost?: boolean;
  /** Fractions along v for text rows drawn on the top face. */
  lines?: number[];
  /** Index of a row in `lines` drawn in the highlight colour. */
  hiLine?: number;
  ticks?: Array<[cu: number, cv: number]>;
  /** Stagger index and hover lift in px, mirroring the site's .iso-part. */
  i?: number;
  lift?: number;
}

export interface LineShape {
  kind: 'line';
  pts: Vec3[];
  style?: 'guide' | 'beam' | 'ink';
}

export interface DotShape {
  kind: 'dot';
  at: Vec3;
  r?: number;
}

export type Shape = SlabShape | LineShape | DotShape;

export type IsoState = 'idle' | 'busy' | 'error';

interface IsoSceneProps {
  shapes: Shape[];
  pad?: number;
  state?: IsoState;
  className?: string;
  title?: string;
}

function bounds(shapes: Shape[]) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const add = ([x, y]: [number, number]) => {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  };
  for (const s of shapes) {
    if (s.kind === 'slab') slab(s).pts.forEach(add);
    else if (s.kind === 'line') s.pts.map(project).forEach(add);
    else add(project(s.at));
  }
  return { minX, minY, w: maxX - minX, h: maxY - minY };
}

function Slab({ s }: { s: SlabShape }) {
  const g = slab(s);
  const cls = ['iso-part', s.hi && 'is-hi', s.fill && 'is-fill', s.ghost && 'iso-ghost'].filter(Boolean).join(' ');
  const style = { '--i': s.i ?? 0, '--lift': `${s.lift ?? 0}px` } as CSSProperties;
  return (
    <g className={cls} style={style}>
      <path d={g.sil} className="iso-sil" />
      <path d={g.crease} className="iso-crease" />
      {g.edge && <path d={g.edge} className="iso-crease" />}
      {s.lines?.map((t, k) => (
        <path
          key={k}
          d={topLine(s, t, s.ticks ? 0.38 : 0.2, k % 2 ? 0.66 : 0.8)}
          className={s.hiLine === undefined || s.hiLine === k ? 'iso-text' : 'iso-text-dim'}
        />
      ))}
      {s.ticks?.map(([cu, cv], k) => (
        <path key={`t${k}`} d={topTick(s, cu, cv, Math.min(s.w, s.d) * 0.08)} className="iso-text" />
      ))}
    </g>
  );
}

export function IsoScene({ shapes, pad = 6, state = 'idle', className = '', title }: IsoSceneProps) {
  const b = bounds(shapes);
  const viewBox = [b.minX - pad, b.minY - pad, b.w + pad * 2, b.h + pad * 2].map((n) => n.toFixed(1)).join(' ');
  const stateCls = state === 'busy' ? 'is-busy' : state === 'error' ? 'is-error' : '';

  return (
    <svg
      viewBox={viewBox}
      className={`iso ${stateCls} ${className}`}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      preserveAspectRatio="xMidYMid meet"
    >
      {shapes.map((s, k) => {
        if (s.kind === 'slab') return <Slab key={k} s={s} />;
        if (s.kind === 'line') {
          const cls = s.style === 'beam' ? 'iso-beam' : s.style === 'ink' ? 'iso-ink' : 'iso-guide';
          return <path key={k} d={linePath(s.pts.map(project))} className={cls} />;
        }
        const [x, y] = project(s.at);
        return <circle key={k} cx={x} cy={y} r={s.r ?? 2.2} className="iso-dot" />;
      })}
    </svg>
  );
}
