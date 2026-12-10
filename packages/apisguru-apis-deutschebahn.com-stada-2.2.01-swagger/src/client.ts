/**
 * Zero-dependency TypeScript SDK for the DB Station&Service
 * Stationsdatenbereitstellung (StaDa) API
 * (`apisguru-apis-deutschebahn.com-stada-2.2.01-swagger`).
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
  { method: "GET", path: "/stations", operationId: "getStations" },
  { method: "GET", path: "/stations/{id}", operationId: "getStationById" },
  { method: "GET", path: "/szentralen", operationId: "getSZentralen" },
  { method: "GET", path: "/szentralen/{id}", operationId: "getSZentraleById" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter (arrays repeat the parameter). */
export type QueryValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | readonly (string | number)[];

/** GEOJSON point of a station location (WGS84). */
export interface GeographicPoint {
  readonly type?: string;
  readonly coordinates?: readonly number[];
}

/** Station related EVA number. */
export interface EVANumber {
  readonly number?: number;
  readonly isMain?: boolean;
  readonly geographicCoordinate?: GeographicPoint;
}

/** Unique identifier of a Betriebsstelle according to RiL100. */
export interface RiL100Identifier {
  readonly rilIdentifier?: string;
  readonly isMain?: boolean;
  readonly hasSteamPermission?: boolean;
  readonly geographicCoordinate?: GeographicPoint;
}

/** Postal address of a facility. */
export interface Address {
  readonly city?: string;
  readonly houseNumber?: string;
  readonly street?: string;
  readonly zipcode?: number;
}

/** Period of time from/to. */
export interface OpeningHours {
  readonly fromTime?: string;
  readonly toTime?: string;
}

/** Weekly opening schedule. */
export interface Schedule {
  readonly monday?: OpeningHours;
  readonly tuesday?: OpeningHours;
  readonly wednesday?: OpeningHours;
  readonly thursday?: OpeningHours;
  readonly friday?: OpeningHours;
  readonly saturday?: OpeningHours;
  readonly sunday?: OpeningHours;
  readonly holiday?: OpeningHours;
}

/** Reference to a regional department of Station&Service. */
export interface RegionalBereichRef {
  readonly name?: string;
  readonly number?: number;
  readonly shortName?: string;
}

/** Reference to a 3-S-Zentrale. */
export interface SZentraleRef {
  readonly name?: string;
  readonly number?: number;
  readonly publicPhoneNumber?: string;
}

/** Reference to a station management. */
export interface StationManagementRef {
  readonly name?: string;
  readonly number?: number;
}

/** Timetable office contact information. */
export interface TimetableOffice {
  readonly name?: string;
  readonly email?: string;
}

/** Local public sector entity responsible for short distance transport. */
export interface Aufgabentraeger {
  readonly name?: string;
  readonly shortname?: string;
}

/** Master data of a German railway station. */
export interface Station {
  readonly number?: number;
  readonly name?: string;
  readonly category?: number;
  readonly priceCategory?: number;
  readonly federalState?: string;
  readonly hasParking?: boolean;
  readonly hasBicycleParking?: boolean;
  readonly hasCarRental?: boolean;
  readonly hasDBLounge?: boolean;
  readonly hasLocalPublicTransport?: boolean;
  readonly hasLockerSystem?: boolean;
  readonly hasLostAndFound?: boolean;
  readonly hasMobilityService?: string;
  readonly hasPublicFacilities?: boolean;
  readonly hasRailwayMission?: boolean;
  readonly hasSteplessAccess?: string;
  readonly hasTaxiRank?: boolean;
  readonly hasTravelCenter?: boolean;
  readonly hasTravelNecessities?: boolean;
  readonly hasWiFi?: boolean;
  readonly evaNumbers?: readonly EVANumber[];
  readonly riL100Identifiers?: readonly RiL100Identifier[];
  readonly mailingAdress?: Address;
  readonly regionalbereich?: RegionalBereichRef;
  readonly szentrale?: SZentraleRef;
  readonly stationManagement?: StationManagementRef;
  readonly timetableOffice?: TimetableOffice;
  readonly aufgabentraeger?: Aufgabentraeger;
  readonly DBinformation?: Schedule;
  readonly localServiceStaff?: Schedule;
}

/** Paginated station query result. */
export interface StationQuery {
  readonly total?: number;
  readonly limit?: number;
  readonly offset?: number;
  readonly result?: readonly Station[];
}

/** 3-S-Zentrale, a 24/7 operating center for German railway stations. */
export interface SZentrale {
  readonly number?: number;
  readonly name?: string;
  readonly email?: string;
  readonly address?: Address;
  readonly internalFaxNumber?: string;
  readonly internalPhoneNumber?: string;
  readonly mobilePhoneNumber?: string;
  readonly publicFaxNumber?: string;
  readonly publicPhoneNumber?: string;
}

/** Paginated 3-S-Zentrale query result. */
export interface SZentraleQuery {
  readonly total?: number;
  readonly limit?: number;
  readonly offset?: number;
  readonly result?: readonly SZentrale[];
}

/** Error payload returned by the API (`Error` schema). */
export interface ErrorPayload {
  readonly errNo?: number;
  readonly errMsg?: string;
}

/** Filters accepted by `GET /stations`. */
export interface StationsQuery {
  offset?: number;
  limit?: number;
  searchstring?: string;
  category?: string;
  federalstate?: string;
  eva?: number;
  ril?: string;
  logicaloperator?: "and" | "or";
}

/** Pagination accepted by `GET /szentralen`. */
export interface Pagination {
  offset?: number;
  limit?: number;
}

/** Constructor options for {@link OrchidClient}. */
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

const DEFAULT_BASE_URL = "https://api.deutschebahn.com/stada/v2";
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

function assertInteger(value: number, name: string): number {
  if (!Number.isInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative integer`);
  }
  return value;
}

/**
 * Typed client for the DB Station&Service StaDa API.
 *
 * @example
 * const client = new OrchidClient();
 * const stations = await client.listStations({ federalstate: "hamburg", category: "1-2" });
 */
export class OrchidClient {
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
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const entry of value) {
          url.searchParams.append(key, String(entry));
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /stations` — master data for German railway stations. */
  async listStations(params: StationsQuery = {}, options: RequestOptions = {}): Promise<StationQuery> {
    return this.request<StationQuery>(
      "GET",
      "/stations",
      {
        offset: params.offset,
        limit: params.limit,
        searchstring: params.searchstring,
        category: params.category,
        federalstate: params.federalstate,
        eva: params.eva,
        ril: params.ril,
        logicaloperator: params.logicaloperator,
      },
      options
    );
  }

  /** `GET /stations/{id}` — master data for one station by its station id. */
  async getStation(id: number, options: RequestOptions = {}): Promise<StationQuery> {
    return this.request<StationQuery>(
      "GET",
      `/stations/${encodeURIComponent(String(assertInteger(id, "id")))}`,
      {},
      options
    );
  }

  /** `GET /szentralen` — master data for all 3-S-Zentralen. */
  async listSZentralen(params: Pagination = {}, options: RequestOptions = {}): Promise<SZentraleQuery> {
    return this.request<SZentraleQuery>(
      "GET",
      "/szentralen",
      { offset: params.offset, limit: params.limit },
      options
    );
  }

  /** `GET /szentralen/{id}` — master data for one 3-S-Zentrale by its id. */
  async getSZentrale(id: number, options: RequestOptions = {}): Promise<SZentraleQuery> {
    return this.request<SZentraleQuery>(
      "GET",
      `/szentralen/${encodeURIComponent(String(assertInteger(id, "id")))}`,
      {},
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
