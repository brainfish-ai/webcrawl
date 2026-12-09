import { getWebcrawlClient } from '@/lib/webcrawl';
import { checkRateLimit, getClientIdentifier } from '@/lib/rate-limit';

const MAX_QUERY = 500;
const MAX_K = 10;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/** POST handler that searches the collection named by `envVar`, never one chosen by the client. */
export function collectionSearchHandler(envVar: string) {
  return async function POST(request: Request) {
    const collectionId = process.env[envVar];
    if (!collectionId) {
      return json(
        {
          error: `This demo isn't connected to a collection yet. Run npm run seed, then set ${envVar} in your environment.`,
          setup: { envVar },
          results: [],
        },
        503,
      );
    }

    const rateLimit = checkRateLimit(getClientIdentifier(request), { maxRequests: 20, windowMs: 60_000 });
    if (!rateLimit.allowed) {
      return json({ error: 'Too many searches from this address. Wait a minute and try again.', results: [] }, 429);
    }

    let body: { q?: unknown; k?: unknown };
    try {
      body = await request.json();
    } catch {
      return json({ error: 'Request body must be JSON.', results: [] }, 400);
    }

    const q = typeof body.q === 'string' ? body.q.trim() : '';
    if (!q) return json({ error: 'Enter a question to search.', results: [] }, 400);
    if (q.length > MAX_QUERY) {
      return json({ error: `Keep the query under ${MAX_QUERY} characters.`, results: [] }, 400);
    }
    const k = Math.min(Math.max(Number(body.k) || 5, 1), MAX_K);

    try {
      const result = await getWebcrawlClient().search(collectionId, q, { k });
      return json(result);
    } catch (error) {
      console.error(`[${envVar}] collection search failed`, error);
      return json({ error: 'The search request to Webcrawl failed. Try again in a moment.', results: [] }, 502);
    }
  };
}
