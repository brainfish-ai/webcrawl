import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "WebCrawl — Brainfish Search, Scrape, Crawl & AI Extraction Platform",
  description:
    "Sub-millisecond search, anti-bot web scraping, full-site crawling, and structured extraction with 1,000 free monthly credits and shared L3 Supabase Postgres URL cache.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link
          rel="stylesheet"
          href="https://api.fontshare.com/v2/css?f[]=satoshi@400,500,700&display=swap"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&display=swap"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
