import { getWebcrawlClient } from '@/lib/webcrawl';
import { checkRateLimit, getClientIdentifier } from '@/lib/rate-limit';

export async function POST(request: Request) {
  const identifier = getClientIdentifier(request);
  const rateLimit = checkRateLimit(identifier, { maxRequests: 20, windowMs: 60000 });

  if (!rateLimit.allowed) {
    return new Response(
      JSON.stringify({ error: 'Rate limit exceeded' }),
      { status: 429, headers: { 'Content-Type': 'application/json' } }
    );
  }

  try {
    const { collectionId, query, scope, k = 10 } = await request.json();

    if (!collectionId || !query) {
      return new Response(
        JSON.stringify({ error: 'collectionId and query are required' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (query.length > 500) {
      return new Response(
        JSON.stringify({ error: 'Query too long (max 500 chars)' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const webcrawl = getWebcrawlClient();
    const result = await webcrawl.search(collectionId, query, { scope, k });

    return new Response(JSON.stringify(result), {
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : 'Search failed',
        results: [],
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
