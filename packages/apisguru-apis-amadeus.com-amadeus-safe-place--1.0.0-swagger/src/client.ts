/**
 * Zero-dependency TypeScript SDK for the Amadeus Safe Place API
 * (`apisguru-apis-amadeus.com-amadeus-safe-place--1.0.0-swagger`).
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
  { method: "GET", path: "/safety/safety-rated-locations", operationId: "getSafetyRanking" },
  { method: "GET", path: "/safety/safety-rated-locations/by-square", operationId: "getSafetyRankBySquare" },
  {
    method: "GET",
    path: "/safety/safety-rated-locations/{safety-rated-locationId}",
    operationId: "getLocationSafetyRanking",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Geographic coordinates of a location. */
export interface GeoCode {
  readonly latitude?: number;
  readonly longitude?: number;
}

/** Hypermedia links attached to a resource. */
export interface Links {
  readonly href: string;
  readonly count?: number;
  readonly methods?: readonly string[];
}

/** Pagination metadata of a collection response. */
export interface CollectionMeta {
  readonly count?: number;
  readonly links?: {
    readonly first?: string;
    readonly last?: string;
    readonly next?: string;
    readonly previous?: string;
    readonly self?: string;
    readonly up?: string;
  };
}

/** One entry of the `errors` array of an Amadeus error payload. */
export interface Issue {
  readonly code?: number;
  readonly detail?: string;
  readonly status?: number;
  readonly title?: string;
  readonly source?: {
    readonly example?: string;
    readonly parameter?: string;
    readonly pointer?: string;
  };
}

/** Safety score breakdown of a location (1 = safe .. 100 = dangerous). */
export interface SafetyScore {
  readonly lgbtq?: number;
  readonly medical?: number;
  readonly overall?: number;
  readonly physicalHarm?: number;
  readonly politicalFreedom?: number;
  readonly theft?: number;
  readonly women?: number;
}

/** A location returned by the safety rated locations endpoints. */
export interface SafetyRatedLocation {
  readonly id?: string;
  readonly name?: string;
  readonly subType?: string;
  readonly type?: string;
  readonly geoCode?: GeoCode;
  readonly self?: Links;
  readonly safetyScore?: SafetyScore;
  readonly safetyScores?: SafetyScore;
}

/** Single-location response envelope. */
export interface SafetyRatedLocationResponse {
  readonly data: SafetyRatedLocation;
  readonly meta?: CollectionMeta;
  readonly warnings?: readonly Issue[];
}

/** Collection response envelope. */
export interface SafetyRatedLocationListResponse {
  readonly data: readonly SafetyRatedLocation[];
  readonly meta?: CollectionMeta;
  readonly warnings?: readonly Issue[];
}

/** Query parameters of `GET /safety/safety-rated-locations`. */
export interface SafetyRankingParams {
  readonly latitude: number;
  readonly longitude: number;
  /** Radius of the search in kilometres (0..20, defaults to 1). */
  readonly radius?: number;
  /** Maximum items in one page. */
  readonly pageLimit?: number;
  /** Start index of the requested page. */
  readonly pageOffset?: number;
}

/** Query parameters of `GET /safety/safety-rated-locations/by-square`. */
export interface SafetyRankBySquareParams {
  readonly north: number;
  readonly west: number;
  readonly south: number;
  readonly east: number;
  /** Maximum items in one page. */
  readonly pageLimit?: number;
  /** Start index of the requested page. */
  readonly pageOffset?: number;
}

/** Path parameters of `GET /safety/safety-rated-locations/{safety-rated-locationId}`. */
export interface LocationSafetyRankingParams {
  readonly safetyRatedLocationId: string;
  /** Maximum items in one page. */
  readonly pageLimit?: number;
  /** Start index of the requested page. */
  readonly pageOffset?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional OAuth bearer token sent as the `Authorization` header. */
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

const DEFAULT_BASE_URL = "https://test.api.amadeus.com/v1";
const ACCEPT = "application/vnd.amadeus+json";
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
 * Typed client for the Amadeus Safe Place API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AMADEUS_TOKEN });
 * const page = await client.getSafetyRanking({ latitude: 41.397, longitude: 2.16 });
 */
export class OrchidClient {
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

  /** `GET /safety/safety-rated-locations` — safety rating for a location and radius. */
  async getSafetyRanking(
    params: SafetyRankingParams,
    options: RequestOptions = {}
  ): Promise<SafetyRatedLocationListResponse> {
    return this.request<SafetyRatedLocationListResponse>(
      "GET",
      "/safety/safety-rated-locations",
      {
        latitude: params.latitude,
        longitude: params.longitude,
        radius: params.radius,
        "page[limit]": params.pageLimit,
        "page[offset]": params.pageOffset,
      },
      options
    );
  }

  /** `GET /safety/safety-rated-locations/by-square` — safety rating of a bounding box. */
  async getSafetyRankBySquare(
    params: SafetyRankBySquareParams,
    options: RequestOptions = {}
  ): Promise<SafetyRatedLocationListResponse> {
    return this.request<SafetyRatedLocationListResponse>(
      "GET",
      "/safety/safety-rated-locations/by-square",
      {
        north: params.north,
        west: params.west,
        south: params.south,
        east: params.east,
        "page[limit]": params.pageLimit,
        "page[offset]": params.pageOffset,
      },
      options
    );
  }

  /** `GET /safety/safety-rated-locations/{safety-rated-locationId}` — safety info by id. */
  async getLocationSafetyRanking(
    params: LocationSafetyRankingParams,
    options: RequestOptions = {}
  ): Promise<SafetyRatedLocationResponse> {
    const id = encodeURIComponent(params.safetyRatedLocationId);
    return this.request<SafetyRatedLocationResponse>(
      "GET",
      `/safety/safety-rated-locations/${id}`,
      { "page[limit]": params.pageLimit, "page[offset]": params.pageOffset },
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
        headers.set("Accept", ACCEPT);
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }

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
