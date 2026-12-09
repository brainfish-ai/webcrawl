/**
 * Webcrawl API client for Collections
 * API docs: https://webcrawl.app/docs
 */

const BASE_URL = process.env.WEBCRAWL_API_URL || 'https://webcrawl.app';

export interface Collection {
  id: string;
  user_id: string;
  name: string;
  description?: string;
  visibility: string;
  embedding_model: string;
  storage_bytes: number;
  document_count: number;
  chunk_count: number;
  created_at: string;
  last_indexed_at?: string;
}

export interface Source {
  id: string;
  collection_id: string;
  source_type: 'website' | 'github' | 'sitemap';
  source_url: string;
  source_config?: Record<string, any>;
  status: 'pending' | 'active' | 'failed';
  document_count: number;
}

export interface SearchResult {
  ord: number;
  score: number;
  bm25: number;
  vector: number;
  id: string;
  title: string;
  section?: string;
  sectionFreq?: number;
  path: string;
  url: string;
  lang: string;
  type: string;
  src: string;
  snippet: string;
}

export interface SearchScope {
  source_id?: string;
  site?: string;
  path?: string;
  type?: 'web' | 'code' | 'pdf';
}

class WebcrawlClient {
  private apiKey: string;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  async fetch(endpoint: string, options: RequestInit = {}) {
    const url = `${BASE_URL}${endpoint}`;
    const response = await fetch(url, {
      ...options,
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: response.statusText }));
      throw new Error(error.error || `HTTP ${response.status}`);
    }

    return response.json();
  }

  // Collections
  async createCollection(name: string, description?: string): Promise<{ collection: Collection }> {
    return this.fetch('/v1/collections', {
      method: 'POST',
      body: JSON.stringify({ name, description }),
    });
  }

  async listCollections(): Promise<{ collections: Collection[] }> {
    return this.fetch('/v1/collections');
  }

  async getCollectionStatus(collectionId: string) {
    return this.fetch(`/v1/collections/${collectionId}/status`);
  }

  // Sources
  async addSource(
    collectionId: string,
    source: {
      type: 'website' | 'github' | 'sitemap';
      url?: string;
      repo?: string;
      include?: string[];
      exclude?: string[];
    }
  ): Promise<{ source: Source; estimated_credits: number }> {
    return this.fetch(`/v1/collections/${collectionId}/sources`, {
      method: 'POST',
      body: JSON.stringify(source),
    });
  }

  // Search
  async search(
    collectionId: string,
    q: string,
    options?: {
      scope?: SearchScope;
      k?: number;
      mode?: 'bm25' | 'vector' | 'hybrid';
    }
  ): Promise<{ results: SearchResult[]; total: number; query: string; mode: string }> {
    return this.fetch(`/v1/collections/${collectionId}/search`, {
      method: 'POST',
      body: JSON.stringify({
        q,
        ...options,
      }),
    });
  }

  // Other Webcrawl APIs
  async scrape(url: string, options?: { onlyMainContent?: boolean }) {
    return this.fetch('/v1/scrape', {
      method: 'POST',
      body: JSON.stringify({ url, ...options }),
    });
  }

  async webSearch(query: string, options?: { limit?: number; category?: string }) {
    return this.fetch('/v1/search', {
      method: 'POST',
      body: JSON.stringify({ query, ...options }),
    });
  }

  async map(url: string, options?: { includePaths?: string[]; limit?: number }) {
    return this.fetch('/v1/map', {
      method: 'POST',
      body: JSON.stringify({ url, ...options }),
    });
  }

  async createMonitor(url: string, options?: { intervalMinutes?: number; webhookUrl?: string }) {
    return this.fetch('/v1/monitors', {
      method: 'POST',
      body: JSON.stringify({ url, ...options }),
    });
  }

  async listMonitors() {
    return this.fetch('/v1/monitors');
  }
}

export function getWebcrawlClient(apiKey?: string): WebcrawlClient {
  const key = apiKey || process.env.WEBCRAWL_API_KEY;
  if (!key) {
    throw new Error('WEBCRAWL_API_KEY is required');
  }
  return new WebcrawlClient(key);
}
