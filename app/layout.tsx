import type { Metadata, Viewport } from "next";
import { Fraunces, Geist, Geist_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { HOME_DESCRIPTION, HOME_TITLE, SITE_URL } from "../src/seo/site";
import MotorprintTracker from "./_analytics/MotorprintTracker";
import WebMcpRegistrar from "./_analytics/WebMcpRegistrar";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
  axes: ["opsz", "SOFT"],
});
const geist = Geist({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: HOME_TITLE,
    template: "%s | Webcrawl",
  },
  description: HOME_DESCRIPTION,
  alternates: {
    types: {
      "application/rss+xml": "https://webcrawl.app/rss.xml",
    },
  },
  openGraph: {
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
    url: SITE_URL,
    siteName: "Webcrawl",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
  },
};

export const viewport: Viewport = {
  themeColor: "#fcfcf9",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${geist.variable} ${geistMono.variable}`}
    >
      <head>
        <link
          rel="alternate"
          type="application/rss+xml"
          title="Webcrawl Blog"
          href="https://webcrawl.app/rss.xml"
        />
      </head>
      <body>
        {children}
        <Analytics />
        <MotorprintTracker />
        <WebMcpRegistrar />
      </body>
    </html>
  );
}
