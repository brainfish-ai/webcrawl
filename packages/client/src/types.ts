/** Fields every API response may carry. Responses are intentionally loose: the API grows faster than this client. */
export interface CreditInfo {
  charged?: number;
  used?: number;
  remaining?: number;
  limit?: number;
}

export interface ApiResponse {
  success?: boolean;
  credits?: CreditInfo;
  [key: string]: unknown;
}

export interface Location {
  country?: string;
  region?: string;
  city?: string;
  timezone?: string;
}

export interface SearchParams extends Location {
  query: string;
  category?: string;
  subcategory?: string;
  limit?: number;
  /** Restrict to these domains. */
  sites?: string[];
  includeDomains?: string[];
  excludeDomains?: string[];
  /** Time filter, e.g. `qdr:w`. */
  tbs?: string;
  scrapeContent?: boolean;
}

export interface SearchResponse extends ApiResponse {
  results?: Array<{ title?: string; url?: string; description?: string; markdown?: string }>;
  data?: unknown;
  offers?: unknown[];
  products?: unknown[];
  listings?: unknown[];
  flights?: unknown[];
  hotels?: unknown[];
  businesses?: unknown[];
}

export interface ScrapeParams {
  url: string;
  formats?: Array<"markdown" | "links" | "html">;
  noCache?: boolean;
}

export interface MapParams {
  url: string;
  limit?: number;
  search?: string;
}

export interface CrawlParams {
  url: string;
  maxPages?: number;
  extractStructured?: boolean;
}

export interface ExtractParams {
  url: string;
  prompt?: string;
  schema?: Record<string, unknown>;
}

export type RerankDocument = string | { title?: string; url?: string; text?: string; description?: string };

export interface RerankParams {
  query: string;
  documents: RerankDocument[];
  topK?: number;
}
