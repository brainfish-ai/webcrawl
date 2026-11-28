import { ImageResponse } from "next/og";
import type { BlogFigureKind } from "./posts";

export const OG_SIZE = { width: 1200, height: 630 } as const;
export const OG_CONTENT_TYPE = "image/png";

const INK = "#11120f";
const INK_2 = "#53564e";
const BG = "#fcfcf9";
const LINE = "#e5e4dc";
const ISO_LINE = "#686c63";
const ISO_DIM = "#c9cac2";
const HI = "#4d7c0f";
const HI_SOFT = "#effbd6";
const CARD = "#ffffff";

/** Old Safari UA so Google Fonts returns TTF/OTF (Satori does not support WOFF2). */
const FONT_UA =
  "Mozilla/5.0 (Macintosh; U; Intel Mac OS X 10_6_8; de-at) AppleWebKit/533.21.1 (KHTML, like Gecko) Version/5.0.5 Safari/533.21.1";

async function loadGoogleFont(family: string, weight: number): Promise<ArrayBuffer> {
  const css = await fetch(
    `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family)}:wght@${weight}&display=swap`,
    { headers: { "User-Agent": FONT_UA } }
  ).then((r) => r.text());
  const match = css.match(/src: url\(([^)]+)\) format\('(opentype|truetype)'\)/);
  if (!match?.[1]) throw new Error(`Could not resolve TTF/OTF for ${family} ${weight}`);
  return fetch(match[1]).then((r) => r.arrayBuffer());
}

/** Prefer Geist woff from jsDelivr; fall back to Inter TTF on Google Fonts. */
async function loadSansFont(): Promise<{ name: string; data: ArrayBuffer }> {
  try {
    const data = await fetch(
      "https://cdn.jsdelivr.net/fontsource/fonts/geist-sans@5.2.5/latin-600-normal.woff"
    ).then((r) => {
      if (!r.ok) throw new Error(`Geist fetch failed: ${r.status}`);
      return r.arrayBuffer();
    });
    return { name: "Geist", data };
  } catch {
    const data = await loadGoogleFont("Inter", 600);
    return { name: "Inter", data };
  }
}

function OgFigure({ kind }: { kind: BlogFigureKind }) {
  const s = { strokeWidth: 1.6, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  if (kind === "versus") {
    return (
      <svg width="260" height="220" viewBox="0 0 130 110">
        <path d="M10 66 L42 82 L74 66 L42 50 Z" fill={BG} stroke={ISO_LINE} {...s} />
        <path d="M10 38 L42 54 L74 38 L42 22 Z" fill={HI_SOFT} stroke={HI} {...s} />
        <path d="M10 38 L10 66 M74 38 L74 66 M42 54 L42 82" fill="none" stroke={HI} {...s} />
        <path d="M62 56 L90 70 L118 56 L90 42 Z" fill={CARD} stroke={ISO_LINE} {...s} />
        <path d="M62 56 L62 74 L90 88 L118 74 L118 56" fill={CARD} stroke={ISO_LINE} {...s} />
      </svg>
    );
  }
  if (kind === "pipeline") {
    return (
      <svg width="260" height="220" viewBox="0 0 140 110">
        <path d="M8 62 L32 74 L56 62 L32 50 Z" fill={CARD} stroke={ISO_LINE} {...s} />
        <path d="M46 48 L70 60 L94 48 L70 36 Z" fill={CARD} stroke={ISO_LINE} {...s} />
        <path d="M84 34 L108 46 L132 34 L108 22 Z" fill={HI_SOFT} stroke={HI} {...s} />
        <path d="M56 56 L64 52 M94 42 L102 38" fill="none" stroke={ISO_DIM} strokeDasharray="3 3" {...s} />
      </svg>
    );
  }
  if (kind === "doc") {
    return (
      <svg width="260" height="220" viewBox="0 0 130 110">
        <path d="M18 72 L65 95 L112 72 L65 49 Z" fill={CARD} stroke={ISO_DIM} {...s} />
        <path d="M24 44 L65 64 L106 44 L65 24 Z" fill={HI_SOFT} stroke={HI} {...s} />
        <path d="M44 42 L68 54 M52 36 L72 46" fill="none" stroke={HI} {...s} />
      </svg>
    );
  }
  if (kind === "shield") {
    return (
      <svg width="260" height="220" viewBox="0 0 130 110">
        <path d="M16 64 L65 88 L114 64 L65 40 Z" fill={CARD} stroke={ISO_LINE} {...s} />
        <path d="M32 48 L65 64 L98 48 L65 32 Z" fill={HI_SOFT} stroke={HI} {...s} />
        <path d="M54 47 L63 52 L77 41" fill="none" stroke={HI} {...s} />
      </svg>
    );
  }
  if (kind === "race") {
    return (
      <svg width="260" height="220" viewBox="0 0 140 110">
        <path d="M10 68 L70 96 L130 68 L70 40 Z" fill={CARD} stroke={ISO_DIM} {...s} />
        <path d="M74 44 L106 60 L124 51 L92 35 Z" fill={HI_SOFT} stroke={HI} {...s} />
        <path d="M42 64 L74 80 L92 71 L60 55 Z" fill={CARD} stroke={ISO_LINE} {...s} />
      </svg>
    );
  }
  return (
    <svg width="260" height="220" viewBox="0 0 130 110">
      <path d="M24 72 L65 92 L106 72 L65 52 Z" fill={CARD} stroke={ISO_LINE} {...s} />
      <path d="M24 54 L65 74 L106 54 L65 34 Z" fill={CARD} stroke={ISO_DIM} {...s} />
      <path d="M34 32 L75 52 L116 32 L75 12 Z" fill={HI_SOFT} stroke={HI} {...s} />
    </svg>
  );
}

/** Shared brand OG card: title, Webcrawl wordmark, and per-post isometric figure. */
export async function blogOgImage(opts: {
  title: string;
  eyebrow?: string;
  figure?: BlogFigureKind;
  footerLeft?: string;
  footerRight?: string;
}): Promise<ImageResponse> {
  const [display, sans] = await Promise.all([loadGoogleFont("Fraunces", 500), loadSansFont()]);
  const sansName = sans.name;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          backgroundColor: BG,
          backgroundImage:
            "linear-gradient(#e2ddd5 1px, transparent 1px), linear-gradient(90deg, #e2ddd5 1px, transparent 1px)",
          backgroundSize: "72px 72px",
          color: INK,
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "linear-gradient(180deg, rgba(251,250,248,0.55) 0%, rgba(251,250,248,0.92) 55%, #fbfaf8 100%)",
          }}
        />

        <div style={{ display: "flex", alignItems: "center", gap: 16, position: "relative" }}>
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: 14,
              backgroundColor: CARD,
              border: `1px solid ${LINE}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {/* Simplified lift mark: stacked plates with violet top */}
            <svg width="30" height="30" viewBox="0 0 40 40">
              <path
                d="M8 26 L20 32 L32 26 L20 20 Z"
                fill={BG}
                stroke="#4a4460"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              <path
                d="M8 20 L20 26 L32 20 L20 14 Z"
                fill={BG}
                stroke="#c4bdd0"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
              <path
                d="M8 12 L20 18 L32 12 L20 6 Z"
                fill={HI_SOFT}
                stroke={HI}
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <div
              style={{
                fontFamily: sansName,
                fontSize: 28,
                fontWeight: 600,
                letterSpacing: "-0.04em",
                color: INK,
              }}
            >
              Webcrawl
            </div>
            <div
              style={{
                fontFamily: sansName,
                fontSize: 18,
                color: INK_2,
                letterSpacing: "-0.01em",
              }}
            >
              {opts.eyebrow ?? "webcrawl.app/blog"}
            </div>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 32,
            position: "relative",
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 24,
              maxWidth: 760,
            }}
          >
            <div
              style={{
                width: 56,
                height: 4,
                backgroundColor: HI,
                borderRadius: 999,
              }}
            />
            <div
              style={{
                fontFamily: "Fraunces",
                fontSize: opts.title.length > 90 ? 48 : opts.title.length > 60 ? 54 : 62,
                fontWeight: 500,
                letterSpacing: "-0.035em",
                lineHeight: 1.08,
                color: INK,
              }}
            >
              {opts.title}
            </div>
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 260,
              height: 220,
              flexShrink: 0,
            }}
          >
            <OgFigure kind={opts.figure ?? "stack"} />
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            position: "relative",
          }}
        >
          <div
            style={{
              fontFamily: sansName,
              fontSize: 22,
              color: INK_2,
              letterSpacing: "-0.02em",
            }}
          >
            {opts.footerLeft ?? "Live web data for agents"}
          </div>
          <div
            style={{
              fontFamily: sansName,
              fontSize: 22,
              fontWeight: 600,
              color: HI,
              letterSpacing: "-0.02em",
            }}
          >
            {opts.footerRight ?? "webcrawl.app/blog"}
          </div>
        </div>
      </div>
    ),
    {
      ...OG_SIZE,
      fonts: [
        { name: "Fraunces", data: display, style: "normal", weight: 500 },
        { name: sansName, data: sans.data, style: "normal", weight: 600 },
      ],
    }
  );
}

/** Compare / alternatives OG cards with the same brand sheet and isometric plate mark. */
export async function compareOgImage(opts: {
  title: string;
  eyebrow: string;
  pathLabel: string;
}): Promise<ImageResponse> {
  return blogOgImage({
    title: opts.title,
    eyebrow: opts.eyebrow,
    footerLeft: "Open-source web access for agents",
    footerRight: opts.pathLabel,
  });
}
