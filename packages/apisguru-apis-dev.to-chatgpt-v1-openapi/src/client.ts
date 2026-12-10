/**
 * Zero-dependency TypeScript SDK for the DEV Community API
 * (`apisguru-apis-dev.to-chatgpt-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/api/articles/search", operationId: "getArticles" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The organization an article resource belongs to. */
export interface SharedOrganization {
  readonly name?: string;
  readonly profile_image?: string;
  readonly profile_image_90?: string;
  readonly slug?: string;
  readonly username?: string;
}

/** The author of an article. */
export interface SharedUser {
  readonly github_username?: string | null;
  readonly name?: string;
  readonly profile_image?: string;
  readonly profile_image_90?: string;
  readonly twitter_username?: string | null;
  readonly username?: string;
  readonly website_url?: string | null;
}

/** Representation of an article returned in a list. */
export interface Article {
  readonly body_markdown?: string;
  readonly canonical_url?: string;
  readonly cover_image?: string | null;
  readonly created_at?: string;
  readonly crossposted_at?: string | null;
  readonly description?: string;
  readonly edited_at?: string | null;
  readonly id?: number;
  readonly last_comment_at?: string;
  readonly organization?: SharedOrganization;
  readonly path?: string;
  readonly positive_reactions_count?: number;
  readonly public_reactions_count?: number;
  readonly published_at?: string;
  readonly published_timestamp?: string;
  readonly readable_publish_date?: string;
  readonly reading_time_minutes?: number;
  readonly slug?: string;
  readonly social_image?: string;
  readonly tag_list?: readonly string[];
  readonly tags?: string;
  readonly title?: string;
  readonly type_of?: string;
  readonly url?: string;
  readonly user?: SharedUser;
  readonly comments_count?: number;
}

/** Parameters accepted by {@link OrchidClient.getArticles}. */
export interface ArticlesSearchParams {
  /** Accepts keywords to use as a search query. */
  q?: string;
  /** Pagination page (zero based). */
  page?: number;
  /** Page size, 1..100 (default 60). */
  per_page?: number;
  /** Most popular articles in the last N days; combines with `q` or `tag`. */
  top?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Error thrown for non-2xx responses or malformed payloads. */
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

const DEFAULT_BASE_URL = "https://dev.to";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function clampInt(value: number, min: number, max: number): number {
  const rounded = Math.trunc(value);
  if (!Number.isFinite(rounded)) {
    throw new Error(`Expected a finite number, received ${String(value)}`);
  }
  return Math.min(Math.max(rounded, min), max);
}

/**
 * Typed client for the DEV Community API.
 *
 * @example
 * const client = new OrchidClient();
 * const articles = await client.getArticles({ q: "typescript", per_page: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /api/articles/search` — list filtered articles. */
  async getArticles(
    params: ArticlesSearchParams = {},
    options: RequestOptions = {}
  ): Promise<Article[]> {
    const query: Record<string, QueryValue> = {
      q: params.q,
      top: params.top,
      page: params.page === undefined ? undefined : clampInt(params.page, 0, Number.MAX_SAFE_INTEGER),
      per_page: params.per_page === undefined ? undefined : clampInt(params.per_page, 1, 100),
    };
    return this.request<Article[]>("GET", "/api/articles/search", query, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/vnd.forem.api-v1+json, application/json");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
