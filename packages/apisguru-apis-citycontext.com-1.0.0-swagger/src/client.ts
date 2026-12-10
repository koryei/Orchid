/**
 * Zero-dependency TypeScript SDK for the City Context API
 * (`apisguru-apis-citycontext.com-1.0.0-swagger`).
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
  { method: "GET", path: "/@{lat},{lon}", operationId: "byPoint" },
  { method: "GET", path: "/postcodes/{postcode}", operationId: "byPostcode" },
  { method: "GET", path: "/usage", operationId: "usage" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Latitude/longitude pair plus congestion-charge flag. */
export interface Location {
  readonly lat: number;
  readonly lon: number;
  readonly withinLondonCCZ?: boolean;
}

/** A bare coordinate pair used for parks and schools. */
export interface Latlon {
  readonly lat?: number;
  readonly lon?: number;
}

/** Population statistics for a lower layer super output area. */
export interface LsoaPopulation {
  readonly allUsualResidents: number;
  readonly householdResidents: number;
  readonly communalEstablishmentResidents: number;
  readonly households: number;
  readonly personsPerHousehold: number;
  readonly personsPerHectare: number;
}

/** Lower layer super output area statistics. */
export interface Lsoa {
  readonly name: string;
  readonly crimes?: Record<string, unknown>;
  readonly population?: LsoaPopulation;
}

/** A park near the queried point. */
export interface Park {
  readonly distanceMeters: number;
  readonly areaSqm: number;
  readonly centroid: Latlon;
  readonly name?: string;
}

/** A school near the queried point. */
export interface School {
  readonly urn: number;
  readonly schoolName: string;
  readonly typeOfEstablishment: string;
  readonly location: Latlon;
  readonly lastInspectionDate: string;
  readonly lastInpectionUrl: string;
  readonly overallEffectiveness: number;
  readonly leadershipAndManagement: number;
  readonly qualityOfTeaching: number;
  readonly phase: string;
  readonly distanceMeters: number;
}

/** Contextual information around a given point. */
export interface PointInfo {
  readonly location: Location;
  readonly parks: readonly Park[];
  readonly schools: readonly School[];
  readonly lsoa?: Lsoa;
}

/** Monthly API quota and usage for the authenticated key. */
export interface Usage {
  readonly usage: number;
  readonly period: string;
  readonly plan: string;
  readonly periodStart: string;
  readonly periodEnd: string;
  readonly allowance?: number;
}

/** Shared search-radius filters accepted by the point queries. */
export interface RadiusParams {
  /** Search radius for schools in metres (100–4000). */
  schoolSearchRadius?: number;
  /** Search radius for parks in metres (100–2000). */
  parkSearchRadius?: number;
  /** Overrides the client-level `user_key`. */
  userKey?: string;
}

/** Parameters accepted by {@link OrchidClient.byPoint}. */
export interface ByPointParams extends RadiusParams {
  /** Latitude in decimal degrees (SRID 4326). */
  lat: number;
  /** Longitude in decimal degrees (SRID 4326). */
  lon: number;
}

/** Parameters accepted by {@link OrchidClient.byPostcode}. */
export interface ByPostcodeParams extends RadiusParams {
  /** UK postcode, e.g. `SW1A 2AA`. */
  postcode: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional City Context user key sent as the `user_key` query parameter. */
  userKey?: string;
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

const DEFAULT_BASE_URL = "http://api.citycontext.com/v1";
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

function fillPath(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = values[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

/**
 * Typed client for the City Context API.
 *
 * @example
 * const client = new OrchidClient({ userKey: process.env.CITY_CONTEXT_KEY });
 * const info = await client.byPostcode({ postcode: "SW1A 2AA" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly userKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.userKey = options.userKey;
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

  /** `GET /@{lat},{lon}` — query City Context by coordinates. */
  async byPoint(params: ByPointParams, options: RequestOptions = {}): Promise<PointInfo> {
    const path = fillPath("/@{lat},{lon}", { lat: params.lat, lon: params.lon });
    return this.request<PointInfo>("GET", "/@{lat},{lon}", path, this.radiusQuery(params, options), options);
  }

  /** `GET /postcodes/{postcode}` — query City Context by postcode. */
  async byPostcode(params: ByPostcodeParams, options: RequestOptions = {}): Promise<PointInfo> {
    const path = fillPath("/postcodes/{postcode}", { postcode: params.postcode });
    return this.request<PointInfo>(
      "GET",
      "/postcodes/{postcode}",
      path,
      this.radiusQuery(params, options),
      options
    );
  }

  /** `GET /usage` — monthly quota and usage for the current key. */
  async usage(options: RequestOptions = {}): Promise<Usage> {
    return this.request<Usage>("GET", "/usage", "/usage", { user_key: this.userKey }, options);
  }

  private radiusQuery(params: RadiusParams & { userKey?: string }, _options: RequestOptions): Record<string, QueryValue> {
    return {
      school_search_radius: params.schoolSearchRadius,
      park_search_radius: params.parkSearchRadius,
      user_key: params.userKey ?? this.userKey,
    };
  }

  private async request<T>(
    method: string,
    template: string,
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${template}`);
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
