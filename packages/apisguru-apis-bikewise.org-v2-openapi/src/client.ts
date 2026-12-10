/**
 * Zero-dependency TypeScript SDK for the BikeWise API v2.
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Every
 * operation declared in the OpenAPI document is implemented here and listed in
 * SDK_ENDPOINTS.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Incident categories accepted by the `incident_type` filter. */
export const INCIDENT_TYPES = [
  "crash",
  "hazard",
  "theft",
  "unconfirmed",
  "infrastructure_issue",
  "chop_shop",
] as const;

export type IncidentType = (typeof INCIDENT_TYPES)[number];

/** A single bike incident as returned by the incidents endpoints. */
export interface Incident {
  id?: number;
  title?: string;
  description?: string;
  address?: string;
  type?: string;
  occurred_at?: number;
  updated_at?: number;
  url?: string;
  source?: string;
  media?: { image_url?: string; image_url_thumb?: string };
  location?: { latitude?: number; longitude?: number; city?: string; state?: string; country?: string };
}

/** Paginated incident envelope. */
export interface IncidentsResponse {
  incidents?: Incident[];
}

/** GeoJSON point geometry used by the locations endpoints. */
export interface PointGeometry {
  type: "Point";
  coordinates: [number, number];
}

/** Properties attached to each GeoJSON feature. */
export interface LocationProperties {
  id?: number;
  type?: string;
  occurred_at?: number;
}

/** A single GeoJSON feature for one incident location. */
export interface LocationFeature {
  type: "Feature";
  properties: LocationProperties;
  geometry: PointGeometry;
}

/** GeoJSON FeatureCollection returned by the locations endpoints. */
export interface LocationsResponse {
  type: "FeatureCollection";
  features: LocationFeature[];
}

/** Shared filters accepted by the incidents and locations endpoints. */
export interface IncidentFilters {
  /** End of period (unix timestamp). */
  occurred_before?: number;
  /** Start of period (unix timestamp). */
  occurred_after?: number;
  /** Only incidents of a specific type. */
  incident_type?: IncidentType;
  /** Center of location for proximity search (ip, address, zipcode, city or lat,long). */
  proximity?: string;
  /** Size of the proximity search, defaults to 100. */
  proximity_square?: number;
  /** Full text search of incidents. */
  query?: string;
}

/** Query parameters for GET /v2/incidents. */
export interface IncidentsQuery extends IncidentFilters {
  /** Page of results to fetch, defaults to 1. */
  page?: number;
  /** Number of results to return per page. */
  per_page?: number;
}

/** Query parameters for GET /v2/locations and GET /v2/locations/markers. */
export interface LocationsQuery extends IncidentFilters {
  /** Max number of results to return, defaults to 100. */
  limit?: number;
  /** Return all matches, ignoring limit. */
  all?: boolean;
}

/** Path parameters for GET /v2/incidents/{id}. */
export interface IncidentByIdParams {
  /** Incident ID. */
  id: number;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/v2/incidents", operationId: "GET--version-incidents---format-" },
  { method: "GET", path: "/v2/incidents/{id}", operationId: "GET--version-incidents--id---format-" },
  { method: "GET", path: "/v2/locations", operationId: "GET--version-locations---format-" },
  { method: "GET", path: "/v2/locations/markers", operationId: "GET--version-locations-markers---format-" },
];

export const DEFAULT_BASE_URL = "https://bikewise.org/api";

type QueryValue = string | number | boolean | undefined;
type QueryParams = Record<string, QueryValue>;

function buildUrl(baseUrl: string, path: string, query: QueryParams): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function fillPath(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function decodeBody(text: string, contentType: string, status: number, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  const looksJson = contentType.toLowerCase().includes("json") || /^\s*[[{]/.test(text);
  if (!looksJson) {
    return text;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError(`Malformed JSON response (${status})`, status, text);
    }
    return text;
  }
}

/**
 * Client for the BikeWise incident, location and marker APIs.
 */
export class BikeWiseClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  private async request<T>(method: string, path: string, query: QueryParams = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [name, value] of Object.entries(this.headers)) {
        headers.set(name, sanitizeHeaderValue(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = decodeBody(text, response.headers.get("Content-Type") ?? "", response.status, response.ok);
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 || response.status === 502 || response.status === 503 || response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Paginated incidents matching parameters (GET /v2/incidents). */
  listIncidents(params: IncidentsQuery = {}): Promise<IncidentsResponse> {
    return this.request<IncidentsResponse>("GET", "/v2/incidents", {
      page: params.page,
      per_page: params.per_page,
      occurred_before: params.occurred_before,
      occurred_after: params.occurred_after,
      incident_type: params.incident_type,
      proximity: params.proximity,
      proximity_square: params.proximity_square,
      query: params.query,
    });
  }

  /** One incident by id (GET /v2/incidents/{id}). */
  getIncident(params: IncidentByIdParams): Promise<Incident> {
    return this.request<Incident>("GET", fillPath("/v2/incidents/{id}", { id: params.id }));
  }

  /** Unpaginated GeoJSON response for matching incidents (GET /v2/locations). */
  listLocations(params: LocationsQuery = {}): Promise<LocationsResponse> {
    return this.request<LocationsResponse>("GET", "/v2/locations", {
      occurred_before: params.occurred_before,
      occurred_after: params.occurred_after,
      incident_type: params.incident_type,
      proximity: params.proximity,
      proximity_square: params.proximity_square,
      query: params.query,
      limit: params.limit,
      all: params.all,
    });
  }

  /** Unpaginated GeoJSON response with simplestyled markers (GET /v2/locations/markers). */
  listLocationMarkers(params: LocationsQuery = {}): Promise<LocationsResponse> {
    return this.request<LocationsResponse>("GET", "/v2/locations/markers", {
      occurred_before: params.occurred_before,
      occurred_after: params.occurred_after,
      incident_type: params.incident_type,
      proximity: params.proximity,
      proximity_square: params.proximity_square,
      query: params.query,
      limit: params.limit,
      all: params.all,
    });
  }
}

export function createClient(options: ClientOptions = {}): BikeWiseClient {
  return new BikeWiseClient(options);
}
