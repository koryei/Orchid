/**
 * Zero-dependency TypeScript SDK for the TomTom Routing API
 * (`apisguru-apis-tomtom.com-routing-1.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Path template of the reachable-range operations. */
export const REACHABLE_RANGE_PATH =
  "/routing/{versionNumber}/calculateReachableRange/{origin}/{contentType}";

/** Path template of the calculate-route operations. */
export const ROUTE_PATH = "/routing/{versionNumber}/calculateRoute/{locations}/{contentType}";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: REACHABLE_RANGE_PATH, operationId: "calculateReachableRange" },
  { method: "POST", path: REACHABLE_RANGE_PATH, operationId: "calculateReachableRangePost" },
  { method: "GET", path: ROUTE_PATH, operationId: "calculateRoute" },
  { method: "POST", path: ROUTE_PATH, operationId: "calculateRoutePost" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query-string parameters of the routing operations. */
export type QueryParams = Readonly<Record<string, QueryValue>>;

/** Representation requested for the response body. */
export type ContentType = "xml" | "json" | "jsonp";

/**
 * Parsed response payload: JSON objects are decoded, XML/JSONP and any
 * non-object JSON body is returned verbatim as text.
 */
export type RoutingPayload = Record<string, unknown> | string;

/** Corner coordinate of an avoided rectangle or a supporting point. */
export interface Coordinate {
  readonly latitude: string | number;
  readonly longitude: string | number;
}

/** Axis-aligned rectangle the route must avoid. */
export interface AvoidRectangle {
  readonly northEastCorner: Coordinate;
  readonly southWestCorner: Coordinate;
}

/** Geographic areas the route must avoid. */
export interface AvoidAreas {
  readonly rectangles?: readonly AvoidRectangle[];
}

/** Body accepted by the POST variants of the routing operations. */
export interface PostDataParameters {
  readonly supportingPoints?: readonly Coordinate[];
  readonly allowVignette?: readonly string[];
  readonly avoidVignette?: readonly string[];
  readonly avoidAreas?: AvoidAreas;
}

/** Body of `POST .../calculateRoute/...`. */
export type CalculateRoutePostData = PostDataParameters;

/** Body of `POST .../calculateReachableRange/...`. */
export type CalculateReachableRangePostData = PostDataParameters;

/** Path parameters shared by every routing operation. */
export interface RoutingPath {
  /** Service version number, currently `1`. */
  readonly versionNumber: number;
  /** Response representation: `xml`, `json` or `jsonp`. */
  readonly contentType: ContentType;
}

/** Path parameters of the reachable-range operations. */
export interface ReachableRangePath extends RoutingPath {
  /** Origin point as `latitude,longitude`, e.g. `52.50931,13.42936`. */
  readonly origin: string;
}

/** Path parameters of the calculate-route operations. */
export interface RoutePath extends RoutingPath {
  /** Waypoints separated by `:`, each `latitude,longitude`. */
  readonly locations: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** TomTom API key sent as the `key` query parameter. */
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
  /** Caller signal forwarded to the underlying request. */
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

const DEFAULT_BASE_URL = "https://api.tomtom.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Reject header values that could inject extra header lines. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Reject path traversal attempts and percent-encode a path parameter. */
export function sanitizePathParam(value: string | number): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.toLowerCase().includes("%2e")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parsePayload(text: string, contentType: string | null, status: number, ok: boolean): RoutingPayload {
  if (text.length === 0) {
    return "";
  }
  const looksJson = contentType === null || contentType.toLowerCase().includes("json");
  if (!looksJson) {
    return text;
  }
  try {
    const parsed: unknown = JSON.parse(text);
    if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return text;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the TomTom Routing API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.TOMTOM_API_KEY });
 * const range = await client.calculateReachableRange(
 *   { versionNumber: 1, origin: "52.50931,13.42936", contentType: "json" },
 *   { fuelBudgetInLiters: 10 }
 * );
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
  buildUrl(
    pathTemplate: string,
    pathParams: Readonly<Record<string, string | number>> = {},
    query: QueryParams = {}
  ): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const url = new URL(`${base}${resolved.startsWith("/") ? resolved : `/${resolved}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (this.apiKey !== undefined) {
      url.searchParams.set("key", this.apiKey);
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /routing/{versionNumber}/calculateReachableRange/{origin}/{contentType}`. */
  calculateReachableRange(
    path: ReachableRangePath,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<RoutingPayload> {
    return this.request(
      "GET",
      REACHABLE_RANGE_PATH,
      { versionNumber: path.versionNumber, origin: path.origin, contentType: path.contentType },
      query,
      undefined,
      options
    );
  }

  /** `POST /routing/{versionNumber}/calculateReachableRange/{origin}/{contentType}`. */
  calculateReachableRangePost(
    path: ReachableRangePath,
    body: CalculateReachableRangePostData = {},
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<RoutingPayload> {
    return this.request(
      "POST",
      REACHABLE_RANGE_PATH,
      { versionNumber: path.versionNumber, origin: path.origin, contentType: path.contentType },
      query,
      body,
      options
    );
  }

  /** `GET /routing/{versionNumber}/calculateRoute/{locations}/{contentType}`. */
  calculateRoute(
    path: RoutePath,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<RoutingPayload> {
    return this.request(
      "GET",
      ROUTE_PATH,
      { versionNumber: path.versionNumber, locations: path.locations, contentType: path.contentType },
      query,
      undefined,
      options
    );
  }

  /** `POST /routing/{versionNumber}/calculateRoute/{locations}/{contentType}`. */
  calculateRoutePost(
    path: RoutePath,
    body: CalculateRoutePostData = {},
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<RoutingPayload> {
    return this.request(
      "POST",
      ROUTE_PATH,
      { versionNumber: path.versionNumber, locations: path.locations, contentType: path.contentType },
      query,
      body,
      options
    );
  }

  private async request(
    method: string,
    pathTemplate: string,
    pathParams: Readonly<Record<string, string | number>>,
    query: QueryParams,
    body: unknown,
    options: RequestOptions
  ): Promise<RoutingPayload> {
    const url = this.buildUrl(pathTemplate, pathParams, query);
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
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parsePayload(text, response.headers.get("Content-Type"), response.status, response.ok);

        if (response.ok) {
          return parsed;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
