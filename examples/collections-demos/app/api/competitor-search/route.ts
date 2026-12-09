import { getWebcrawlClient } from '@/lib/webcrawl';
import { checkRateLimit, getClientIdentifier } from '@/lib/rate-limit';

export async function POST(request: Request) {
  const collectionId = process.env.COMPETITOR_COLLECTION_ID;
  
  if (!collectionId) {
    return new Response(
      JSON.stringify({ 
        error: 'Demo not configured. Set COMPETITOR_COLLECTION_ID in your environment. See README for setup instructions.',
        results: []
      }),
      { status: 503, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const identifier = getClientIdentifier(request);
  const rateLimit = checkRateLimit(identifier, { maxRequests: 20, windowMs: 60000 });

  if (!rateLimit.allowed) {
    return new Response(
      JSON.stringify({ error: 'Rate limit exceeded', results: [] }),
      { status: 429, headers: { 'Content-Type': 'application/json' } }
    );
  }

  try {
    const { q, k = 10 } = await request.json();

    if (!q) {
      return new Response(
        JSON.stringify({ error: 'Query is required', results: [] }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (q.length > 500) {
      return new Response(
        JSON.stringify({ error: 'Query too long (max 500 chars)', results: [] }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const webcrawl = getWebcrawlClient();
    const result = await webcrawl.search(collectionId, q, { k });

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
