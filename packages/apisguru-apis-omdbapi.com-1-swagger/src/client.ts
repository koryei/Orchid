/**
 * Zero-dependency TypeScript SDK for the OMDb (Open Movie Database) API
 * (`apisguru-apis-omdbapi.com-1-swagger`).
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
  { method: "GET", path: "/", operationId: "Get_OMDb Search" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OMDb API key sent as the required `apikey` query parameter. */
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
  readonly signal?: AbortSignal;
}

/** Result type of the `type` query parameter. */
export type MediaType = "movie" | "series" | "episode";

/** Plot length requested from OMDb. */
export type PlotLength = "short" | "full";

/** Response format requested from OMDb. */
export type ResponseFormat = "json" | "xml";

/** Parameters accepted by {@link OrchidClient.search} (`GET /`). */
export interface SearchParams {
  /** Movie title to search for. One of `t`, `i` or `s` is required. */
  t?: string;
  /** A valid IMDb ID (e.g. `tt1285016`). One of `t`, `i` or `s` is required. */
  i?: string;
  /** Free-text search term. One of `t`, `i` or `s` is required. */
  s?: string;
  /** Year of release. */
  y?: number;
  /** Type of result to return. */
  type?: MediaType;
  /** Return short or full plot (default `short`). */
  plot?: PlotLength;
  /** Include Rotten Tomatoes ratings (default `false`). */
  tomatoes?: boolean;
  /** The data type to return (required by the API, default `json`). */
  r?: ResponseFormat;
  /** API version, reserved for future use (default `1`). */
  v?: number;
  /** Page number to return (default `1`). */
  page?: number;
  /** JSONP callback name. */
  callback?: string;
  /** Per-call API key overriding the client key. */
  apikey?: string;
  /** Extra query parameters forwarded verbatim. */
  params?: Readonly<Record<string, QueryValue>>;
}

/** A single entry of the `Search` array of a search response. */
export interface SearchHit {
  readonly Title: string;
  readonly Year: string;
  readonly imdbID: string;
  readonly Type: string;
  readonly Poster: string;
}

/** Combined response document described by the OpenAPI `combinedResult` schema. */
export interface CombinedResult {
  readonly Response: string;
  readonly Error?: string;
  readonly Title?: string;
  readonly Year?: string;
  readonly Rated?: string;
  readonly Released?: string;
  readonly Runtime?: string;
  readonly Genre?: string;
  readonly Director?: string;
  readonly Writer?: string;
  readonly Actors?: string;
  readonly Plot?: string;
  readonly Language?: string;
  readonly Country?: string;
  readonly Awards?: string;
  readonly Poster?: string;
  readonly Metascore?: string;
  readonly imdbRating?: string;
  readonly imdbVotes?: string;
  readonly imdbID?: string;
  readonly Type?: string;
  readonly DVD?: string;
  readonly BoxOffice?: string;
  readonly Production?: string;
  readonly Website?: string;
  readonly totalSeasons?: string;
  readonly totalResults?: string;
  readonly Search?: readonly SearchHit[];
  readonly Ratings?: readonly { readonly Source: string; readonly Value: string }[];
  readonly tomatoMeter?: string;
  readonly tomatoImage?: string;
  readonly tomatoRating?: string;
  readonly tomatoReviews?: string;
  readonly tomatoFresh?: string;
  readonly tomatoRotten?: string;
  readonly tomatoConsensus?: string;
  readonly tomatoUserMeter?: string;
  readonly tomatoUserRating?: string;
  readonly tomatoUserReviews?: string;
  readonly tomatoURL?: string;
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

const DEFAULT_BASE_URL = "https://www.omdbapi.com";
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

/**
 * Typed client for the OMDb API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: "your-key" });
 * const movie = await client.search({ t: "Inception", plot: "full" });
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

  /** `GET /` - find a movie, series or episode by title, IMDb id or free-text search. */
  async search(params: SearchParams = {}, options: RequestOptions = {}): Promise<CombinedResult> {
    return this.request<CombinedResult>(
      "GET",
      "/",
      {
        t: params.t,
        i: params.i,
        s: params.s,
        y: params.y,
        type: params.type,
        plot: params.plot,
        tomatoes: params.tomatoes,
        r: params.r ?? "json",
        v: params.v,
        page: params.page,
        callback: params.callback,
        apikey: params.apikey ?? this.apiKey,
        ...params.params,
      },
      options
    );
  }

  /** Raw response text for `GET /` - useful for `r=xml` requests. */
  async searchRaw(
    params: SearchParams = {},
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request<string>(
      "GET",
      "/",
      {
        t: params.t,
        i: params.i,
        s: params.s,
        y: params.y,
        type: params.type,
        plot: params.plot,
        tomatoes: params.tomatoes,
        r: params.r ?? "xml",
        v: params.v,
        page: params.page,
        callback: params.callback,
        apikey: params.apikey ?? this.apiKey,
        ...params.params,
      },
      options,
      true
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Readonly<Record<string, QueryValue>>,
    options: RequestOptions,
    raw = false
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

        if (response.ok && raw) {
          return text as T;
        }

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
