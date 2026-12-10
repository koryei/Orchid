/**
 * Zero-dependency TypeScript SDK for the VA Facilities API (v0.0.1).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 */
import type {
  BulkDownloadFormat,
  DriveTime,
  FacilityTypeFilter,
  FacilitiesIdsResponse,
  FacilitiesResponse,
  FacilityReadResponse,
  GeoFacilitiesResponse,
  GeoFacilityReadResponse,
  NearbyResponse,
} from "./types";

/** Default API origin (VA Lighthouse production). */
export const DEFAULT_BASE_URL = "https://api.va.gov";

/** Path prefix shared by every operation of this API. */
export const API_PREFIX = "/services/va_facilities/v0";

/** A single OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** An API key, or a (possibly async) provider for one. */
export type AuthToken = string | (() => string | Promise<string>);

/** Configuration for {@link FacilitiesClient}. */
export interface FacilitiesClientConfig {
  /** API origin, defaults to {@link DEFAULT_BASE_URL}. */
  baseUrl?: string;
  /** Optional `apikey` header value or provider invoked per request. */
  apiKey?: AuthToken;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-request timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/5xx/network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
}

/** Per-call overrides. */
export interface RequestOptions {
  signal?: AbortSignal;
  headers?: Record<string, string>;
  timeoutMs?: number;
}

/** Query parameters accepted by {@link FacilitiesClient.getFacilitiesByLocation}. */
export interface FacilitiesQuery {
  /** Comma-separated list of facility IDs. */
  ids?: string[];
  zip?: string;
  state?: string;
  lat?: number;
  long?: number;
  radius?: number;
  /** Bounding box: longitude, latitude, longitude, latitude. */
  bbox?: number[];
  visn?: number;
  type?: FacilityTypeFilter;
  services?: string[];
  mobile?: boolean;
  page?: number;
  per_page?: number;
}

/** Query parameters accepted by {@link FacilitiesClient.getFacilityIds}. */
export interface FacilityIdsQuery {
  type?: FacilityTypeFilter;
}

/** Query parameters accepted by {@link FacilitiesClient.getNearbyFacilities}. */
export interface NearbyQuery {
  lat?: number;
  lng?: number;
  street_address?: string;
  city?: string;
  state?: string;
  zip?: string;
  drive_time?: DriveTime;
  services?: string[];
}

/** Options accepted by {@link FacilitiesClient.getAllFacilities}. */
export interface AllFacilitiesOptions extends RequestOptions {
  /** Requested response media type (header `Accept`). */
  accept?: BulkDownloadFormat;
}

/** Error thrown for non-2xx responses and malformed payloads. */
export class FacilitiesApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "FacilitiesApiError";
    this.status = status;
    this.body = body;
  }
}

const EP_GET_FACILITIES: EndpointSpec = {
  method: "GET",
  path: "/facilities",
  operationId: "getFacilitiesByLocation",
};

const EP_GET_ALL_FACILITIES: EndpointSpec = {
  method: "GET",
  path: "/facilities/all",
  operationId: "getAllFacilities",
};

const EP_GET_FACILITY_BY_ID: EndpointSpec = {
  method: "GET",
  path: "/facilities/{id}",
  operationId: "getFacilityById",
};

const EP_GET_IDS: EndpointSpec = {
  method: "GET",
  path: "/ids",
  operationId: "getFacilityIds",
};

const EP_NEARBY: EndpointSpec = {
  method: "GET",
  path: "/nearby",
  operationId: "getNearbyFacilities",
};

/** Manifest of every OpenAPI operation implemented by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  EP_GET_FACILITIES,
  EP_GET_ALL_FACILITIES,
  EP_GET_FACILITY_BY_ID,
  EP_GET_IDS,
  EP_NEARBY,
];

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

const FACILITY_ID_PATTERN = /^[a-z]{2,3}_[A-Za-z0-9]+$/;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function encodePathSegment(value: string | number | boolean): string {
  const encoded = encodeURIComponent(String(value));
  if (encoded.includes("%2F") || encoded.includes("%5C") || encoded.includes("..")) {
    throw new Error(`Unsafe path parameter: ${String(value)}`);
  }
  return encoded;
}

function appendArray(params: URLSearchParams, name: string, values: readonly (string | number)[]): void {
  for (const value of values) {
    params.append(name, String(value));
  }
}

function toQueryString(query: Record<string, unknown>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      appendArray(params, key, value as (string | number)[]);
    } else {
      params.append(key, String(value));
    }
  }
  return params.toString();
}

function extractErrorMessage(body: unknown, status: number): string {
  if (body && typeof body === "object") {
    const record = body as Record<string, unknown>;
    if (typeof record.message === "string" && record.message.length > 0) {
      return record.message;
    }
    const errors = record.errors;
    if (Array.isArray(errors) && errors.length > 0) {
      const first = errors[0] as { title?: unknown; detail?: unknown };
      const title = typeof first.title === "string" ? first.title : "";
      const detail = typeof first.detail === "string" ? first.detail : "";
      const joined = [title, detail].filter((part) => part.length > 0).join(": ");
      if (joined.length > 0) return joined;
    }
  }
  return `HTTP ${status}`;
}

/** Client for the VA Facilities API. */
export class FacilitiesClient {
  readonly baseUrl: string;
  private readonly config: FacilitiesClientConfig;

  constructor(config: FacilitiesClientConfig = {}) {
    this.config = config;
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
  }

  private async apiKeyHeader(): Promise<string | undefined> {
    const apiKey = this.config.apiKey;
    if (!apiKey) return undefined;
    const value = typeof apiKey === "function" ? await apiKey() : apiKey;
    return value.length > 0 ? value : undefined;
  }

  private buildUrl(endpoint: EndpointSpec, pathParams?: Record<string, string | number | boolean>, query?: Record<string, unknown>): string {
    const origin = new URL(this.baseUrl);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const resolved = endpoint.path.replace(/\{([^}]+)\}/g, (match: string, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathSegment(value);
    });
    const search = query ? toQueryString(query) : "";
    const url = new URL(`${this.baseUrl}${API_PREFIX}${resolved}${search.length > 0 ? `?${search}` : ""}`);
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    return url.toString();
  }

  /** Execute a single OpenAPI operation with retry, timeout and content negotiation. */
  async request<T>(
    endpoint: EndpointSpec,
    options: RequestOptions & {
      pathParams?: Record<string, string | number | boolean>;
      query?: Record<string, unknown>;
    } = {},
  ): Promise<T> {
    const fetchFn = this.config.fetch ?? globalThis.fetch;
    const maxRetries = this.config.maxRetries ?? 2;
    const baseDelayMs = this.config.baseDelayMs ?? 50;
    const timeoutMs = options.timeoutMs ?? this.config.timeoutMs ?? 15_000;
    const url = this.buildUrl(endpoint, options.pathParams, options.query);

    for (let attempt = 0; ; attempt += 1) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.config.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      for (const [key, value] of Object.entries(options.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const apiKey = await this.apiKeyHeader();
      if (apiKey) headers.set("apikey", sanitizeHeaderValue(apiKey));

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const onAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", onAbort, { once: true });

      try {
        const response = await fetchFn(url, {
          method: endpoint.method,
          headers,
          signal: controller.signal,
        });
        const text = await response.text();
        if (response.ok) {
          const contentType = response.headers.get("Content-Type") ?? "";
          if (contentType.includes("json")) {
            try {
              return JSON.parse(text) as T;
            } catch {
              throw new FacilitiesApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
          }
          return text as T;
        }
        let parsed: unknown = text;
        try {
          parsed = JSON.parse(text);
        } catch {
          parsed = text;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : baseDelayMs * (attempt + 1);
          await sleep(delay);
          continue;
        }
        throw new FacilitiesApiError(extractErrorMessage(parsed, response.status), response.status, parsed);
      } catch (error) {
        if (error instanceof FacilitiesApiError && !RETRYABLE_STATUS.has(error.status) && error.status < 500) {
          throw error;
        }
        if (attempt >= maxRetries) {
          throw error;
        }
        await sleep(baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onAbort);
      }
    }
  }

  /**
   * Query facilities by location, bounding box, state, VISN, zip code or IDs,
   * with optional type, service and mobile filters. Results are paginated.
   */
  getFacilitiesByLocation(query: FacilitiesQuery = {}, options?: RequestOptions): Promise<FacilitiesResponse> {
    return this.request<FacilitiesResponse>(EP_GET_FACILITIES, { ...options, query: query as Record<string, unknown> });
  }

  /**
   * Bulk download information for all facilities, as GeoJSON (default) or CSV.
   * Returns the raw response body when a non-JSON media type is negotiated.
   */
  getAllFacilities(options?: AllFacilitiesOptions): Promise<GeoFacilitiesResponse | string> {
    const accept = options?.accept ?? "application/geo+json";
    return this.request<GeoFacilitiesResponse | string>(EP_GET_ALL_FACILITIES, {
      signal: options?.signal,
      timeoutMs: options?.timeoutMs,
      headers: { ...options?.headers, Accept: accept },
    });
  }

  /** Retrieve a specific facility by its `<prefix>_<station>` identifier. */
  getFacilityById(id: string, options?: RequestOptions): Promise<FacilityReadResponse> {
    if (!FACILITY_ID_PATTERN.test(id)) {
      throw new Error(`Invalid facility ID: ${id}`);
    }
    return this.request<FacilityReadResponse>(EP_GET_FACILITY_BY_ID, { ...options, pathParams: { id } });
  }

  /** Bulk download of all facility IDs, optionally filtered by facility type. */
  getFacilityIds(query: FacilityIdsQuery = {}, options?: RequestOptions): Promise<FacilitiesIdsResponse> {
    return this.request<FacilitiesIdsResponse>(EP_GET_IDS, { ...options, query: query as Record<string, unknown> });
  }

  /** Retrieve VA health facilities reachable by driving within a given time from a location. */
  getNearbyFacilities(query: NearbyQuery = {}, options?: RequestOptions): Promise<NearbyResponse> {
    return this.request<NearbyResponse>(EP_NEARBY, { ...options, query: query as Record<string, unknown> });
  }
}

/** Create a {@link FacilitiesClient}. */
export function createClient(config: FacilitiesClientConfig = {}): FacilitiesClient {
  return new FacilitiesClient(config);
}
