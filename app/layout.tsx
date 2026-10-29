import type { Metadata, Viewport } from "next";
import { Fraunces, Geist, Geist_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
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
  metadataBase: new URL("https://webcrawl.app"),
  title: "Webcrawl: live web data for your AI, in one API",
  description:
    "Search shopping, flights, hotels, homes, local businesses and news, or turn any page into clean markdown. One API, 1,000 free credits a month, no card.",
  openGraph: {
    title: "Webcrawl: live web data for your AI",
    description:
      "Prices, fares, stays, listings and clean page content from one API. Try it without signing up.",
    url: "https://webcrawl.app",
    siteName: "Webcrawl",
    type: "website",
  },
  twitter: { card: "summary_large_image", title: "Webcrawl: live web data for your AI" },
};

export const viewport: Viewport = {
  themeColor: "#fbfaf8",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${geist.variable} ${geistMono.variable}`}
    >
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
