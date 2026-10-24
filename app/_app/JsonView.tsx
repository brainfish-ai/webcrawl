"use client";

import { CaretRight } from "@phosphor-icons/react/dist/ssr";
import { useState } from "react";

type Value = unknown;

/** Objects and arrays deeper than this start folded. */
const DEFAULT_DEPTH = 3;

/**
 * Readable JSON: coloured tokens, foldable objects and arrays, item counts on
 * folded nodes, and long strings that wrap under their own indent.
 */
export function JsonView({ value }: { value: Value }) {
  // Remount the tree with a new default depth for "expand all" / "collapse all".
  const [depth, setDepth] = useState(DEFAULT_DEPTH);
  const [gen, setGen] = useState(0);
  const set = (d: number) => {
    setDepth(d);
    setGen((g) => g + 1);
  };
  return (
    <div className="jv">
      <div className="jv-tools">
        <button type="button" className="jv-tool" onClick={() => set(Infinity)}>
          Expand all
        </button>
        <button type="button" className="jv-tool" onClick={() => set(1)}>
          Collapse all
        </button>
      </div>
      <div className="jv-tree" key={gen} role="tree" aria-label="JSON response">
        <Node value={value} depth={0} openDepth={depth} last />
      </div>
    </div>
  );
}

function Node({ name, value, depth, openDepth, last }: { name?: string | number; value: Value; depth: number; openDepth: number; last: boolean }) {
  const isArr = Array.isArray(value);
  const isObj = value !== null && typeof value === "object";
  const [open, setOpen] = useState(depth < openDepth);
  const comma = last ? null : <span className="jv-p">,</span>;
  const label =
    name === undefined ? null : typeof name === "number" ? null : (
      <>
        <span className="jv-k">&quot;{name}&quot;</span>
        <span className="jv-p">: </span>
      </>
    );

  if (!isObj) {
    return (
      <div className="jv-line" role="treeitem">
        {label}
        <Scalar value={value} />
        {comma}
      </div>
    );
  }

  const entries: Array<[string | number, Value]> = isArr ? (value as Value[]).map((v, i) => [i, v]) : Object.entries(value as Record<string, Value>);
  const [o, c] = isArr ? ["[", "]"] : ["{", "}"];

  if (!entries.length) {
    return (
      <div className="jv-line" role="treeitem">
        {label}
        <span className="jv-p">
          {o}
          {c}
        </span>
        {comma}
      </div>
    );
  }

  const count = `${entries.length} ${isArr ? (entries.length === 1 ? "item" : "items") : entries.length === 1 ? "key" : "keys"}`;

  return (
    <div className="jv-node" role="treeitem" aria-expanded={open}>
      <button type="button" className="jv-line jv-toggle" onClick={() => setOpen(!open)} aria-label={`${open ? "Fold" : "Unfold"} ${name ?? "root"}, ${count}`}>
        <CaretRight size={10} weight="bold" className="jv-caret" aria-hidden="true" />
        {label}
        <span className="jv-p">{o}</span>
        {!open && (
          <>
            <span className="jv-more">{count}</span>
            <span className="jv-p">{c}</span>
            {comma}
          </>
        )}
      </button>
      {open && (
        <>
          <div className="jv-kids" role="group">
            {entries.map(([k, v], i) => (
              <Node key={k} name={k} value={v} depth={depth + 1} openDepth={openDepth} last={i === entries.length - 1} />
            ))}
          </div>
          <div className="jv-line">
            <span className="jv-p">{c}</span>
            {comma}
          </div>
        </>
      )}
    </div>
  );
}

function Scalar({ value }: { value: Value }) {
  if (value === null) return <span className="jv-null">null</span>;
  switch (typeof value) {
    case "string":
      return /^https?:\/\//.test(value) ? (
        <a className="jv-s" href={value} target="_blank" rel="noreferrer nofollow">
          &quot;{value}&quot;
        </a>
      ) : (
        <span className="jv-s">&quot;{value}&quot;</span>
      );
    case "number":
      return <span className="jv-n">{value}</span>;
    case "boolean":
      return <span className="jv-b">{String(value)}</span>;
    default:
      return <span className="jv-null">{String(value)}</span>;
  }
}
