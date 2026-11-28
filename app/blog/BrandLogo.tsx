import type { CSSProperties } from "react";
import { resolveBrand } from "../../src/blog/brands";
import { LogoMark } from "../_landing/Logo";

export function BrandLogo({
  brand,
  size = 18,
  showName = false,
  className,
}: {
  brand: string;
  size?: number;
  showName?: boolean;
  className?: string;
}) {
  const def = resolveBrand(brand);
  if (!def) return null;

  const brandHex = def.icon ? `#${def.icon.hex}` : def.accent ?? "#4d7c0f";
  const style = { "--brand-color": brandHex } as CSSProperties;

  let mark: React.ReactNode;
  if (def.key === "webcrawl") {
    mark = <LogoMark id="lift" size={size} />;
  } else if (def.logo) {
    mark = (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={def.logo}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        className="blog-brand-img"
        aria-hidden="true"
      />
    );
  } else if (def.icon) {
    mark = (
      <svg
        viewBox="0 0 24 24"
        width={size}
        height={size}
        fill={brandHex}
        aria-hidden="true"
        focusable="false"
      >
        <path d={def.icon.path} />
      </svg>
    );
  } else {
    mark = (
      <span className="blog-brand-mono" aria-hidden="true">
        {def.monogram ?? def.name.slice(0, 2).toUpperCase()}
      </span>
    );
  }

  return (
    <span
      className={["blog-brand", showName ? "has-name" : "", className].filter(Boolean).join(" ")}
      style={style}
      title={def.name}
      aria-label={showName ? undefined : def.name}
      role={showName ? undefined : "img"}
    >
      <span className="blog-brand-mark">{mark}</span>
      {showName && <span className="blog-brand-name">{def.name}</span>}
    </span>
  );
}

export function BrandStrip({ keys }: { keys: readonly string[] }) {
  const valid = keys.map((k) => resolveBrand(k)).filter((b): b is NonNullable<typeof b> => Boolean(b));
  if (!valid.length) return null;
  return (
    <div className="blog-brand-strip" role="list" aria-label="Tools mentioned in this article">
      {valid.map((b) => (
        <a
          key={b.key}
          href={b.url}
          target="_blank"
          rel="noopener noreferrer"
          role="listitem"
          className="blog-brand-pill"
        >
          <BrandLogo brand={b.key} size={16} showName />
        </a>
      ))}
    </div>
  );
}
