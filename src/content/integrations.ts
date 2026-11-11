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
];

export function getIntegration(slug: string): IntegrationDef | undefined {
  return INTEGRATIONS.find((i) => i.slug === slug);
}

export const INTEGRATIONS_HUB = {
  title: "Webcrawl integrations",
  description:
    "Connect Webcrawl to Claude Code, Cursor, Codex, Vercel AI SDK, LangChain, and n8n with verified install commands and configs.",
  intro:
    "Real setup for agents and automation. We only document packages and commands that exist: webcrawl, @webcrawl/mcp, @webcrawl/client, and the hosted API.",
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
