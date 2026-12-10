/**
 * Zero-dependency TypeScript SDK for the Amadeus Tours and Activities API
 * (`apisguru-apis-amadeus.com-amadeus-tours-and-activities-1.0.2-swagger`).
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
  { method: "GET", path: "/shopping/activities", operationId: "ListActivities" },
  { method: "GET", path: "/shopping/activities/by-square", operationId: "ListActivitiesBySquare" },
  { method: "GET", path: "/shopping/activities/{activityId}", operationId: "GETActivity" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Geo position of an activity. */
export interface GeoCode {
  readonly latitude?: number;
  readonly longitude?: number;
}

/** Elementary price of an activity. */
export interface ElementaryPrice {
  readonly amount?: string;
  readonly currencyCode?: string;
}

/** Hypermedia link of a resource. */
export interface Link {
  readonly href?: string;
  readonly methods?: readonly ("GET" | "PUT" | "DELETE" | "POST" | "PATCH")[];
}

/** Activity description. */
export interface Activity {
  readonly bookingLink?: string;
  readonly description?: string;
  readonly geoCode?: GeoCode;
  readonly id?: string;
  readonly minimumDuration?: string;
  readonly name?: string;
  readonly pictures?: readonly string[];
  readonly price?: ElementaryPrice;
  readonly rating?: string;
  readonly self?: Link;
  readonly shortDescription?: string;
  readonly type?: string;
}

/** Pagination / navigation links of a collection. */
export interface CollectionLinks {
  readonly first?: string;
  readonly last?: string;
  readonly next?: string;
  readonly previous?: string;
  readonly self?: string;
  readonly up?: string;
}

/** Collection envelope metadata (also carries `self` on single-resource responses). */
export interface CollectionMeta {
  readonly count?: number;
  readonly links?: CollectionLinks;
  readonly self?: string;
}

/** Source reference of an API issue. */
export interface IssueSource {
  readonly example?: string;
  readonly parameter?: string;
  readonly pointer?: string;
}

/** An error or warning reported by the API. */
export interface Issue {
  readonly code?: number;
  readonly detail?: string;
  readonly source?: IssueSource;
  readonly status?: number;
  readonly title?: string;
}

/** Successful search payload (`GET /shopping/activities`). */
export interface ActivitiesSearchResponse {
  readonly data: readonly Activity[];
  readonly meta?: CollectionMeta;
  readonly warnings?: readonly Issue[];
}

/** Successful retrieve payload (`GET /shopping/activities/{activityId}`). */
export interface ActivityResponse {
  readonly data: Activity;
  readonly meta?: CollectionMeta;
  readonly warnings?: readonly Issue[];
}

/** Error payload returned for 400, 404 and 500 responses. */
export interface ActivitiesErrorResponse {
  readonly errors: readonly Issue[];
}

/** Query parameters of `GET /shopping/activities`. */
export interface ListActivitiesParams {
  /** Latitude of the searched location (decimal coordinates). */
  latitude: number;
  /** Longitude of the searched location (decimal coordinates). */
  longitude: number;
  /** Radius of the search in kilometres, from 0 to 20 (default 1). */
  radius?: number;
}

/** Query parameters of `GET /shopping/activities/by-square`. */
export interface ListActivitiesBySquareParams {
  /** Latitude north of the bounding box. */
  north: number;
  /** Longitude west of the bounding box. */
  west: number;
  /** Latitude south of the bounding box. */
  south: number;
  /** Longitude east of the bounding box. */
  east: number;
}

/** Path parameters of `GET /shopping/activities/{activityId}`. */
export interface GetActivityParams {
  /** Unique id of the activity, e.g. `23642`. */
  activityId: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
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

const DEFAULT_BASE_URL = "https://test.api.amadeus.com/v1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const JSON_CONTENT_TYPE = "application/vnd.amadeus+json";
const MAX_RADIUS_KM = 20;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function assertCoordinate(value: number, name: string, limit: number): number {
  if (!Number.isFinite(value) || value < -limit || value > limit) {
    throw new Error(`Invalid ${name} "${String(value)}": expected a number between -${limit} and ${limit}`);
  }
  return value;
}

function assertRadius(radius: number): number {
  if (!Number.isFinite(radius) || radius < 0 || radius > MAX_RADIUS_KM) {
    throw new Error(`Invalid radius "${String(radius)}": expected a number between 0 and ${MAX_RADIUS_KM}`);
  }
  return radius;
}

function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Missing required path parameter: activityId");
  }
  if (/[/\\]|\.\./.test(raw) || /%2e|%2f|%5c/i.test(raw) || /[\r\n]/.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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
 * Typed client for the Amadeus Tours and Activities API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AMADEUS_TOKEN });
 * const activities = await client.listActivities({ latitude: 41.397158, longitude: 2.160873 });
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
   * `GET /shopping/activities` — returns the activities around a given
   * location, within an optional radius expressed in kilometres.
   */
  async listActivities(
    params: ListActivitiesParams,
    options: RequestOptions = {}
  ): Promise<ActivitiesSearchResponse> {
    const latitude = assertCoordinate(params.latitude, "latitude", 90);
    const longitude = assertCoordinate(params.longitude, "longitude", 180);
    const radius = params.radius === undefined ? undefined : assertRadius(params.radius);
    return this.request<ActivitiesSearchResponse>(
      "GET",
      "/shopping/activities",
      { latitude, longitude, radius },
      options
    );
  }

  /**
   * `GET /shopping/activities/by-square` — returns the activities contained in
   * a bounding box defined by its north, west, south and east coordinates.
   */
  async listActivitiesBySquare(
    params: ListActivitiesBySquareParams,
    options: RequestOptions = {}
  ): Promise<ActivitiesSearchResponse> {
    const north = assertCoordinate(params.north, "north", 90);
    const west = assertCoordinate(params.west, "west", 180);
    const south = assertCoordinate(params.south, "south", 90);
    const east = assertCoordinate(params.east, "east", 180);
    if (north < south) {
      throw new Error("Invalid bounding box: north must be greater than or equal to south");
    }
    return this.request<ActivitiesSearchResponse>(
      "GET",
      "/shopping/activities/by-square",
      { north, west, south, east },
      options
    );
  }

  /** `GET /shopping/activities/{activityId}` — retrieves one activity by id. */
  async getActivity(
    params: GetActivityParams,
    options: RequestOptions = {}
  ): Promise<ActivityResponse> {
    const activityId = sanitizePathParam(params.activityId);
    return this.request<ActivityResponse>("GET", `/shopping/activities/${activityId}`, {}, options);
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
        headers.set("Accept", JSON_CONTENT_TYPE);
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
