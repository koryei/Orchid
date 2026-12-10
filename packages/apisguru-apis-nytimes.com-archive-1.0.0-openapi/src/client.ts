/**
 * Zero-dependency TypeScript SDK for the New York Times Archive API
 * (`apisguru-apis-nytimes.com-archive-1.0.0-openapi`).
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
  { method: "GET", path: "/{year}/{month}.json", operationId: "archive" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Headline block of an archived article. */
export interface Headline {
  readonly main?: string;
  readonly kicker?: string;
}

/** Byline block of an archived article. */
export interface Byline {
  readonly original?: string;
  readonly organization?: string;
  readonly person?: readonly unknown[];
}

/** One keyword entry attached to an archived article. */
export interface Keyword {
  readonly name?: string;
  readonly value?: string;
  readonly rank?: string;
}

/** One multimedia asset attached to an archived article. */
export interface Multimedia {
  readonly url?: string;
  readonly format?: string;
  readonly height?: number;
  readonly width?: number;
  readonly type?: string;
  readonly subtype?: string;
  readonly caption?: string;
  readonly copyright?: string;
}

/** A single archived NYT article document. */
export interface Doc {
  readonly _id?: string;
  readonly abstract?: string;
  readonly snippet?: string;
  readonly lead_paragraph?: string;
  readonly web_url?: string;
  readonly pub_date?: string;
  readonly print_page?: string;
  readonly document_type?: string;
  readonly news_desk?: string;
  readonly section_name?: string;
  readonly subsection_name?: string;
  readonly source?: string;
  readonly type_of_material?: string;
  readonly word_count?: string;
  readonly slideshow_credits?: string;
  readonly blog?: readonly unknown[];
  readonly byline?: Byline;
  readonly headline?: Headline;
  readonly keywords?: readonly Keyword[];
  readonly multimedia?: readonly Multimedia[];
}

/** Paging metadata of an archive response. */
export interface ArchiveMeta {
  readonly hits?: number;
  readonly offset?: number;
  readonly time?: number;
}

/** Body of the archive response. */
export interface ArchiveResponseBody {
  readonly docs?: readonly Doc[];
  readonly meta?: ArchiveMeta;
}

/** Full envelope returned by `GET /{year}/{month}.json`. */
export interface ArchiveResult {
  readonly response?: ArchiveResponseBody;
}

/** Parameters accepted by {@link OrchidClient.archive}. */
export interface ArchiveParams {
  /** The year to fetch, e.g. `2016` (1851–2030). */
  year: number;
  /** The month number to fetch, e.g. `1` for January (1–12). */
  month: number;
  /** NYT developer API key sent as the `api-key` query parameter. */
  apiKey?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** NYT developer API key sent as the `api-key` query parameter. */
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

const DEFAULT_BASE_URL = "https://api.nytimes.com/svc/archive/v1";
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

function assertIntegerInRange(name: string, value: number, min: number, max: number): number {
  if (!Number.isInteger(value)) {
    throw new RangeError(`${name} must be an integer, received ${String(value)}`);
  }
  if (value < min || value > max) {
    throw new RangeError(`${name} must be between ${min} and ${max}, received ${value}`);
  }
  return value;
}

/**
 * Typed client for the New York Times Archive API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.NYT_API_KEY });
 * const january = await client.archive({ year: 2016, month: 1 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiKey: string | undefined;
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

  /** Expand `/ {year} / {month}.json` into its concrete path. */
  archivePath(year: number, month: number): string {
    const y = assertIntegerInRange("year", year, 1851, 2030);
    const m = assertIntegerInRange("month", month, 1, 12);
    return `/${y}/${m}.json`;
  }

  /** `GET /{year}/{month}.json` — every NYT article for one month. */
  async archive(params: ArchiveParams, options: RequestOptions = {}): Promise<ArchiveResult> {
    const path = this.archivePath(params.year, params.month);
    const apiKey = params.apiKey ?? this.apiKey;
    return this.request<ArchiveResult>("GET", path, { "api-key": apiKey }, options);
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
