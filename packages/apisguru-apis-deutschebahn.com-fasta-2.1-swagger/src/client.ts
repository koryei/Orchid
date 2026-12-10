/**
 * Zero-dependency TypeScript SDK for the Deutsche Bahn FaSta - Station
 * Facilities Status API (`apisguru-apis-deutschebahn.com-fasta-2.1-swagger`).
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
  { method: "GET", path: "/facilities", operationId: "findFacilities" },
  {
    method: "GET",
    path: "/facilities/{equipmentnumber}",
    operationId: "getFacilityByEquipmentNumber",
  },
  { method: "GET", path: "/stations/{stationnumber}", operationId: "findStationByStationNumber" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Type of a facility: a public escalator or elevator. */
export type FacilityType = "ESCALATOR" | "ELEVATOR";

/** Operational state of a facility. */
export type FacilityState = "ACTIVE" | "INACTIVE" | "UNKNOWN";

/** A facility provided by this API. */
export interface Facility {
  readonly description?: string;
  readonly equipmentnumber: number;
  readonly geocoordX?: number;
  readonly geocoordY?: number;
  readonly operatorname?: string;
  readonly state: FacilityState;
  readonly stateExplanation?: string;
  readonly stationnumber: number;
  readonly type: FacilityType;
}

/** A station together with its corresponding facilities. */
export interface Station {
  readonly facilities?: readonly Facility[];
  readonly name: string;
  readonly stationnumber: number;
}

/** Parameters accepted by {@link OrchidClient.findFacilities}. */
export interface FacilitiesParams {
  /** Facility types to select (default: escalators and elevators). */
  type?: readonly FacilityType[];
  /** Operational states to select (default: all states). */
  state?: readonly FacilityState[];
  /** Equipment numbers to select (at most 100). */
  equipmentnumbers?: readonly number[];
  /** Number of the station the facilities belong to. */
  stationnumber?: number;
  /** WGS84 rectangle: longitudeWest, latitudeSouth, longitudeEast, latitudeNorth. */
  area?: readonly [string, string, string, string] | readonly string[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer/API token sent in the `Authorization` header. */
  authorization?: string;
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

const DEFAULT_BASE_URL = "https://api.deutschebahn.com/fasta/v2";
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

function positiveInteger(value: number, label: string): number {
  if (!Number.isInteger(value) || value < 1) {
    throw new RangeError(`${label} must be a positive integer (got ${value})`);
  }
  return value;
}

function encodePathSegment(value: string): string {
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0 || encoded.includes("/") || encoded.includes("\\")) {
    throw new Error("Invalid path segment");
  }
  return encoded;
}

/**
 * Typed client for the Deutsche Bahn FaSta API.
 *
 * @example
 * const client = new OrchidClient({ authorization: process.env.DB_TOKEN });
 * const facilities = await client.findFacilities({ stationnumber: 2200 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly authorization: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.authorization = options.authorization;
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
   * `GET /facilities` - access to public facilities (escalators and elevators)
   * in railway stations, optionally filtered.
   */
  async findFacilities(
    params: FacilitiesParams = {},
    options: RequestOptions = {}
  ): Promise<Facility[]> {
    return this.request<Facility[]>(
      "GET",
      "/facilities",
      {
        type: params.type && params.type.length > 0 ? params.type.join(",") : undefined,
        state: params.state && params.state.length > 0 ? params.state.join(",") : undefined,
        equipmentnumbers:
          params.equipmentnumbers && params.equipmentnumbers.length > 0
            ? params.equipmentnumbers.map((n) => positiveInteger(n, "equipmentnumber")).join(",")
            : undefined,
        stationnumber:
          params.stationnumber === undefined
            ? undefined
            : positiveInteger(params.stationnumber, "stationnumber"),
        area: params.area && params.area.length > 0 ? params.area.join(",") : undefined,
      },
      options
    );
  }

  /** `GET /facilities/{equipmentnumber}` - the facility with the given equipment number. */
  async getFacilityByEquipmentNumber(
    equipmentnumber: number,
    options: RequestOptions = {}
  ): Promise<Facility> {
    const id = encodePathSegment(String(positiveInteger(equipmentnumber, "equipmentnumber")));
    return this.request<Facility>("GET", `/facilities/${id}`, {}, options);
  }

  /** `GET /stations/{stationnumber}` - a station and its corresponding facilities. */
  async findStationByStationNumber(
    stationnumber: number,
    options: RequestOptions = {}
  ): Promise<Station> {
    const id = encodePathSegment(String(positiveInteger(stationnumber, "stationnumber")));
    return this.request<Station>("GET", `/stations/${id}`, {}, options);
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
        if (this.authorization !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(this.authorization));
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
