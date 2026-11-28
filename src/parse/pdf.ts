/**
 * Re-export webcrawl PDF parser with explicit pdf-inspector import
 * so Next.js can trace the native dependency for Vercel deployment.
 */
import "@firecrawl/pdf-inspector";
export * from "webcrawl/parse/pdf.js";
