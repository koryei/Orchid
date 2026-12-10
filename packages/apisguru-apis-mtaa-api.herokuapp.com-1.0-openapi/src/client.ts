/**
 * Zero-dependency TypeScript SDK for the Mtaa API
 * (`apisguru-apis-mtaa-api.herokuapp.com-1.0-openapi`).
 *
 * Tanzania location data from region level down to streets, using only Web
 * Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/{country}", operationId: "Tanzania-regions" },
  { method: "GET", path: "/{country}/{region}", operationId: "Districts-in-a-region" },
  { method: "GET", path: "/{country}/{region}/{district}", operationId: "Wards-in-a-district" },
  { method: "GET", path: "/{country}/{region}/{district}/{ward}", operationId: "streets-in-a-ward" },
  {
    method: "GET",
    path: "/{country}/{region}/{district}/{ward}/{street}",
    operationId: "neighborhood-in-a-street-",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Location payload returned by the Mtaa API (region, district, ward, street or neighborhood). */
export type LocationNode = Record<string, unknown>;

/** A list of location entries, as returned by most endpoints. */
export type LocationList = readonly LocationNode[];

/** Error envelope returned by the API for unexpected failures. */
export interface ApiErrorBody {
  readonly code?: number;
  readonly message?: string;
}

/** Path parameters accepted by {@link OrchidClient.regions}. */
export interface RegionsParams {
  /** Country name in lowercase, e.g. `tanzania`. */
  country: string;
}

/** Path parameters accepted by {@link OrchidClient.districts}. */
export interface DistrictsParams extends RegionsParams {
  /** Region name, e.g. `mbeya`. */
  region: string;
}

/** Path parameters accepted by {@link OrchidClient.wards}. */
export interface WardsParams extends DistrictsParams {
  /** District name, e.g. `rungwe`. */
  district: string;
}

/** Path parameters accepted by {@link OrchidClient.streets}. */
export interface StreetsParams extends WardsParams {
  /** Ward name, e.g. `kiwira`. */
  ward: string;
}

/** Path parameters accepted by {@link OrchidClient.neighborhoods}. */
export interface NeighborhoodsParams extends StreetsParams {
  /** Street name, e.g. `ilundo`. */
  street: string;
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

const DEFAULT_BASE_URL = "https://mtaa-api.herokuapp.com/api";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Encode a single path segment, rejecting traversal and empty values. */
function segment(value: string, name: string): string {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  if (trimmed.includes("/") || trimmed.includes("\\") || trimmed === "." || trimmed === "..") {
    throw new Error(`Invalid path parameter ${name}: ${value}`);
  }
  return encodeURIComponent(trimmed.toLowerCase());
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
 * Typed client for the Mtaa API.
 *
 * @example
 * const client = new OrchidClient();
 * const regions = await client.regions({ country: "tanzania" });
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

  /** Build a same-origin URL for an endpoint path. */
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

  /** `GET /{country}` — all regions present in the country. */
  async regions(params: RegionsParams, options: RequestOptions = {}): Promise<LocationList> {
    return this.request<LocationList>("GET", `/${segment(params.country, "country")}`, options);
  }

  /** `GET /{country}/{region}` — all districts in a region plus its post code. */
  async districts(params: DistrictsParams, options: RequestOptions = {}): Promise<LocationList> {
    const path = `/${segment(params.country, "country")}/${segment(params.region, "region")}`;
    return this.request<LocationList>("GET", path, options);
  }

  /** `GET /{country}/{region}/{district}` — all wards in a district plus its postcode. */
  async wards(params: WardsParams, options: RequestOptions = {}): Promise<LocationList> {
    const path = [
      "",
      segment(params.country, "country"),
      segment(params.region, "region"),
      segment(params.district, "district"),
    ].join("/");
    return this.request<LocationList>("GET", path, options);
  }

  /** `GET /{country}/{region}/{district}/{ward}` — all streets in a ward plus its postcode. */
  async streets(params: StreetsParams, options: RequestOptions = {}): Promise<LocationList> {
    const path = [
      "",
      segment(params.country, "country"),
      segment(params.region, "region"),
      segment(params.district, "district"),
      segment(params.ward, "ward"),
    ].join("/");
    return this.request<LocationList>("GET", path, options);
  }

  /** `GET /{country}/{region}/{district}/{ward}/{street}` — all neighborhoods in a street. */
  async neighborhoods(params: NeighborhoodsParams, options: RequestOptions = {}): Promise<LocationList> {
    const path = [
      "",
      segment(params.country, "country"),
      segment(params.region, "region"),
      segment(params.district, "district"),
      segment(params.ward, "ward"),
      segment(params.street, "street"),
    ].join("/");
    return this.request<LocationList>("GET", path, options);
  }

  private async request<T>(method: string, path: string, options: RequestOptions): Promise<T> {
    const url = this.buildUrl(path);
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
