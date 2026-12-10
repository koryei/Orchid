/**
 * Zero-dependency TypeScript SDK for the NPR Station Finder Service
 * (`apisguru-apis-npr.org-station-finder-3-swagger`).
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
  { method: "GET", path: "/v3/stations", operationId: "searchStations" },
  { method: "GET", path: "/v3/stations/{stationId}", operationId: "getStationById" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A Collection.Doc+JSON link object. */
export interface CdocLink {
  readonly href: string;
  readonly "content-type"?: string;
  readonly rel?: string;
  readonly title?: string;
  readonly typeName?: string;
  readonly typeId?: string;
  readonly guid?: string;
  readonly isPrimaryStream?: boolean;
}

/** The `links` map of a station document. */
export interface StationLinks {
  readonly brand?: readonly CdocLink[];
  readonly donation?: readonly CdocLink[];
  readonly podcasts?: readonly CdocLink[];
  readonly related?: readonly CdocLink[];
  readonly streams?: readonly CdocLink[];
  readonly [key: string]: unknown;
}

/** Brand metadata for a station. */
export interface StationBrandData {
  readonly name: string;
  readonly tagline: string;
  readonly marketCity: string;
  readonly marketState: string;
  readonly band?: "FM" | "AM";
  readonly call?: string;
  readonly frequency?: string;
}

/** Eligibility metadata for a station. */
export interface StationEligibilityData {
  readonly nprOne: boolean;
  readonly format: string;
  readonly musicOnly: boolean;
  readonly status: string;
  readonly localization?: string;
}

/** Network metadata for a station. */
export interface StationNetworkData {
  readonly currentOrgId: string;
  readonly usesInheritance: boolean;
  readonly tier1?: {
    readonly id: string;
    readonly name: string;
    readonly usesInheritance: boolean;
    readonly status?: string;
    readonly tier2?: readonly {
      readonly id: string;
      readonly name: string;
      readonly usesInheritance: boolean;
      readonly tier3?: readonly {
        readonly id: string;
        readonly name: string;
        readonly usesInheritance: boolean;
      }[];
    }[];
  };
}

/** Newscast metadata for a station. */
export interface StationNewscastData {
  readonly id: string;
  readonly recency: number;
}

/** The `attributes` payload of a station document. */
export interface StationData {
  readonly orgId: string;
  readonly guid: string;
  readonly brand: StationBrandData;
  readonly eligibility: StationEligibilityData;
  readonly network: StationNetworkData;
  readonly newscast?: StationNewscastData;
}

/** A Collection.Doc+JSON station document. */
export interface StationDocument {
  readonly version: string;
  readonly href: string;
  readonly attributes: StationData;
  readonly items: readonly Record<string, unknown>[];
  readonly links: StationLinks;
  readonly errors: readonly StationError[];
}

/** Metadata describing the search that produced a station list. */
export interface StationSearchMetaData {
  readonly city?: string;
  readonly countryCode?: string;
  readonly lat?: number;
  readonly lon?: number;
  readonly query?: string;
  readonly state?: string;
}

/** A serialized error from the API. */
export interface StationError {
  readonly code: number;
  readonly text?: string;
  readonly debug?: string;
}

/** A Collection.Doc+JSON list of stations. */
export interface StationListDocument {
  readonly version: string;
  readonly href: string;
  readonly attributes: StationSearchMetaData;
  readonly items: readonly StationDocument[];
  readonly links: Record<string, unknown>;
  readonly errors: readonly StationError[];
}

/** Parameters accepted by {@link OrchidClient.searchStations}. */
export interface SearchStationsParams {
  /** Station name, network name, call letters, city, state or zip code. */
  q?: string;
  /** City name, intended to be paired with `state`. */
  city?: string;
  /** Two-letter state abbreviation, intended to be paired with `city`. */
  state?: string;
  /** Latitude; only meaningful when paired with `lon`. */
  lat?: number;
  /** Longitude; only meaningful when paired with `lat`. */
  lon?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth access token sent as `Authorization: Bearer <token>`. */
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
  /** Per-call access token overriding the client token. */
  accessToken?: string;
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

const DEFAULT_BASE_URL = "https://station.api.npr.org";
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
 * Typed client for the NPR Station Finder Service.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.NPR_TOKEN });
 * const stations = await client.searchStations({ city: "Boston", state: "MA" });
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
   * `GET /v3/stations` — list stations close to the caller (no parameters) or
   * search stations by `q`, `city`/`state`, or `lat`/`lon`.
   */
  async searchStations(
    params: SearchStationsParams = {},
    options: RequestOptions = {}
  ): Promise<StationListDocument> {
    return this.request<StationListDocument>(
      "GET",
      "/v3/stations",
      { q: params.q, city: params.city, state: params.state, lat: params.lat, lon: params.lon },
      options
    );
  }

  /** `GET /v3/stations/{stationId}` — metadata for the station with the given numeric ID. */
  async getStationById(
    stationId: number,
    options: RequestOptions = {}
  ): Promise<StationDocument> {
    if (!Number.isInteger(stationId) || stationId <= 0) {
      throw new Error(`stationId must be a positive integer, received: ${stationId}`);
    }
    return this.request<StationDocument>(
      "GET",
      `/v3/stations/${stationId}`,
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
    const token = options.accessToken ?? this.accessToken;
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
        if (token !== undefined && token.length > 0) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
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
