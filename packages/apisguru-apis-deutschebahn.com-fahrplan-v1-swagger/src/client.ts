/**
 * Zero-dependency TypeScript SDK for the Deutsche Bahn Fahrplan (timetable) API
 * (`apisguru-apis-deutschebahn.com-fahrplan-v1-swagger`).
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
  { method: "GET", path: "/arrivalBoard/{id}", operationId: "getArrivalBoard" },
  { method: "GET", path: "/departureBoard/{id}", operationId: "getDepartureBoard" },
  { method: "GET", path: "/journeyDetails/{id}", operationId: "getJourneyDetails" },
  { method: "GET", path: "/location/{name}", operationId: "getLocation" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** One board entry (arrival or departure) of a station. */
export interface Board {
  readonly name: string;
  readonly type: string;
  readonly boardId: string;
  readonly stopId: string;
  readonly stopName: string;
  readonly dateTime: string;
  readonly origin: string;
  readonly track: string;
  readonly detailsId: string;
}

/** Response of the arrival and departure board endpoints. */
export interface BoardResponse {
  readonly boards: readonly Board[];
}

/** One stop of a journey. */
export interface TrainLocation {
  readonly stopId: string;
  readonly stopName: string;
  readonly lat: number;
  readonly lon: number;
  readonly arrTime: string;
  readonly depTime: string;
  readonly train: string;
  readonly type: string;
  readonly operator: string;
}

/** Response of the journey details endpoint. */
export interface JourneyResponse {
  readonly train_locs: readonly TrainLocation[];
}

/** A station or point of interest resolved by name. */
export interface Location {
  readonly id: string;
  readonly lat: number;
  readonly lon: number;
  readonly name: string;
}

/** Response of the location endpoint. */
export interface LocationResponse {
  readonly locations: readonly Location[];
}

/** Error payload returned by the Fahrplan API. */
export interface ErrorModel {
  readonly code: number;
  readonly message: string;
  readonly internal_code?: number;
  readonly internal_message?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional bearer token for the restricted Fahrplan plan. */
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

/** Parameters of the arrival board endpoint. */
export interface ArrivalBoardParams {
  /** Location id, as returned by the location endpoint. */
  id: string;
  /** Date and time in ISO-8601 format, e.g. 2017-04-01T10:30. */
  date: string;
}

/** Parameters of the departure board endpoint. */
export interface DepartureBoardParams {
  /** Location id, as returned by the location endpoint. */
  id: string;
  /** Date and time in ISO-8601 format, e.g. 2017-04-01T10:30. */
  date: string;
}

/** Parameters of the journey details endpoint. */
export interface JourneyDetailsParams {
  /** Journey id taken from `detailsId` of an arrival or departure board. */
  id: string;
}

/** Parameters of the location endpoint. */
export interface LocationParams {
  /** Name or name fragment of a location. */
  name: string;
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

const DEFAULT_BASE_URL = "https://api.deutschebahn.com/freeplan/v1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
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
 * Typed client for the Deutsche Bahn Fahrplan API.
 *
 * @example
 * const client = new OrchidClient();
 * const { locations } = await client.getLocation({ name: "Frankfurt(Main)Hbf" });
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

  /** Fill `{param}` placeholders of an OpenAPI path template. */
  static fillPath(template: string, params: Record<string, string>): string {
    return template.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
      const value = params[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodePathSegment(value);
    });
  }

  /** `GET /arrivalBoard/{id}` — arrival board of a location at a date and time. */
  async getArrivalBoard(params: ArrivalBoardParams, options: RequestOptions = {}): Promise<BoardResponse> {
    const path = OrchidClient.fillPath("/arrivalBoard/{id}", { id: params.id });
    return this.request<BoardResponse>("GET", path, { date: params.date }, options);
  }

  /** `GET /departureBoard/{id}` — departure board of a location at a date and time. */
  async getDepartureBoard(
    params: DepartureBoardParams,
    options: RequestOptions = {}
  ): Promise<BoardResponse> {
    const path = OrchidClient.fillPath("/departureBoard/{id}", { id: params.id });
    return this.request<BoardResponse>("GET", path, { date: params.date }, options);
  }

  /** `GET /journeyDetails/{id}` — stops and details of a single journey. */
  async getJourneyDetails(
    params: JourneyDetailsParams,
    options: RequestOptions = {}
  ): Promise<JourneyResponse> {
    const path = OrchidClient.fillPath("/journeyDetails/{id}", { id: params.id });
    return this.request<JourneyResponse>("GET", path, {}, options);
  }

  /** `GET /location/{name}` — locations matching a name or name fragment. */
  async getLocation(params: LocationParams, options: RequestOptions = {}): Promise<LocationResponse> {
    const path = OrchidClient.fillPath("/location/{name}", { name: params.name });
    return this.request<LocationResponse>("GET", path, {}, options);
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
