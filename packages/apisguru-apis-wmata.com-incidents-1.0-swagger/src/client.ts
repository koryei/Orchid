/**
 * Zero-dependency TypeScript SDK for the WMATA Incidents API
 * (`apisguru-apis-wmata.com-incidents-1.0-swagger`).
 *
 * Rail, bus and elevator/escalator disruptions. Uses only Web Standards:
 * `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/BusIncidents", operationId: "getBusIncidentsXml" },
  { method: "GET", path: "/ElevatorIncidents", operationId: "getElevatorIncidentsXml" },
  { method: "GET", path: "/Incidents", operationId: "getRailIncidentsXml" },
  { method: "GET", path: "/json/BusIncidents", operationId: "getBusIncidentsJson" },
  { method: "GET", path: "/json/ElevatorIncidents", operationId: "getElevatorIncidentsJson" },
  { method: "GET", path: "/json/Incidents", operationId: "getRailIncidentsJson" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A reported bus delay or incident. */
export interface BusIncident {
  readonly DateUpdated?: string;
  readonly Description?: string;
  readonly IncidentID?: string;
  readonly IncidentType?: string;
  readonly RoutesAffected?: readonly string[];
}

/** A reported elevator/escalator outage. */
export interface ElevatorIncident {
  readonly DateOutOfServ?: string;
  readonly DateUpdated?: string;
  readonly DisplayOrder?: number;
  readonly EstimatedReturnToService?: string | null;
  readonly LocationDescription?: string;
  readonly StationCode?: string;
  readonly StationName?: string;
  readonly SymptomCode?: string | null;
  readonly SymptomDescription?: string;
  readonly TimeOutOfService?: string;
  readonly UnitName?: string;
  readonly UnitStatus?: string | null;
  readonly UnitType?: string;
}

/** A reported rail disruption or delay. */
export interface RailIncident {
  readonly DateUpdated?: string;
  readonly DelaySeverity?: string | null;
  readonly Description?: string;
  readonly EmergencyText?: string | null;
  readonly EndLocationFullName?: string | null;
  readonly IncidentID?: string;
  readonly IncidentType?: string;
  readonly LinesAffected?: string;
  readonly PassengerDelay?: number | null;
  readonly StartLocationFullName?: string | null;
}

/** JSON payload returned by `GET /json/BusIncidents`. */
export interface BusIncidentsResponse {
  readonly BusIncidents?: readonly BusIncident[];
}

/** JSON payload returned by `GET /json/ElevatorIncidents`. */
export interface ElevatorIncidentsResponse {
  readonly ElevatorIncidents?: readonly ElevatorIncident[];
}

/** JSON payload returned by `GET /json/Incidents`. */
export interface RailIncidentsResponse {
  readonly Incidents?: readonly RailIncident[];
}

/** Optional filters for the bus incident endpoints. */
export interface BusIncidentsParams {
  /** Base bus route, e.g. `90` (variations such as `90v1` are not recognised). */
  route?: string;
}

/** Optional filters for the elevator/escalator endpoints. */
export interface ElevatorIncidentsParams {
  /** Two-letter station code, e.g. `A03`. */
  stationCode?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the HTTPS server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional WMATA API key. */
  apiKey?: string;
  /** Where the API key is sent (default `header`, the `api_key` header). */
  apiKeyIn?: "header" | "query";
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

const DEFAULT_BASE_URL = "https://api.wmata.com/Incidents.svc";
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

function parseJsonBody(text: string, ok: boolean): unknown {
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
 * Typed client for the WMATA Incidents API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.WMATA_API_KEY });
 * const incidents = await client.getRailIncidentsJson();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly apiKeyIn: "header" | "query";
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.apiKeyIn = options.apiKeyIn ?? "header";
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
    const origin = new URL(base).origin;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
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

  /** `GET /BusIncidents` — bus incidents as XML. */
  getBusIncidentsXml(params: BusIncidentsParams = {}, options: RequestOptions = {}): Promise<string> {
    return this.requestText("/BusIncidents", { Route: params.route }, options);
  }

  /** `GET /ElevatorIncidents` — elevator/escalator outages as XML. */
  getElevatorIncidentsXml(
    params: ElevatorIncidentsParams = {},
    options: RequestOptions = {}
  ): Promise<string> {
    return this.requestText("/ElevatorIncidents", { StationCode: params.stationCode }, options);
  }

  /** `GET /Incidents` — rail incidents as XML. */
  getRailIncidentsXml(options: RequestOptions = {}): Promise<string> {
    return this.requestText("/Incidents", {}, options);
  }

  /** `GET /json/BusIncidents` — bus incidents as JSON. */
  getBusIncidentsJson(
    params: BusIncidentsParams = {},
    options: RequestOptions = {}
  ): Promise<BusIncidentsResponse> {
    return this.requestJson<BusIncidentsResponse>("/json/BusIncidents", { Route: params.route }, options);
  }

  /** `GET /json/ElevatorIncidents` — elevator/escalator outages as JSON. */
  getElevatorIncidentsJson(
    params: ElevatorIncidentsParams = {},
    options: RequestOptions = {}
  ): Promise<ElevatorIncidentsResponse> {
    return this.requestJson<ElevatorIncidentsResponse>(
      "/json/ElevatorIncidents",
      { StationCode: params.stationCode },
      options
    );
  }

  /** `GET /json/Incidents` — rail incidents as JSON. */
  getRailIncidentsJson(options: RequestOptions = {}): Promise<RailIncidentsResponse> {
    return this.requestJson<RailIncidentsResponse>("/json/Incidents", {}, options);
  }

  private requestJson<T>(
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    return this.request(path, query, options, (text, ok) => parseJsonBody(text, ok) as T);
  }

  private requestText(
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<string> {
    return this.request(path, query, options, (text) => text);
  }

  private async request<T>(
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    parse: (text: string, ok: boolean) => T
  ): Promise<T> {
    const withKey: Record<string, QueryValue> = { ...query };
    if (this.apiKey !== undefined && this.apiKeyIn === "query") {
      withKey.api_key = this.apiKey;
    }
    const url = this.buildUrl(path, withKey);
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
        if (this.apiKey !== undefined && this.apiKeyIn === "header") {
          headers.set("api_key", sanitizeHeaderValue(this.apiKey));
        }
        headers.set("Accept", "application/json, application/xml;q=0.9");

        const response = await this.fetchFn(url, { method: "GET", headers, signal: controller.signal });
        const text = await response.text();

        if (response.ok) {
          return parse(text, true);
        }
        const body = parseErrorBody(text);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for GET ${path}`, response.status, body);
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
    throw new Error(`Request failed: GET ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

function parseErrorBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
