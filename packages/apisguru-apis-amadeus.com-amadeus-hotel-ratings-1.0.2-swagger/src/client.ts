/**
 * Zero-dependency TypeScript SDK for the Amadeus Hotel Ratings API
 * (`apisguru-apis-amadeus.com-amadeus-hotel-ratings-1.0.2-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One parameter declared by an OpenAPI operation. */
export interface EndpointParam {
  readonly name: string;
  readonly in: "path" | "query" | "header" | "body";
  readonly required: boolean;
  readonly description: string;
}

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly summary: string;
  readonly params: readonly EndpointParam[];
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/e-reputation/hotel-sentiments",
    operationId: "getSentimentsByHotelIds",
    summary: "Get sentiments by Amadeus Hotel Ids",
    params: [
      {
        name: "hotelIds",
        in: "query",
        required: true,
        description:
          "Comma-separated list of Amadeus Hotel Ids (max. 3). Amadeus Hotel Ids are found in the Hotel Search response (parameter name is 'hotelId').",
      },
    ],
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Per-call options shared by every SDK method. */
export interface Call<Body = unknown> {
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: Body;
  readonly signal?: AbortSignal;
  readonly raw?: boolean;
}

/** Integer between 0 and 100 scoring a category or the overall rating. */
export type Score = number;

/** Links related to a collection of resources. */
export interface CollectionLinks {
  readonly first?: string;
  readonly last?: string;
  readonly next?: string;
  readonly previous?: string;
  readonly self?: string;
  readonly up?: string;
}

/** Metadata of a collection response. */
export interface CollectionMeta {
  readonly count?: number;
  readonly links?: CollectionLinks;
}

/** Pointer to the input that caused an error or a warning. */
export interface ErrorSource {
  readonly example?: string;
  readonly parameter?: string;
  readonly pointer?: string;
}

/** One machine-readable error entry. */
export interface ApiErrorEntry {
  readonly code: number;
  readonly title: string;
  readonly status: number;
  readonly detail?: string;
  readonly documentation?: string;
  readonly source?: ErrorSource;
}

/** Envelope of the 400, 401 and 500 error responses. */
export interface ApiErrorBody {
  readonly errors: readonly ApiErrorEntry[];
}

/** One non-fatal warning entry. */
export interface Warning {
  readonly code: number;
  readonly title: string;
  readonly detail?: string;
  readonly documentation?: string;
  readonly source?: ErrorSource;
}

/** Sentiment scores of one hotel. */
export interface HotelSentiment {
  readonly hotelId: string;
  readonly overallRating: Score;
  readonly numberOfRatings: number;
  readonly numberOfReviews: number;
  readonly type?: string;
  readonly sentiments?: Readonly<Record<string, Score | undefined>>;
}

/** Successful payload of the hotel sentiments operation. */
export interface SuccessSentiments {
  readonly data: readonly HotelSentiment[];
  readonly meta?: CollectionMeta;
  readonly warnings?: readonly Warning[];
}

/** Constructor options for {@link HotelRatingsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth2 access token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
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

/** Query parameters accepted by `getSentimentsByHotelIds`. */
export interface SentimentsQuery {
  /** Comma-separated list of Amadeus Hotel Ids (max. 3). */
  readonly hotelIds: string | readonly string[];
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

const DEFAULT_BASE_URL = "https://test.api.amadeus.com/v2";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const JSON_MEDIA_TYPE = "application/vnd.amadeus+json";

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

function parseBody(text: string, ok: boolean, raw: boolean): unknown {
  if (raw || text.length === 0) {
    return text;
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

/** Join a list of ids with commas, as the Amadeus API expects. */
export function joinIds(ids: string | readonly string[]): string {
  const list = typeof ids === "string" ? ids.split(",") : ids;
  const cleaned = list.map((id) => id.trim()).filter((id) => id.length > 0);
  if (cleaned.length === 0) {
    throw new Error("hotelIds must contain at least one Amadeus Hotel Id");
  }
  return cleaned.join(",");
}

/**
 * Typed client for the Amadeus Hotel Ratings API.
 *
 * @example
 * const client = new HotelRatingsClient({ accessToken: token });
 * const sentiments = await client.getSentimentsByHotelIds({ hotelIds: ["TELONMFS"] });
 */
export class HotelRatingsClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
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

  /**
   * `GET /e-reputation/hotel-sentiments` - sentiments of up to three hotels.
   */
  async getSentimentsByHotelIds(
    query: SentimentsQuery,
    options: RequestOptions = {}
  ): Promise<SuccessSentiments> {
    const hotelIds = joinIds(query.hotelIds);
    if (hotelIds.split(",").length > 3) {
      throw new Error("hotelIds accepts at most 3 Amadeus Hotel Ids");
    }
    return this.request<SuccessSentiments>("GET", "/e-reputation/hotel-sentiments", {
      query: { hotelIds },
      signal: options.signal,
    });
  }

  /** Execute one OpenAPI operation with retries, timeouts and typed decoding. */
  async request<T>(method: string, path: string, call: Call = {}): Promise<T> {
    const url = this.buildUrl(path, call.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      call.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        headers.set("Accept", JSON_MEDIA_TYPE);

        const hasBody = call.body !== undefined && method !== "GET" && method !== "HEAD";
        if (hasBody) {
          headers.set("Content-Type", JSON_MEDIA_TYPE);
        }
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: hasBody ? JSON.stringify(call.body) : undefined,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, call.raw === true);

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
        call.signal?.removeEventListener("abort", forwardAbort);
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

/** Convenience factory mirroring `new HotelRatingsClient(options)`. */
export function createClient(options: ClientOptions = {}): HotelRatingsClient {
  return new HotelRatingsClient(options);
}
