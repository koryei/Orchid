/**
 * Zero-dependency TypeScript SDK for the departureboard.io API
 * (`apisguru-apis-departureboard.io-2.0-openapi`).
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
  { method: "GET", path: "/getArrivalsAndDeparturesByCRS/{CRS}", operationId: "getArrivalsAndDeparturesByCRS" },
  { method: "GET", path: "/getArrivalsByCRS/{CRS}", operationId: "getArrivalsByCRS" },
  { method: "GET", path: "/getDeparturesByCRS/{CRS}", operationId: "getDeparturesByCRS" },
  { method: "GET", path: "/getFastestDeparturesByCRS/{CRS}", operationId: "getFastestDeparturesByCRS" },
  { method: "GET", path: "/getNextDeparturesByCRS/{CRS}", operationId: "getNextDeparturesByCRS" },
  { method: "GET", path: "/getServiceDetailsByID/{serviceID}", operationId: "getServiceDetailsByID" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A calling point of a service. */
export interface CallingPoint {
  readonly locationName?: string;
  readonly crs?: string;
  readonly st?: string;
  readonly et?: string;
  readonly [key: string]: unknown;
}

/** A single train, bus or ferry service. */
export interface Service {
  readonly serviceID?: string;
  readonly sta?: string;
  readonly eta?: string;
  readonly std?: string;
  readonly etd?: string;
  readonly platform?: string;
  readonly operator?: string;
  readonly operatorCode?: string;
  readonly origin?: readonly CallingPoint[];
  readonly destination?: readonly CallingPoint[];
  readonly callingPoints?: readonly CallingPoint[];
  readonly [key: string]: unknown;
}

/** A station board payload returned by the arrivals and departures endpoints. */
export interface StationBoard {
  readonly generatedAt?: string;
  readonly locationName?: string;
  readonly crs?: string;
  readonly trainServices?: readonly Service[];
  readonly busServices?: readonly Service[];
  readonly ferryServices?: readonly Service[];
  readonly [key: string]: unknown;
}

/** Detailed information for one service, keyed by its URL-safe service ID. */
export interface ServiceDetails {
  readonly serviceID?: string;
  readonly generatedAt?: string;
  readonly origin?: readonly CallingPoint[];
  readonly destination?: readonly CallingPoint[];
  readonly callingPoints?: readonly CallingPoint[];
  readonly [key: string]: unknown;
}

/** Shared parameters accepted by the station board operations. */
export interface BoardParams {
  /** National Rail OpenLDBWS API key, whitelisted with departureboard.io. */
  apiKey: string;
  /** Maximum number of services to return (server default 10). */
  numServices?: number;
  /** Minutes to offset the query window by (-239 to 119). */
  timeOffset?: number;
  /** Size of the query window in minutes (server default 120). */
  timeWindow?: number;
  /** Include calling points for each service (server default true). */
  serviceDetails?: boolean;
  /** CRS code used to filter services. */
  filterStation?: string;
}

/** Parameters of the combined arrivals and departures operation. */
export interface ArrivalsAndDeparturesParams extends BoardParams {
  /** Direction of the filter: `from` or `to`. Required when `filterStation` is set. */
  filterType?: string;
}

/** Parameters of the fastest and next departure operations. */
export interface FilteredDeparturesParams {
  /** National Rail OpenLDBWS API key, whitelisted with departureboard.io. */
  apiKey: string;
  /** Comma separated destination CRS codes, up to 20 entries, e.g. `HAY,EAL,PAD`. */
  filterList: string;
  /** Minutes to offset the query window by (-239 to 119). */
  timeOffset?: number;
  /** Size of the query window in minutes (server default 120). */
  timeWindow?: number;
  /** Include calling points for each service (server default true). */
  serviceDetails?: boolean;
}

/** Parameters of the service details operation. */
export interface ServiceDetailsParams {
  /** National Rail OpenLDBWS API key, whitelisted with departureboard.io. */
  apiKey: string;
}

/** Constructor options for {@link DepartureBoardClient}. */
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
  /** Caller abort signal, forwarded to the underlying request. */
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

const DEFAULT_BASE_URL = "https://api.departureboard.io/api/v2.0";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function assertPathSegment(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  if (CONTROL_CHARS.test(value) || value.includes("..") || value.includes("/") || value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${name}`);
  }
  return value;
}

function assertCrs(crs: string): string {
  assertPathSegment("CRS", crs);
  if (!/^[A-Za-z0-9]{3}$/.test(crs)) {
    throw new Error(`CRS must be a 3 character station code, got "${crs}"`);
  }
  return crs.toUpperCase();
}

function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = values[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

function assertRange(name: string, value: number | undefined, min: number, max: number): void {
  if (value === undefined) {
    return;
  }
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`${name} must be an integer between ${min} and ${max}, got ${value}`);
  }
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
 * Typed client for the departureboard.io API.
 *
 * @example
 * const client = new DepartureBoardClient({ apiKey });
 * const board = await client.getDeparturesByCRS("KGX", { apiKey, numServices: 5 });
 */
export class DepartureBoardClient {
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

  /** `GET /getArrivalsAndDeparturesByCRS/{CRS}` — arrivals and departures for a station. */
  async getArrivalsAndDeparturesByCRS(
    crs: string,
    params: ArrivalsAndDeparturesParams,
    options: RequestOptions = {}
  ): Promise<StationBoard> {
    return this.board("/getArrivalsAndDeparturesByCRS/{CRS}", assertCrs(crs), {
      ...this.boardQuery(params),
      filterType: params.filterType,
    }, options);
  }

  /** `GET /getArrivalsByCRS/{CRS}` — services arriving at a station. */
  async getArrivalsByCRS(crs: string, params: BoardParams, options: RequestOptions = {}): Promise<StationBoard> {
    return this.board("/getArrivalsByCRS/{CRS}", assertCrs(crs), this.boardQuery(params), options);
  }

  /** `GET /getDeparturesByCRS/{CRS}` — services departing from a station. */
  async getDeparturesByCRS(crs: string, params: BoardParams, options: RequestOptions = {}): Promise<StationBoard> {
    return this.board("/getDeparturesByCRS/{CRS}", assertCrs(crs), this.boardQuery(params), options);
  }

  /** `GET /getFastestDeparturesByCRS/{CRS}` — fastest service to each destination. */
  async getFastestDeparturesByCRS(
    crs: string,
    params: FilteredDeparturesParams,
    options: RequestOptions = {}
  ): Promise<StationBoard> {
    return this.board("/getFastestDeparturesByCRS/{CRS}", assertCrs(crs), this.filteredQuery(params), options);
  }

  /** `GET /getNextDeparturesByCRS/{CRS}` — next service to each destination. */
  async getNextDeparturesByCRS(
    crs: string,
    params: FilteredDeparturesParams,
    options: RequestOptions = {}
  ): Promise<StationBoard> {
    return this.board("/getNextDeparturesByCRS/{CRS}", assertCrs(crs), this.filteredQuery(params), options);
  }

  /** `GET /getServiceDetailsByID/{serviceID}` — details of one service by URL-safe ID. */
  async getServiceDetailsByID(
    serviceID: string,
    params: ServiceDetailsParams,
    options: RequestOptions = {}
  ): Promise<ServiceDetails> {
    const safeId = assertPathSegment("serviceID", serviceID);
    return this.request<ServiceDetails>(
      "GET",
      fillPath("/getServiceDetailsByID/{serviceID}", { serviceID: safeId }),
      { apiKey: params.apiKey },
      options
    );
  }

  private boardQuery(params: BoardParams): Record<string, QueryValue> {
    assertRange("numServices", params.numServices, 1, 10_000);
    assertRange("timeOffset", params.timeOffset, -239, 119);
    assertRange("timeWindow", params.timeWindow, 0, 1_440);
    return {
      apiKey: params.apiKey,
      numServices: params.numServices,
      timeOffset: params.timeOffset,
      timeWindow: params.timeWindow,
      serviceDetails: params.serviceDetails,
      filterStation: params.filterStation,
    };
  }

  private filteredQuery(params: FilteredDeparturesParams): Record<string, QueryValue> {
    assertRange("timeOffset", params.timeOffset, -239, 119);
    assertRange("timeWindow", params.timeWindow, 0, 1_440);
    if (params.filterList.length === 0) {
      throw new Error("filterList must contain at least one CRS code");
    }
    return {
      apiKey: params.apiKey,
      filterList: params.filterList,
      timeOffset: params.timeOffset,
      timeWindow: params.timeWindow,
      serviceDetails: params.serviceDetails,
    };
  }

  private async board(
    template: string,
    crs: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<StationBoard> {
    return this.request<StationBoard>("GET", fillPath(template, { CRS: crs }), query, options);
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

/** Convenience factory mirroring `new DepartureBoardClient(options)`. */
export function createClient(options: ClientOptions = {}): DepartureBoardClient {
  return new DepartureBoardClient(options);
}
