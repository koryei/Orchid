/**
 * Zero-dependency TypeScript SDK for the Automata Market Intelligence API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Article {
  link?: string;
  pubdate?: string;
  title?: string;
}

export interface ContentProCompany {
  companyName?: string;
  description?: string;
  employee?: string;
  industry?: string;
  linkedin?: string;
  twitter?: string;
  website?: string;
}

export interface ContentProSnippets {
  description?: string[];
  text?: string[];
  title?: string[];
}

export interface Snippet {
  description?: string[];
  text?: string[];
  title?: string[];
}

export interface InputCompany {
  companyName?: string;
  country?: string;
  employee?: string;
  industry?: string;
  linkedin?: string;
  twitter?: string;
  website?: string;
}

export interface SimilarCompany {
  companyName?: string;
  description?: string;
  employee?: string;
  industry?: string;
  linkedin?: string;
  title?: string;
  twitter?: string;
  website?: string;
}

export interface SimilarCompanySearch {
  companyName?: string;
  description?: string;
  employee?: string;
  industry?: string;
  linkedin?: string;
  snippets?: Snippet[];
  title?: string;
  twitter?: string;
  website?: string;
}

export interface ContentProResult {
  article?: Article;
  company?: ContentProCompany;
  snippets?: ContentProSnippets;
}

export interface ContentProResponse {
  calls_per_month?: string;
  count_remaining?: string;
  data?: ContentProResult[];
  renewal_date?: string;
}

export interface SearchResponse {
  calls_per_month?: string;
  companies?: SimilarCompanySearch[];
  count_remaining?: string;
  renewal_date?: string;
}

export interface SimilarResponse {
  calls_per_month?: string;
  companies?: SimilarCompany[];
  count_remaining?: string;
  input_company?: InputCompany;
  renewal_date?: string;
}

export interface ContentProSearchParams {
  terms: string;
}

export interface ContentProSimilarTextParams {
  text: string;
}

export interface SearchParams {
  terms: string;
  page?: string;
}

export interface SimilarParams {
  link: string;
  page?: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  apiKey?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/contentpro-search", operationId: "get_contentpro_search" },
  { method: "POST", path: "/contentpro-similar-text", operationId: "post_contentpro_similar_text" },
  { method: "GET", path: "/search", operationId: "get_search" },
  { method: "GET", path: "/similar", operationId: "get_similar" },
];

const DEFAULT_BASE_URL = "https://api.byautomata.io";

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string | undefined>): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface RequestOptions {
  method: string;
  path: string;
  query?: Record<string, string | undefined>;
  body?: unknown;
}

export class MarketIntelligenceClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = { ...(options.headers ?? {}) };
    if (options.apiKey) {
      this.headers["x-api-key"] = options.apiKey;
    }
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(options: RequestOptions): Promise<T> {
    const url = buildUrl(this.baseUrl, options.path, options.query ?? {});
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      let payload: string | undefined;
      if (options.body !== undefined) {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(options.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method: options.method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Send search terms to receive the most relevant articles and companies (GET /contentpro-search). */
  async contentProSearch(params: ContentProSearchParams): Promise<ContentProResponse> {
    if (!params.terms) {
      throw new Error("terms is required");
    }
    return this.request<ContentProResponse>({
      method: "GET",
      path: "/contentpro-search",
      query: { terms: params.terms },
    });
  }

  /** Send an arbitrary piece of text and receive similar articles and blogs (POST /contentpro-similar-text). */
  async contentProSimilarText(params: ContentProSimilarTextParams): Promise<ContentProResponse> {
    if (!params.text) {
      throw new Error("text is required");
    }
    return this.request<ContentProResponse>({
      method: "POST",
      path: "/contentpro-similar-text",
      body: { text: params.text },
    });
  }

  /** Send search terms to receive the most relevant companies with snippets (GET /search). */
  async search(params: SearchParams): Promise<SearchResponse> {
    if (!params.terms) {
      throw new Error("terms is required");
    }
    return this.request<SearchResponse>({
      method: "GET",
      path: "/search",
      query: { terms: params.terms, page: params.page },
    });
  }

  /** Send a company website to receive related companies (GET /similar). */
  async similar(params: SimilarParams): Promise<SimilarResponse> {
    if (!params.link) {
      throw new Error("link is required");
    }
    return this.request<SimilarResponse>({
      method: "GET",
      path: "/similar",
      query: { link: params.link, page: params.page },
    });
  }
}

export function createClient(options: ClientOptions = {}): MarketIntelligenceClient {
  return new MarketIntelligenceClient(options);
}
