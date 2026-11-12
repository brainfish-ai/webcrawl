/** Integration SEO pages: verified package and CLI names only. */

export type IntegrationFaq = { question: string; answer: string };

export type IntegrationDef = {
  slug: string;
  href: string;
  name: string;
  title: string;
  description: string;
  blurb: string;
  /** Official Webcrawl packages or commands involved. */
  packages: string[];
  faqs: IntegrationFaq[];
};

export const INTEGRATIONS: IntegrationDef[] = [
  {
    slug: "claude-code",
    href: "/integrations/claude-code",
    name: "Claude Code",
    title: "Webcrawl + Claude Code",
    description:
      "Connect Webcrawl to Claude Code with the webcrawl setup CLI, hosted MCP, or the Claude mcp add command. Real install steps and troubleshooting.",
    blurb: "Register MCP and skills for Claude Code in one setup command.",
    packages: ["webcrawl", "@webcrawl/mcp", "@webcrawl/client"],
    faqs: [
      {
        question: "How do I add Webcrawl to Claude Code?",
        answer:
          "Run the webcrawl setup CLI targeting the claude agent, or add the hosted MCP URL https://webcrawl.app/mcp with the Claude CLI. Copy-paste commands are on this page.",
      },
      {
        question: "Where does setup write config?",
        answer:
          "webcrawl setup for the claude agent registers the MCP server and agent skill files for Claude Code (typically under your Claude config and skills directories).",
      },
      {
        question: "Do I need an API key for hosted MCP?",
        answer:
          "Hosted MCP at https://webcrawl.app/mcp uses interactive sign-in when the client asks. For local npx @webcrawl/mcp, set WEBCRAWL_API_KEY.",
      },
    ],
  },
  {
    slug: "cursor",
    href: "/integrations/cursor",
    name: "Cursor",
    title: "Webcrawl + Cursor",
    description:
      "Add Webcrawl to Cursor via the webcrawl setup CLI or ~/.cursor/mcp.json. Hosted MCP URL and local @webcrawl/mcp examples.",
    blurb: "Wire Webcrawl into Cursor MCP with setup or mcp.json.",
    packages: ["webcrawl", "@webcrawl/mcp"],
    faqs: [
      {
        question: "How do I install Webcrawl in Cursor?",
        answer:
          "Run the webcrawl setup CLI targeting the cursor agent, or add the hosted URL https://webcrawl.app/mcp (or local @webcrawl/mcp) to ~/.cursor/mcp.json.",
      },
      {
        question: "What goes in mcp.json?",
        answer:
          "For hosted: { \"mcpServers\": { \"webcrawl\": { \"url\": \"https://webcrawl.app/mcp\" } } }. For local: command npx with args [\"-y\", \"@webcrawl/mcp\"] and WEBCRAWL_API_KEY.",
      },
      {
        question: "Can Cursor use the REST API instead?",
        answer:
          "Yes. Install @webcrawl/client or call POST /v1/scrape with Authorization: Bearer YOUR_API_KEY from agent tools you define yourself.",
      },
    ],
  },
  {
    slug: "codex",
    href: "/integrations/codex",
    name: "Codex",
    title: "Webcrawl + Codex",
    description:
      "Connect Webcrawl to Codex with the webcrawl setup CLI and ~/.codex/mcp.json. Hosted and local MCP configs.",
    blurb: "Register Webcrawl MCP for Codex agents.",
    packages: ["webcrawl", "@webcrawl/mcp"],
    faqs: [
      {
        question: "How do I set up Webcrawl for Codex?",
        answer:
          "Run the webcrawl setup CLI targeting the codex agent. That registers MCP config (typically ~/.codex/mcp.json) and skill files.",
      },
      {
        question: "Can I use the hosted MCP URL?",
        answer:
          "Yes. Point Codex at https://webcrawl.app/mcp, or run local npx -y @webcrawl/mcp with WEBCRAWL_API_KEY.",
      },
      {
        question: "How do I verify the install?",
        answer:
          "Run npx webcrawl doctor and npx webcrawl whoami after login to confirm mode, key source, and credits.",
      },
    ],
  },
  {
    slug: "vercel-ai-sdk",
    href: "/integrations/vercel-ai-sdk",
    name: "Vercel AI SDK",
    title: "Webcrawl + Vercel AI SDK",
    description:
      "Call Webcrawl from Vercel AI SDK apps with @webcrawl/client or REST. Tool wrappers you own; no fictional Webcrawl AI SDK package.",
    blurb: "Use @webcrawl/client inside AI SDK tools and routes.",
    packages: ["@webcrawl/client", "webcrawl"],
    faqs: [
      {
        question: "Is there an official Webcrawl package for the Vercel AI SDK?",
        answer:
          "No. Use @webcrawl/client (or REST) inside your own AI SDK tool definitions and route handlers. Webcrawl does not publish a separate @webcrawl/ai-sdk package.",
      },
      {
        question: "How do credits work from a Vercel app?",
        answer:
          "Store WEBCRAWL_API_KEY in Vercel env vars and call the hosted API. Free accounts get 1,000 credits a month.",
      },
      {
        question: "Can I self-host instead?",
        answer:
          "Yes. Point @webcrawl/client baseUrl at your self-hosted engine from the MIT webcrawl-anything repo.",
      },
    ],
  },
  {
    slug: "langchain",
    href: "/integrations/langchain",
    name: "LangChain",
    title: "Webcrawl + LangChain",
    description:
      "Use Webcrawl with LangChain via REST or @webcrawl/client. There is no official LangChain Webcrawl package; wrap the API yourself.",
    blurb: "Wrap /v1/scrape and /v1/search in your own LangChain tools.",
    packages: ["@webcrawl/client", "webcrawl"],
    faqs: [
      {
        question: "Is there an official LangChain integration package?",
        answer:
          "No. Webcrawl does not publish an official LangChain package. Call @webcrawl/client or REST from a custom tool or retriever you maintain.",
      },
      {
        question: "What endpoints matter for RAG?",
        answer:
          "Use /v1/search or /v1/map to find pages, /v1/scrape or /v1/crawl for Markdown, and /v1/extract when you need structured fields.",
      },
      {
        question: "Can agents use MCP instead of LangChain tools?",
        answer:
          "Yes. Prefer MCP (hosted or @webcrawl/mcp) when your runtime speaks MCP; use LangChain wrappers when you already standardized on LangChain tools.",
      },
    ],
  },
  {
    slug: "n8n",
    href: "/integrations/n8n",
    name: "n8n",
    title: "Webcrawl + n8n",
    description:
      "Call Webcrawl from n8n with the HTTP Request node. Example workflow JSON for scrape and map. No official n8n community node from Webcrawl.",
    blurb: "Automate scrape and map with n8n HTTP Request nodes.",
    packages: ["webcrawl (REST)"],
    faqs: [
      {
        question: "Do you ship an official n8n node?",
        answer:
          "No. Use n8n's HTTP Request node against https://webcrawl.app/v1/* with your API key. We provide example workflow JSON on this page.",
      },
      {
        question: "Which auth header should I send?",
        answer:
          "Authorization: Bearer YOUR_API_KEY, or X-API-Key: YOUR_API_KEY.",
      },
      {
        question: "Can n8n drive monitors?",
        answer:
          "Yes. Create and check monitors via the monitors REST endpoints, or use Webcrawl monitors with webhook alerts into n8n.",
      },
    ],
  },
  {
    slug: "openai-agents-sdk",
    href: "/integrations/openai-agents-sdk",
    name: "OpenAI Agents SDK",
    title: "Webcrawl + OpenAI Agents SDK",
    description:
      "Give OpenAI Agents SDK tools live web access with @webcrawl/client or REST. No official Webcrawl Agents SDK package; wrap scrape and search yourself.",
    blurb: "Wrap /v1/scrape and /v1/search as custom Agents SDK tools.",
    packages: ["@webcrawl/client", "webcrawl"],
    faqs: [
      {
        question: "Is there an official Webcrawl package for the OpenAI Agents SDK?",
        answer:
          "No. Call @webcrawl/client or REST from tool functions you define in the OpenAI Agents SDK. We do not publish a separate OpenAI Agents integration package.",
      },
      {
        question: "Which endpoints should agent tools call?",
        answer:
          "Start with POST /v1/search to find URLs, POST /v1/scrape for Markdown, and POST /v1/map when you need a site URL list. Use POST /v1/extract when you need structured fields.",
      },
      {
        question: "Can I use MCP instead of custom tools?",
        answer:
          "Yes, when your runtime speaks MCP. Prefer hosted https://webcrawl.app/mcp or npx @webcrawl/mcp. Use Agents SDK tool wrappers when you already standardize on that SDK.",
      },
    ],
  },
  {
    slug: "mastra",
    href: "/integrations/mastra",
    name: "Mastra",
    title: "Webcrawl + Mastra",
    description:
      "Connect Webcrawl to Mastra agents with @webcrawl/client inside custom tools. Honest guide: no official @webcrawl/mastra package.",
    blurb: "Use @webcrawl/client inside Mastra tools for scrape and map.",
    packages: ["@webcrawl/client", "webcrawl"],
    faqs: [
      {
        question: "Do you ship an official Mastra integration?",
        answer:
          "No. Use @webcrawl/client or REST inside Mastra tools you maintain. There is no @webcrawl/mastra package.",
      },
      {
        question: "How do I keep the API key safe?",
        answer:
          "Store WEBCRAWL_API_KEY in server env and only call Webcrawl from tool execute handlers that run on the server.",
      },
      {
        question: "What is a good first tool?",
        answer:
          "A scrape tool that posts to /v1/scrape and returns markdown, plus an optional map tool for docs discovery.",
      },
    ],
  },
  {
    slug: "llamaindex",
    href: "/integrations/llamaindex",
    name: "LlamaIndex",
    title: "Webcrawl + LlamaIndex",
    description:
      "Ingest web pages into LlamaIndex with Webcrawl scrape, crawl, and map. No official LlamaIndex Webcrawl package; wrap @webcrawl/client or REST.",
    blurb: "Fetch LLM-ready Markdown for LlamaIndex indexes via Webcrawl.",
    packages: ["@webcrawl/client", "webcrawl"],
    faqs: [
      {
        question: "Is there an official LlamaIndex Webcrawl reader?",
        answer:
          "No. Webcrawl does not publish an official LlamaIndex package. Scrape Markdown with @webcrawl/client or REST, then load documents with your own reader or Document objects.",
      },
      {
        question: "How should I discover docs URLs?",
        answer:
          "Call POST /v1/map on the docs origin, filter the list, then scrape or crawl the pages you want in the index.",
      },
      {
        question: "Can I include PDFs?",
        answer:
          "Yes. POST /v1/parse (or scrape of a PDF URL) returns Markdown you can store beside HTML page Markdown.",
      },
    ],
  },
  {
    slug: "crewai",
    href: "/integrations/crewai",
    name: "CrewAI",
    title: "Webcrawl + CrewAI",
    description:
      "Give CrewAI agents web scrape and search via the Webcrawl REST API. No official CrewAI package from Webcrawl; use HTTP tools you own.",
    blurb: "Call /v1/scrape and /v1/search from CrewAI tools over REST.",
    packages: ["webcrawl (REST)"],
    faqs: [
      {
        question: "Is there an official CrewAI integration?",
        answer:
          "No. CrewAI tools should call https://webcrawl.app/v1/* with your API key, or shell out to the webcrawl CLI when that fits your runtime.",
      },
      {
        question: "Python or TypeScript?",
        answer:
          "CrewAI is commonly Python. Use requests or httpx against the REST API. TypeScript agents can use @webcrawl/client the same way.",
      },
      {
        question: "Which tools should a crew expose?",
        answer:
          "A search tool (POST /v1/search), a scrape tool (POST /v1/scrape), and optionally map (POST /v1/map) for site discovery.",
      },
    ],
  },
  {
    slug: "make",
    href: "/integrations/make",
    name: "Make",
    title: "Webcrawl + Make.com",
    description:
      "Call Webcrawl from Make (make.com) with the HTTP module. Scrape and map examples. No official Make app from Webcrawl.",
    blurb: "Automate scrape and map with Make HTTP modules.",
    packages: ["webcrawl (REST)"],
    faqs: [
      {
        question: "Do you ship an official Make app?",
        answer:
          "No. Use Make's HTTP module against https://webcrawl.app/v1/* with Authorization Bearer YOUR_API_KEY.",
      },
      {
        question: "Which endpoints work well in Make?",
        answer:
          "POST /v1/scrape for one page Markdown, POST /v1/map for URL lists, and POST /v1/extract when you need structured fields.",
      },
      {
        question: "Can Make receive monitor webhooks?",
        answer:
          "Yes. Create a Make webhook trigger and point a Webcrawl monitor webhook URL at it. See the price monitoring use case for the monitor pattern.",
      },
    ],
  },
  {
    slug: "zapier",
    href: "/integrations/zapier",
    name: "Zapier",
    title: "Webcrawl + Zapier",
    description:
      "Call Webcrawl from Zapier with Webhooks by Zapier or Code by Zapier. No official Zapier app from Webcrawl; use the real REST API.",
    blurb: "Scrape pages from Zaps with Webhooks or Code steps.",
    packages: ["webcrawl (REST)"],
    faqs: [
      {
        question: "Is there an official Webcrawl Zapier app?",
        answer:
          "No. Use Webhooks by Zapier (Custom Request) or Code by Zapier to POST https://webcrawl.app/v1/scrape with your API key.",
      },
      {
        question: "Where do I store the API key?",
        answer:
          "Keep WEBCRAWL_API_KEY in Zapier secrets or environment fields. Do not put the key in publicly shared Zap templates.",
      },
      {
        question: "Can Zapier react to page changes?",
        answer:
          "Yes. Point a Webcrawl monitor webhook at a Zapier Catch Hook, or schedule a scrape Zap on an interval.",
      },
    ],
  },
];

export function getIntegration(slug: string): IntegrationDef | undefined {
  return INTEGRATIONS.find((i) => i.slug === slug);
}

export const INTEGRATIONS_HUB = {
  title: "Webcrawl integrations",
  description:
    "Connect Webcrawl to Claude Code, Cursor, Codex, Vercel AI SDK, LangChain, n8n, OpenAI Agents SDK, Mastra, LlamaIndex, CrewAI, Make, and Zapier with verified commands.",
  intro:
    "Real setup for agents and automation. We only document packages and commands that exist: webcrawl, @webcrawl/mcp, @webcrawl/client, and the hosted API. Framework pages show honest wrappers when we do not ship an official package.",
} as const;

export const SETUP_COMMANDS = {
  claude: "npx webcrawl setup --agent claude",
  cursor: "npx webcrawl setup --agent cursor",
  codex: "npx webcrawl setup --agent codex",
  all: "npx webcrawl setup --agent claude --agent cursor --agent codex",
  doctor: "npx webcrawl doctor",
  login: "npx webcrawl login",
  claudeMcpHosted: "claude mcp add --transport http webcrawl https://webcrawl.app/mcp",
} as const;

export const MCP_HOSTED_JSON = `{
  "mcpServers": {
    "webcrawl": { "url": "https://webcrawl.app/mcp" }
  }
}`;

export const MCP_LOCAL_JSON = `{
  "mcpServers": {
    "webcrawl": {
      "command": "npx",
      "args": ["-y", "@webcrawl/mcp"],
      "env": { "WEBCRAWL_API_KEY": "YOUR_API_KEY" }
    }
  }
}`;

export const CLIENT_SCRAPE_TS = `import { createClient } from "@webcrawl/client";

const client = createClient({ apiKey: process.env.WEBCRAWL_API_KEY });
const page = await client.scrape({ url: "https://example.com" });
console.log(page.markdown);`;

export const REST_SCRAPE_CURL = `curl -s -X POST https://webcrawl.app/v1/scrape \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"url":"https://example.com"}'`;

export const N8N_WORKFLOW_JSON = `{
  "name": "Webcrawl scrape example",
  "nodes": [
    {
      "parameters": {},
      "id": "1",
      "name": "When clicking Test workflow",
      "type": "n8n-nodes-base.manualTrigger",
      "typeVersion": 1,
      "position": [0, 0]
    },
    {
      "parameters": {
        "method": "POST",
        "url": "https://webcrawl.app/v1/scrape",
        "sendHeaders": true,
        "headerParameters": {
          "parameters": [
            { "name": "Authorization", "value": "Bearer {{$env.WEBCRAWL_API_KEY}}" },
            { "name": "Content-Type", "value": "application/json" }
          ]
        },
        "sendBody": true,
        "specifyBody": "json",
        "jsonBody": "{\\"url\\":\\"https://example.com\\"}",
        "options": {}
      },
      "id": "2",
      "name": "Webcrawl scrape",
      "type": "n8n-nodes-base.httpRequest",
      "typeVersion": 4.2,
      "position": [260, 0]
    }
  ],
  "connections": {
    "When clicking Test workflow": {
      "main": [[{ "node": "Webcrawl scrape", "type": "main", "index": 0 }]]
    }
  }
}`;

export const CLIENT_SEARCH_TS = `import { createClient } from "@webcrawl/client";

const client = createClient({ apiKey: process.env.WEBCRAWL_API_KEY });
const results = await client.search({ query: "webcrawl MCP setup", limit: 5 });
console.log(results);`;

export const CLIENT_MAP_TS = `import { createClient } from "@webcrawl/client";

const client = createClient({ apiKey: process.env.WEBCRAWL_API_KEY });
const mapped = await client.map({ url: "https://example.com/docs" });
console.log(mapped);`;

export const CREWAI_SCRAPE_PY = `import os
import requests

def webcrawl_scrape(url: str) -> str:
    res = requests.post(
        "https://webcrawl.app/v1/scrape",
        headers={
            "Authorization": f"Bearer {os.environ['WEBCRAWL_API_KEY']}",
            "Content-Type": "application/json",
        },
        json={"url": url},
        timeout=60,
    )
    res.raise_for_status()
    data = res.json()
    return data.get("markdown") or data.get("data", {}).get("markdown") or str(data)

# Wire webcrawl_scrape into a CrewAI tool/action you maintain.`;

export const MAKE_HTTP_STEPS = `# Make.com HTTP module (Make a request)
# 1) URL: https://webcrawl.app/v1/scrape
# 2) Method: POST
# 3) Headers:
#    Authorization: Bearer YOUR_API_KEY
#    Content-Type: application/json
# 4) Body type: Raw / JSON
{
  "url": "https://example.com"
}`;

export const ZAPIER_CODE_JS = `const res = await fetch("https://webcrawl.app/v1/scrape", {
  method: "POST",
  headers: {
    Authorization: \`Bearer \${process.env.WEBCRAWL_API_KEY}\`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({ url: inputData.url || "https://example.com" }),
});
if (!res.ok) {
  throw new Error(\`Webcrawl scrape failed: \${res.status}\`);
}
const data = await res.json();
output = { markdown: data.markdown || data.data?.markdown || JSON.stringify(data) };`;
