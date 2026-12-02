/**
 * Short paste prompts for coding agents.
 * Only reference capabilities that exist in the hosted product / MCP surface.
 * Do not claim JS rendering, anti-bot bypass, or local search.
 */

import { GITHUB_ENGINE, MCP_URL } from "../seo/site";

export type AgentPromptDef = {
  id: string;
  /** Analytics + mirror id, e.g. home, tool:website-to-markdown */
  page: string;
  label?: string;
  setupHref?: string;
  prompt: string;
};

export const HOME_PROMPT: AgentPromptDef = {
  id: "home",
  page: "home",
  label: "Paste in your coding agent",
  setupHref: "/agents",
  prompt: `Set up webcrawl by following the steps in ${GITHUB_ENGINE}`,
};

export const TOOL_PROMPTS: Record<string, AgentPromptDef> = {
  "agent-readiness-checker": {
    id: "tool:agent-readiness-checker",
    page: "/tools/agent-readiness-checker",
    label: "Paste in your coding agent",
    setupHref: "/agents",
    prompt:
      "Connect Webcrawl MCP, scan a public domain with the agent readiness checker, and draft the smallest fixes for failed checks.",
  },
  "html-to-markdown": {
    id: "tool:html-to-markdown",
    page: "/tools/html-to-markdown",
    label: "Paste in your coding agent",
    setupHref: "/agents",
    prompt: "Convert this HTML to clean Markdown. For a live URL, use Webcrawl web_read instead.",
  },
  "website-to-markdown": {
    id: "tool:website-to-markdown",
    page: "/tools/website-to-markdown",
    label: "Paste in your coding agent",
    setupHref: "/agents",
    prompt: `Connect Webcrawl MCP (${MCP_URL}) and use web_read to scrape this URL to Markdown.`,
  },
  "llms-txt-generator": {
    id: "tool:llms-txt-generator",
    page: "/tools/llms-txt-generator",
    label: "Paste in your coding agent",
    setupHref: "/agents",
    prompt: "Use Webcrawl web_map and web_read to draft llms.txt and llms-full.txt for this site.",
  },
  "website-url-extractor": {
    id: "tool:website-url-extractor",
    page: "/tools/website-url-extractor",
    label: "Paste in your coding agent",
    setupHref: "/agents",
    prompt: "Use Webcrawl web_map to list all public URLs on this site as a Markdown table.",
  },
  "pdf-to-markdown": {
    id: "tool:pdf-to-markdown",
    page: "/tools/pdf-to-markdown",
    label: "Paste in your coding agent",
    setupHref: "/agents",
    prompt: "Use Webcrawl web_parse to convert this PDF URL to Markdown.",
  },
  "docx-to-markdown": {
    id: "tool:docx-to-markdown",
    page: "/tools/docx-to-markdown",
    label: "Paste in your coding agent",
    setupHref: "/agents",
    prompt: "Convert this .docx to Markdown, or use Webcrawl web_parse for a public .docx URL.",
  },
  "youtube-transcript": {
    id: "tool:youtube-transcript",
    page: "/tools/youtube-transcript",
    label: "Paste in your coding agent",
    setupHref: "/agents",
    prompt: "Use Webcrawl web_read on this YouTube URL and return the caption transcript as Markdown.",
  },
  "sitemap-generator": {
    id: "tool:sitemap-generator",
    page: "/tools/sitemap-generator",
    label: "Paste in your coding agent",
    setupHref: "/agents",
    prompt: "Use Webcrawl web_map on this origin and format the URLs as sitemap.xml.",
  },
  "broken-link-checker": {
    id: "tool:broken-link-checker",
    page: "/tools/broken-link-checker",
    label: "Paste in your coding agent",
    setupHref: "/agents",
    prompt: "Use Webcrawl web_map to discover URLs on this site, then report broken links and redirects.",
  },
};

export const USE_CASE_PROMPTS: Record<string, AgentPromptDef> = {
  "rag-knowledge-base": {
    id: "use-case:rag-knowledge-base",
    page: "/use-cases/rag-knowledge-base",
    label: "Paste in your coding agent",
    setupHref: "/agents",
    prompt: "Use Webcrawl web_map and web_crawl to gather docs Markdown for my RAG knowledge base.",
  },
  "price-monitoring": {
    id: "use-case:price-monitoring",
    page: "/use-cases/price-monitoring",
    label: "Paste in your coding agent",
    setupHref: "/agents",
    prompt: "Use Webcrawl to scrape this pricing page, then create a monitor with email or webhook alerts.",
  },
  "lead-enrichment": {
    id: "use-case:lead-enrichment",
    page: "/use-cases/lead-enrichment",
    label: "Paste in your coding agent",
    setupHref: "/agents",
    prompt: "Use Webcrawl web_search, web_read, and web_extract to enrich this lead from public pages.",
  },
  "competitor-monitoring": {
    id: "use-case:competitor-monitoring",
    page: "/use-cases/competitor-monitoring",
    label: "Paste in your coding agent",
    setupHref: "/agents",
    prompt: "Use Webcrawl web_map and monitors to watch this competitor's pricing and changelog pages.",
  },
  "ai-agent-web-access": {
    id: "use-case:ai-agent-web-access",
    page: "/use-cases/ai-agent-web-access",
    label: "Paste in your coding agent",
    setupHref: "/agents",
    prompt: `Set up Webcrawl MCP (${MCP_URL} or npx webcrawl setup) and verify with web_search and web_read.`,
  },
  "documentation-ingestion": {
    id: "use-case:documentation-ingestion",
    page: "/use-cases/documentation-ingestion",
    label: "Paste in your coding agent",
    setupHref: "/agents",
    prompt: "Use Webcrawl web_map and web_crawl to ingest this docs site into LLM-ready Markdown.",
  },
};

export function getToolPrompt(slug: string): AgentPromptDef | undefined {
  return TOOL_PROMPTS[slug];
}

export function getUseCasePrompt(slug: string): AgentPromptDef | undefined {
  return USE_CASE_PROMPTS[slug];
}

/** Plain Markdown section for mirrors / llms files. */
export function promptToMarkdown(def: AgentPromptDef): string {
  const title = def.label ?? "Paste in your coding agent";
  const lines = [
    `## ${title}`,
    "",
    "```",
    def.prompt.trim(),
    "```",
    "",
  ];
  if (def.setupHref) {
    lines.push(
      `Setup: ${def.setupHref.startsWith("http") ? def.setupHref : `https://webcrawl.app${def.setupHref}`}`,
      ""
    );
  }
  return lines.join("\n");
}

export function allAgentPrompts(): AgentPromptDef[] {
  return [HOME_PROMPT, ...Object.values(TOOL_PROMPTS), ...Object.values(USE_CASE_PROMPTS)];
}
