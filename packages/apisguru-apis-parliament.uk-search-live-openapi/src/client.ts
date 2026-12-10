/**
 * Zero-dependency TypeScript SDK for the UK Parliament Search Service
 * (`apisguru-apis-parliament.uk-search-live-openapi`).
 *
 * Implements the OpenSearch 1.1 interface exposed at
 * `https://api.parliament.uk/search` using only Web Standards:
 * `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/description", operationId: "getDescriptionDocument" },
  { method: "GET", path: "/query", operationId: "search" },
  { method: "GET", path: "/query.{extension}", operationId: "searchWithExtension" },
];

/** Response representations supported by the search endpoint. */
export const SEARCH_EXTENSIONS = ["atom", "rss", "html", "json"] as const;

/** One of `atom`, `rss`, `html` or `json`. */
export type SearchExtension = (typeof SEARCH_EXTENSIONS)[number];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Parameters accepted by the search operations. */
export interface SearchParams {
  /** Free-text query, e.g. `housing`. Required by the OpenAPI document. */
  readonly q: string;
  /** 1-based index of the first result. */
  readonly start?: number;
  /** Number of results to return per page. */
  readonly count?: number;
  /** Restrict results to the given subdomains, e.g. `www.parliament.uk`. */
  readonly subdomains?: string;
  /** Restrict results to URLs starting with the given prefixes. */
  readonly inUrlPrefixes?: string;
}

/** Decoded search payload: raw text plus a JSON view when available. */
export interface SearchPayload {
  /** `Content-Type` of the response (empty string when absent). */
  readonly contentType: string;
  /** Raw response body as text. */
  readonly text: string;
  /** Parsed JSON body, or `undefined` for Atom/RSS/HTML responses. */
  readonly json: unknown;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://api.parliament.uk/search`. */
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
  readonly signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://api.parliament.uk/search";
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

function toExtension(value: string): SearchExtension {
  const match = SEARCH_EXTENSIONS.find((candidate) => candidate === value);
  if (!match) {
    throw new Error(`Unsupported search extension: ${value}`);
  }
  return match;
}

function isJsonContentType(contentType: string): boolean {
  return /[+/]json\b/i.test(contentType);
}

function parseJson(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/**
 * Typed client for the UK Parliament Search Service.
 *
 * @example
 * const client = new OrchidClient();
 * const description = await client.getDescription();
 * const results = await client.searchWithExtension("json", { q: "housing" });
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
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /description` — OpenSearch description document (XML). */
  async getDescription(options: RequestOptions = {}): Promise<string> {
    const response = await this.request("GET", "/description", {}, options);
    return response.text;
  }

  /** `GET /query` — search results in the representation negotiated by the server. */
  async search(params: SearchParams, options: RequestOptions = {}): Promise<SearchPayload> {
    return this.request("GET", "/query", this.queryOf(params), options);
  }

  /** `GET /query.{extension}` — search results in an explicit representation. */
  async searchWithExtension(
    extension: SearchExtension | string,
    params: SearchParams,
    options: RequestOptions = {}
  ): Promise<SearchPayload> {
    const resolved = toExtension(extension);
    return this.request("GET", `/query.${resolved}`, this.queryOf(params), options);
  }

  private queryOf(params: SearchParams): Record<string, QueryValue> {
    if (typeof params.q !== "string" || params.q.trim().length === 0) {
      throw new Error("Search parameter q is required");
    }
    return {
      q: params.q,
      start: params.start,
      count: params.count,
      subdomains: params.subdomains,
      inUrlPrefixes: params.inUrlPrefixes,
    };
  }

  private async request(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<SearchPayload> {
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
        headers.set("Accept", "application/json, application/atom+xml, application/rss+xml, text/html");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const contentType = response.headers.get("Content-Type") ?? "";
        const json = isJsonContentType(contentType) ? parseJson(text) : undefined;
        const payload: SearchPayload = { contentType, text, json };

        if (response.ok) {
          return payload;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, text);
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
