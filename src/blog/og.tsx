import { ImageResponse } from "next/og";

export const OG_SIZE = { width: 1200, height: 630 } as const;
export const OG_CONTENT_TYPE = "image/png";

const INK = "#1b1631";
const INK_2 = "#4a4460";
const BG = "#fbfaf8";
const LINE = "#e2ddd5";
const VIOLET = "#6236e8";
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

/** Shared brand OG card: title, Webcrawl wordmark, webcrawl.app/blog. No Vercel marks. */
export async function blogOgImage(opts: {
  title: string;
  eyebrow?: string;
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
                fill="#f1ecff"
                stroke={VIOLET}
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
            flexDirection: "column",
            gap: 24,
            position: "relative",
            maxWidth: 980,
          }}
        >
          <div
            style={{
              width: 56,
              height: 4,
              backgroundColor: VIOLET,
              borderRadius: 999,
            }}
          />
          <div
            style={{
              fontFamily: "Fraunces",
              fontSize: opts.title.length > 90 ? 52 : opts.title.length > 60 ? 58 : 66,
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
              color: VIOLET,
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
