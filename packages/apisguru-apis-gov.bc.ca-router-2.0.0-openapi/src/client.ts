/**
 * Zero-dependency TypeScript SDK for the BC Route Planner REST API
 * (`apisguru-apis-gov.bc.ca-router-2.0.0-openapi`).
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
  { method: "GET", path: "/directions.{outputFormat}", operationId: "getDirections" },
  { method: "POST", path: "/directions.{outputFormat}", operationId: "postDirections" },
  { method: "GET", path: "/distance.{outputFormat}", operationId: "getDistance" },
  { method: "POST", path: "/distance.{outputFormat}", operationId: "postDistance" },
  { method: "GET", path: "/distance/betweenPairs.{outputFormat}", operationId: "getDistanceBetweenPairs" },
  { method: "POST", path: "/distance/betweenPairs.{outputFormat}", operationId: "postDistanceBetweenPairs" },
  { method: "GET", path: "/optimalDirections.{outputFormat}", operationId: "getOptimalDirections" },
  { method: "POST", path: "/optimalDirections.{outputFormat}", operationId: "postOptimalDirections" },
  { method: "GET", path: "/optimalRoute.{outputFormat}", operationId: "getOptimalRoute" },
  { method: "POST", path: "/optimalRoute.{outputFormat}", operationId: "postOptimalRoute" },
  { method: "GET", path: "/route.{outputFormat}", operationId: "getRoute" },
  { method: "POST", path: "/route.{outputFormat}", operationId: "postRoute" },
  { method: "GET", path: "/truck/directions.{outputFormat}", operationId: "getTruckDirections" },
  { method: "POST", path: "/truck/directions.{outputFormat}", operationId: "postTruckDirections" },
  { method: "GET", path: "/truck/distance.{outputFormat}", operationId: "getTruckDistance" },
  { method: "POST", path: "/truck/distance.{outputFormat}", operationId: "postTruckDistance" },
  {
    method: "GET",
    path: "/truck/distance/betweenPairs.{outputFormat}",
    operationId: "getTruckDistanceBetweenPairs",
  },
  {
    method: "POST",
    path: "/truck/distance/betweenPairs.{outputFormat}",
    operationId: "postTruckDistanceBetweenPairs",
  },
  { method: "GET", path: "/truck/optimalDirections.{outputFormat}", operationId: "getTruckOptimalDirections" },
  { method: "POST", path: "/truck/optimalDirections.{outputFormat}", operationId: "postTruckOptimalDirections" },
  { method: "GET", path: "/truck/optimalRoute.{outputFormat}", operationId: "getTruckOptimalRoute" },
  { method: "POST", path: "/truck/optimalRoute.{outputFormat}", operationId: "postTruckOptimalRoute" },
  { method: "GET", path: "/truck/route.{outputFormat}", operationId: "getTruckRoute" },
  { method: "POST", path: "/truck/route.{outputFormat}", operationId: "postTruckRoute" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query-string parameters keyed by OpenAPI parameter name. */
export type QueryParams = Readonly<Record<string, QueryValue>>;

/** Output format path parameter for directions/distance/route endpoints. */
export type OutputFormat = "json" | "kml" | "html";

/** Output format path parameter for the between-pairs endpoints. */
export type PairOutputFormat = "json" | "html";

/** Routing criteria to optimize. */
export type Criteria = "shortest" | "fastest";

/** Distance unit of measure. */
export type DistanceUnit = "km" | "mi";

/** EPSG code of the spatial reference system used for output geometries. */
export type OutputSrs = 4326 | 4269 | 3005 | 26907 | 26908 | 26909 | 26910 | 26911;

/** Parameters shared by every planner endpoint. */
export type PlannerQuery = {
  /** A list of any number of route points in start to end order, comma separated. */
  points?: string;
  outputSRS?: OutputSrs;
  criteria?: Criteria;
  distanceUnit?: DistanceUnit;
  roundTrip?: boolean;
  /** RFC 3339 departure timestamp, e.g. `2019-02-28T11:36:00-08:00`. */
  departure?: string;
  correctSide?: boolean;
  /** Comma-separated time-related modules to disable, e.g. `sc,tf,ev,td`. */
  disable?: string;
  routeDescription?: string;
};

/** Parameters of the `points` based endpoints (points are required). */
export type RouteQuery = PlannerQuery & { points: string };

/** Parameters of the truck endpoints. */
export type TruckRouteQuery = RouteQuery & {
  truckRouteMultiplier?: number;
  /** Comma-separated partition values: `isTruckRoute`, `isFerry`, `locality`. */
  partition?: string;
};

/** Parameters of the between-pairs endpoints. */
export type PairQuery = {
  fromPoints: string;
  toPoints: string;
  maxPairs?: number;
  outputSRS?: OutputSrs;
  criteria?: Criteria;
  distanceUnit?: DistanceUnit;
  departure?: string;
  correctSide?: boolean;
  disable?: string;
  routeDescription?: string;
};

/** Decoded JSON payload; fields are documented per endpoint in the OpenAPI document. */
export type RouteResponse = Record<string, unknown>;

/** JSON payload for `json` output, or the raw body for `kml`/`html` output. */
export type RouteResult = RouteResponse | string;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the production server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent in the `apikey` header. */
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

/** Production server of the OpenAPI document. */
export const DEFAULT_BASE_URL = "https://router.api.gov.bc.ca";

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function isObject(value: unknown): value is RouteResponse {
  return typeof value === "object" && value !== null;
}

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

function parsePayload(text: string, contentType: string, ok: boolean): RouteResult {
  if (text.length === 0) {
    return {};
  }
  if (contentType.includes("json") || text.trimStart().startsWith("{") || text.trimStart().startsWith("[")) {
    try {
      const decoded: unknown = JSON.parse(text);
      if (isObject(decoded)) {
        return decoded;
      }
      return text;
    } catch {
      if (ok) {
        throw new ApiError("Malformed JSON response", 200, text);
      }
      return text;
    }
  }
  return text;
}

/**
 * Typed client for the BC Route Planner REST API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.BC_ROUTER_API_KEY });
 * const route = await client.getRoute("json", { points: "-123.36962,48.40892,-123.355745,48.426206" });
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
  buildUrl(path: string, query: QueryParams = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute any operation of {@link SDK_ENDPOINTS} by `operationId`. */
  async call(
    operationId: string,
    params: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<RouteResult> {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!endpoint) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const remaining: Record<string, QueryValue> = { ...params };
    const path = endpoint.path.replace(/\{(\w+)\}/g, (_match, name: string) => {
      const value = remaining[name];
      delete remaining[name];
      if (value === undefined || value === null || value === "") {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(String(value));
    });
    return this.send(endpoint.method, path, remaining, options);
  }

  /** `GET /directions.{outputFormat}` */
  getDirections(outputFormat: OutputFormat, query: RouteQuery, options?: RequestOptions): Promise<RouteResult> {
    return this.call("getDirections", { ...query, outputFormat }, options);
  }

  /** `POST /directions.{outputFormat}` */
  postDirections(outputFormat: OutputFormat, query: RouteQuery, options?: RequestOptions): Promise<RouteResult> {
    return this.call("postDirections", { ...query, outputFormat }, options);
  }

  /** `GET /distance.{outputFormat}` */
  getDistance(outputFormat: OutputFormat, query: RouteQuery, options?: RequestOptions): Promise<RouteResult> {
    return this.call("getDistance", { ...query, outputFormat }, options);
  }

  /** `POST /distance.{outputFormat}` */
  postDistance(outputFormat: OutputFormat, query: RouteQuery, options?: RequestOptions): Promise<RouteResult> {
    return this.call("postDistance", { ...query, outputFormat }, options);
  }

  /** `GET /distance/betweenPairs.{outputFormat}` */
  getDistanceBetweenPairs(
    outputFormat: PairOutputFormat,
    query: PairQuery,
    options?: RequestOptions
  ): Promise<RouteResult> {
    return this.call("getDistanceBetweenPairs", { ...query, outputFormat }, options);
  }

  /** `POST /distance/betweenPairs.{outputFormat}` */
  postDistanceBetweenPairs(
    outputFormat: PairOutputFormat,
    query: PairQuery,
    options?: RequestOptions
  ): Promise<RouteResult> {
    return this.call("postDistanceBetweenPairs", { ...query, outputFormat }, options);
  }

  /** `GET /optimalDirections.{outputFormat}` */
  getOptimalDirections(
    outputFormat: OutputFormat,
    query: RouteQuery,
    options?: RequestOptions
  ): Promise<RouteResult> {
    return this.call("getOptimalDirections", { ...query, outputFormat }, options);
  }

  /** `POST /optimalDirections.{outputFormat}` */
  postOptimalDirections(
    outputFormat: OutputFormat,
    query: RouteQuery,
    options?: RequestOptions
  ): Promise<RouteResult> {
    return this.call("postOptimalDirections", { ...query, outputFormat }, options);
  }

  /** `GET /optimalRoute.{outputFormat}` */
  getOptimalRoute(outputFormat: OutputFormat, query: RouteQuery, options?: RequestOptions): Promise<RouteResult> {
    return this.call("getOptimalRoute", { ...query, outputFormat }, options);
  }

  /** `POST /optimalRoute.{outputFormat}` */
  postOptimalRoute(outputFormat: OutputFormat, query: RouteQuery, options?: RequestOptions): Promise<RouteResult> {
    return this.call("postOptimalRoute", { ...query, outputFormat }, options);
  }

  /** `GET /route.{outputFormat}` */
  getRoute(outputFormat: OutputFormat, query: RouteQuery, options?: RequestOptions): Promise<RouteResult> {
    return this.call("getRoute", { ...query, outputFormat }, options);
  }

  /** `POST /route.{outputFormat}` */
  postRoute(outputFormat: OutputFormat, query: RouteQuery, options?: RequestOptions): Promise<RouteResult> {
    return this.call("postRoute", { ...query, outputFormat }, options);
  }

  /** `GET /truck/directions.{outputFormat}` */
  getTruckDirections(
    outputFormat: OutputFormat,
    query: TruckRouteQuery,
    options?: RequestOptions
  ): Promise<RouteResult> {
    return this.call("getTruckDirections", { ...query, outputFormat }, options);
  }

  /** `POST /truck/directions.{outputFormat}` */
  postTruckDirections(
    outputFormat: OutputFormat,
    query: TruckRouteQuery,
    options?: RequestOptions
  ): Promise<RouteResult> {
    return this.call("postTruckDirections", { ...query, outputFormat }, options);
  }

  /** `GET /truck/distance.{outputFormat}` */
  getTruckDistance(
    outputFormat: OutputFormat,
    query: TruckRouteQuery,
    options?: RequestOptions
  ): Promise<RouteResult> {
    return this.call("getTruckDistance", { ...query, outputFormat }, options);
  }

  /** `POST /truck/distance.{outputFormat}` */
  postTruckDistance(
    outputFormat: OutputFormat,
    query: TruckRouteQuery,
    options?: RequestOptions
  ): Promise<RouteResult> {
    return this.call("postTruckDistance", { ...query, outputFormat }, options);
  }

  /** `GET /truck/distance/betweenPairs.{outputFormat}` */
  getTruckDistanceBetweenPairs(
    outputFormat: PairOutputFormat,
    query: PairQuery,
    options?: RequestOptions
  ): Promise<RouteResult> {
    return this.call("getTruckDistanceBetweenPairs", { ...query, outputFormat }, options);
  }

  /** `POST /truck/distance/betweenPairs.{outputFormat}` */
  postTruckDistanceBetweenPairs(
    outputFormat: PairOutputFormat,
    query: PairQuery,
    options?: RequestOptions
  ): Promise<RouteResult> {
    return this.call("postTruckDistanceBetweenPairs", { ...query, outputFormat }, options);
  }

  /** `GET /truck/optimalDirections.{outputFormat}` */
  getTruckOptimalDirections(
    outputFormat: OutputFormat,
    query: TruckRouteQuery,
    options?: RequestOptions
  ): Promise<RouteResult> {
    return this.call("getTruckOptimalDirections", { ...query, outputFormat }, options);
  }

  /** `POST /truck/optimalDirections.{outputFormat}` */
  postTruckOptimalDirections(
    outputFormat: OutputFormat,
    query: TruckRouteQuery,
    options?: RequestOptions
  ): Promise<RouteResult> {
    return this.call("postTruckOptimalDirections", { ...query, outputFormat }, options);
  }

  /** `GET /truck/optimalRoute.{outputFormat}` */
  getTruckOptimalRoute(
    outputFormat: OutputFormat,
    query: TruckRouteQuery,
    options?: RequestOptions
  ): Promise<RouteResult> {
    return this.call("getTruckOptimalRoute", { ...query, outputFormat }, options);
  }

  /** `POST /truck/optimalRoute.{outputFormat}` */
  postTruckOptimalRoute(
    outputFormat: OutputFormat,
    query: TruckRouteQuery,
    options?: RequestOptions
  ): Promise<RouteResult> {
    return this.call("postTruckOptimalRoute", { ...query, outputFormat }, options);
  }

  /** `GET /truck/route.{outputFormat}` */
  getTruckRoute(
    outputFormat: OutputFormat,
    query: TruckRouteQuery,
    options?: RequestOptions
  ): Promise<RouteResult> {
    return this.call("getTruckRoute", { ...query, outputFormat }, options);
  }

  /** `POST /truck/route.{outputFormat}` */
  postTruckRoute(
    outputFormat: OutputFormat,
    query: TruckRouteQuery,
    options?: RequestOptions
  ): Promise<RouteResult> {
    return this.call("postTruckRoute", { ...query, outputFormat }, options);
  }

  private async send(
    method: string,
    path: string,
    query: QueryParams,
    options: RequestOptions
  ): Promise<RouteResult> {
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
        if (this.apiKey !== undefined) {
          headers.set("apikey", sanitizeHeaderValue(this.apiKey));
        }
        headers.set("Accept", "application/json");
        if (method !== "GET") {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: method === "GET" ? undefined : JSON.stringify(query),
          signal: controller.signal,
        });
        const text = await response.text();
        const payload = parsePayload(text, response.headers.get("Content-Type") ?? "", response.ok);

        if (response.ok) {
          return payload;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, payload);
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
