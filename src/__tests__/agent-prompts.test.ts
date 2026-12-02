import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  HOME_PROMPT,
  TOOL_PROMPTS,
  USE_CASE_PROMPTS,
  allAgentPrompts,
  promptToMarkdown,
} from "../content/agent-prompts";
import { TOOLS } from "../content/tools";
import { USE_CASE_PAGES } from "../content/use-case-pages";
import { GITHUB_ENGINE } from "../seo/site";
import { getMarkdownMirror } from "../seo/markdown-mirrors";

const BAD_DASH = /—|--/;
const FORBIDDEN = /\b(anti-?bot|javascript rendering|js rendering|local search)\b/i;
const CURSOR_NAME = /\bCursor\b|\.cursor\b|cursor agent flag/i;

function stripFences(text: string): string {
  return text.replace(/```[\s\S]*?```/g, "");
}

describe("agent prompts", () => {
  it("covers every tool and use-case page", () => {
    for (const tool of TOOLS) {
      assert.ok(TOOL_PROMPTS[tool.slug], `missing tool prompt for ${tool.slug}`);
    }
    for (const page of USE_CASE_PAGES) {
      assert.ok(USE_CASE_PROMPTS[page.slug], `missing use-case prompt for ${page.slug}`);
    }
  });

  it("keeps prompts short and free of em dashes, forbidden claims, and Cursor mentions", () => {
    for (const def of allAgentPrompts()) {
      assert.ok(def.prompt.trim().length > 0, def.id);
      assert.ok(def.prompt.length < 220, `${def.id} too long: ${def.prompt.length}`);
      assert.equal(BAD_DASH.test(stripFences(def.prompt)), false, `${def.id}: ${def.prompt.slice(0, 120)}`);
      assert.equal(FORBIDDEN.test(def.prompt), false, `${def.id}: forbidden claim`);
      assert.equal(CURSOR_NAME.test(def.prompt), false, `${def.id}: Cursor mention`);
      assert.equal(CURSOR_NAME.test(def.label ?? ""), false, `${def.id}: Cursor in label`);
    }
  });

  it("points the homepage prompt at the engine setup README", () => {
    assert.match(HOME_PROMPT.prompt, new RegExp(GITHUB_ENGINE.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    assert.match(HOME_PROMPT.prompt, /Set up webcrawl/i);
  });

  it("includes prompts in mirrored markdown", () => {
    const home = getMarkdownMirror("/");
    assert.ok(home);
    assert.match(home, /Paste in your coding agent|Set up webcrawl/i);
    assert.equal(CURSOR_NAME.test(home), false);

    const useCase = getMarkdownMirror("/use-cases/rag-knowledge-base");
    assert.ok(useCase);
    assert.match(useCase, /web_map|web_crawl|RAG/i);
    assert.equal(CURSOR_NAME.test(useCase), false);

    const tool = getMarkdownMirror("/tools/website-url-extractor");
    assert.ok(tool);
    assert.match(tool, /web_map/);
    assert.equal(CURSOR_NAME.test(tool), false);
    assert.match(promptToMarkdown(HOME_PROMPT), /```/);
  });
});
