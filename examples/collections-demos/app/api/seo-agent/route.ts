import Anthropic from '@anthropic-ai/sdk';
import { getWebcrawlClient } from '@/lib/webcrawl';
import { checkRateLimit, getClientIdentifier } from '@/lib/rate-limit';

const MAX_PAGES = 10;
const MAX_TOOL_ITERATIONS = 20;

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function badRequest(error: string) {
  return new Response(JSON.stringify({ error }), { status: 400, headers: { 'Content-Type': 'application/json' } });
}

export async function POST(request: Request) {
  const anthropicKey = process.env.ANTHROPIC_API_KEY;
  const missing = [!anthropicKey && 'ANTHROPIC_API_KEY', !process.env.WEBCRAWL_API_KEY && 'WEBCRAWL_API_KEY'].filter(
    Boolean,
  ) as string[];
  if (missing.length || !anthropicKey) {
    return new Response(
      JSON.stringify({
        error: `The SEO agent isn't configured yet. Set ${missing.join(' and ')} in your environment.`,
        setup: { envVar: missing.join(', ') },
      }),
      { status: 503, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const identifier = getClientIdentifier(request);
  const rateLimit = checkRateLimit(identifier, { maxRequests: 3, windowMs: 3600000 }); // 3 per hour

  if (!rateLimit.allowed) {
    return new Response(
      JSON.stringify({ error: 'This demo allows 3 analyses per hour per address. Try again later.' }),
      { status: 429, headers: { 'Content-Type': 'application/json' } }
    );
  }

  try {
    const body = await request.json().catch(() => ({}));
    const siteUrl = typeof body.siteUrl === 'string' ? body.siteUrl.trim() : '';
    const query = typeof body.query === 'string' ? body.query.trim() : '';

    if (!siteUrl || !query) return badRequest('Enter both a site URL and a target query.');
    if (query.length > 200) return badRequest('Keep the target query under 200 characters.');
    try {
      const parsed = new URL(siteUrl);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') throw new Error();
    } catch {
      return badRequest('Enter a full site URL, starting with https://');
    }

    const webcrawl = getWebcrawlClient();
    const anthropic = new Anthropic({ apiKey: anthropicKey });

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const send = (data: any) => {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
        };

        try {
          const tools: Anthropic.Tool[] = [
            {
              name: 'web_map',
              description: 'Discover URLs on a site without reading page content. Returns a list of page URLs.',
              input_schema: {
                type: 'object',
                properties: {
                  url: { type: 'string', description: 'Site URL to map' },
                  limit: { type: 'number', description: 'Max URLs to return (max 10)' },
                },
                required: ['url'],
              },
            },
            {
              name: 'web_crawl',
              description: 'Crawl and read multiple pages from a site. Returns full content from each page.',
              input_schema: {
                type: 'object',
                properties: {
                  url: { type: 'string', description: 'Starting URL' },
                  maxPages: { type: 'number', description: 'Max pages to crawl (max 10)' },
                },
                required: ['url'],
              },
            },
            {
              name: 'web_scrape',
              description: 'Scrape a single page and return its content, meta tags, headings, and structured data.',
              input_schema: {
                type: 'object',
                properties: {
                  url: { type: 'string', description: 'Page URL to scrape' },
                },
                required: ['url'],
              },
            },
            {
              name: 'web_search',
              description: 'Search the web for a query and return ranked results with URLs.',
              input_schema: {
                type: 'object',
                properties: {
                  query: { type: 'string', description: 'Search query' },
                  limit: { type: 'number', description: 'Number of results (max 10)' },
                },
                required: ['query'],
              },
            },
          ];

          const systemPrompt = `You are an SEO and AEO (Answer Engine Optimization) analyst. Analyze the user's site for a target query.

Your analysis workflow:
1. Map the site to discover pages (limit ${MAX_PAGES})
2. Crawl key pages to understand content and technical SEO
3. Search for the target query to find competitors
4. Scrape top competitor pages
5. Identify content gaps, AEO opportunities, and technical issues

For each finding, cite the source URL. Focus on:
- Content gaps: what competitors cover that the site doesn't
- AEO opportunities: question-style queries worth answering
- Technical issues: meta tags, headings, structured data, robots.txt

Return your analysis as JSON with this structure:
{
  "contentGaps": [{"title": "...", "description": "...", "priority": "high|medium|low", "sources": ["url1", "url2"]}],
  "aeoOpportunities": [{"title": "...", "description": "...", "priority": "high|medium|low", "sources": ["url1"]}],
  "technicalIssues": [{"title": "...", "description": "...", "priority": "high|medium|low", "sources": ["url1"]}],
  "actionItems": [{"priority": 1, "action": "...", "impact": "..."}]
}`;

          const messages: Anthropic.MessageParam[] = [
            {
              role: 'user',
              content: `Analyze ${siteUrl} for the query "${query}". Focus on content gaps vs competitors, AEO opportunities, and technical SEO. Return your findings as JSON.`,
            },
          ];

          let iterations = 0;
          let continueLoop = true;

          while (continueLoop && iterations < MAX_TOOL_ITERATIONS) {
            iterations++;

            const response = await anthropic.messages.create({
              model: 'claude-sonnet-4-20250514',
              max_tokens: 4096,
              tools,
              messages,
              system: systemPrompt,
            });

            if (response.stop_reason === 'end_turn') {
              const textContent = response.content.find(c => c.type === 'text');
              if (textContent && textContent.type === 'text') {
                try {
                  const result = JSON.parse(textContent.text);
                  send({ type: 'result', result });
                } catch {
                  send({ type: 'error', error: 'Failed to parse agent response' });
                }
              }
              continueLoop = false;
            } else if (response.stop_reason === 'tool_use') {
              const toolUseBlocks = response.content.filter(
                (c): c is Anthropic.ToolUseBlock => c.type === 'tool_use'
              );

              const toolResults: Anthropic.ToolResultBlockParam[] = [];

              for (const toolUse of toolUseBlocks) {
                send({
                  type: 'tool_start',
                  id: toolUse.id,
                  name: toolUse.name,
                  input: toolUse.input,
                });

                let result: any;
                try {
                  switch (toolUse.name) {
                    case 'web_map': {
                      const { url, limit = 10 } = toolUse.input as any;
                      result = await webcrawl.map(url, { limit: Math.min(limit, MAX_PAGES) });
                      break;
                    }
                    case 'web_crawl': {
                      const { url, maxPages = 10 } = toolUse.input as any;
                      result = await webcrawl.fetch('/v1/crawl', {
                        method: 'POST',
                        body: JSON.stringify({
                          url,
                          maxPages: Math.min(maxPages, MAX_PAGES),
                        }),
                      });
                      break;
                    }
                    case 'web_scrape': {
                      const { url } = toolUse.input as any;
                      result = await webcrawl.scrape(url);
                      break;
                    }
                    case 'web_search': {
                      const { query: searchQuery, limit = 10 } = toolUse.input as any;
                      result = await webcrawl.webSearch(searchQuery, {
                        limit: Math.min(limit, 10),
                      });
                      break;
                    }
                    default:
                      result = { error: 'Unknown tool' };
                  }
                } catch (error) {
                  result = { error: error instanceof Error ? error.message : 'Tool execution failed' };
                }

                send({ type: 'tool_complete', id: toolUse.id, output: result });

                toolResults.push({
                  type: 'tool_result',
                  tool_use_id: toolUse.id,
                  content: JSON.stringify(result),
                });
              }

              messages.push({
                role: 'assistant',
                content: response.content,
              });

              messages.push({
                role: 'user',
                content: toolResults,
              });
            } else {
              continueLoop = false;
            }
          }

          if (iterations >= MAX_TOOL_ITERATIONS) {
            send({ type: 'error', error: 'Max iterations reached' });
          }
        } catch (error) {
          send({
            type: 'error',
            error: error instanceof Error ? error.message : 'Analysis failed',
          });
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    });
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Request failed' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
