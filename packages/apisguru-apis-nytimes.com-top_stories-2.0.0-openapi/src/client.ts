/**
 * Zero-dependency TypeScript SDK for the New York Times Top Stories API
 * (`apisguru-apis-nytimes.com-top_stories-2.0.0-openapi`).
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
  { method: "GET", path: "/{section}.{format}", operationId: "getTopStories" },
];

/** Sections supported by the Top Stories API. */
export const SECTIONS = [
  "home",
  "opinion",
  "world",
  "national",
  "politics",
  "upshot",
  "nyregion",
  "business",
  "technology",
  "science",
  "health",
  "sports",
  "arts",
  "books",
  "movies",
  "theater",
  "sundayreview",
  "fashion",
  "tmagazine",
  "food",
  "travel",
  "magazine",
  "realestate",
  "automobiles",
  "obituaries",
  "insider",
] as const;

/** A section name accepted by the API. */
export type Section = (typeof SECTIONS)[number];

/** Response serialisation format. */
export type Format = "json" | "jsonp";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** One image attached to an article. */
export interface Multimedia {
  readonly caption?: string;
  readonly copyright?: string;
  readonly format?: string;
  readonly height?: number;
  readonly subtype?: string;
  readonly type?: string;
  readonly url?: string;
  readonly width?: number;
}

/** A related link attached to an article. */
export interface RelatedUrl {
  readonly suggested_link_text?: string;
  readonly url?: string;
}

/** One top story article. */
export interface Article {
  readonly abstract?: string;
  readonly byline?: string;
  readonly created_date?: string;
  readonly des_facet?: readonly string[];
  readonly geo_facet?: readonly string[];
  readonly item_type?: string;
  readonly kicker?: string;
  readonly material_type_facet?: string;
  readonly multimedia?: readonly Multimedia[];
  readonly org_facet?: readonly string[];
  readonly per_facet?: readonly string[];
  readonly published_date?: string;
  readonly related_urls?: readonly RelatedUrl[];
  readonly section?: string;
  readonly short_url?: string;
  readonly subsection?: string;
  readonly thumbnail_standard?: string;
  readonly title?: string;
  readonly updated_date?: string;
  readonly url?: string;
}

/** Payload returned by the Top Stories endpoint. */
export interface TopStoriesResponse {
  readonly results?: readonly Article[];
}

/** Parameters accepted by {@link OrchidClient.getTopStories}. */
export interface TopStoriesParams {
  /** The section the stories appear in (defaults to `home`). */
  section?: Section;
  /** JSON or JSONP (defaults to `json`). */
  format?: Format;
  /**
   * JSON-P callback name. Required when `format` is `jsonp`; the only valid
   * value per section is `{section_name}TopStoriesCallback`.
   */
  callback?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as the `api-key` query parameter. */
  apiKey?: string;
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

const DEFAULT_BASE_URL = "https://api.nytimes.com/svc/topstories/v2";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path segment must not be empty");
  }
  return encodeURIComponent(value);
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

/**
 * Typed client for the New York Times Top Stories API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.NYT_API_KEY });
 * const home = await client.getTopStories({ section: "home", format: "json" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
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

  /**
   * `GET /{section}.{format}` — articles and associated images currently
   * published in the requested section.
   */
  async getTopStories(
    params: TopStoriesParams = {},
    options: RequestOptions = {}
  ): Promise<TopStoriesResponse> {
    const section = params.section ?? "home";
    const format = params.format ?? "json";
    const path = `/${encodeSegment(section)}.${encodeSegment(format)}`;
    return this.request<TopStoriesResponse>(
      "GET",
      path,
      { callback: params.callback, "api-key": this.apiKey },
      options
    );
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
        headers.set("Accept", "application/json");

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
