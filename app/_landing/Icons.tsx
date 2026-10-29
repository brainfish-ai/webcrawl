"use client";

import type { Icon } from "@phosphor-icons/react";
import {
  AirplaneTilt,
  Bed,
  BookOpenText,
  Buildings,
  Code,
  Globe,
  GraduationCap,
  House,
  Newspaper,
  ShieldWarning,
  ShoppingBag,
  Storefront,
  TreeStructure,
} from "@phosphor-icons/react/dist/ssr";
import { useState } from "react";
import { proxiedImage } from "../../src/image-url.js";

/** One Phosphor icon per search category / use case. */
export const CATEGORY_ICON: Record<string, Icon> = {
  shopping: ShoppingBag,
  flights: AirplaneTilt,
  hotels: Bed,
  "real-estate": House,
  business: Storefront,
  security: ShieldWarning,
  news: Newspaper,
  academic: GraduationCap,
  tech: Code,
  general: Globe,
  scrape: BookOpenText,
  map: TreeStructure,
  company: Buildings,
};

export function CategoryIcon({ id, size = 16 }: { id: string; size?: number }) {
  const I = CATEGORY_ICON[id] ?? Globe;
  return <I size={size} weight="regular" aria-hidden="true" />;
}

const host = (s: string) => {
  try {
    return new URL(s.includes("://") ? s : `https://${s}`).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
};

/**
 * Site favicon via Google's s2 service, served through our `/img` proxy so the
 * browser only talks to our origin. Falls back to a Phosphor globe.
 */
export function Favicon({ src, size = 14 }: { src: string; size?: number }) {
  const h = host(src);
  const [failed, setFailed] = useState(false);
  if (!h || failed) {return <Globe className="fav" size={size} aria-hidden="true" />;}
  return (
    <img
      className="fav"
      src={proxiedImage(`https://www.google.com/s2/favicons?domain=${encodeURIComponent(h)}&sz=64`)}
      width={size}
      height={size}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  );
}

/** Result photo with a quiet fallback (the object keeps its drawn illustration). */
export function Photo({
  src,
  alt,
  className,
  fallback,
}: {
  src?: string;
  alt: string;
  className?: string;
  fallback: React.ReactNode;
}) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {return <>{fallback}</>;}
  return (
    <img
      className={className}
      src={proxiedImage(src)}
      alt={alt}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  );
}
