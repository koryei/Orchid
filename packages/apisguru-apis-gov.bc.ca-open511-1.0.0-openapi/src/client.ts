/**
 * Zero-dependency TypeScript SDK for DriveBC's Open511 API
 * (`apisguru-apis-gov.bc.ca-open511-1.0.0-openapi`).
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
  { method: "GET", path: "/areas", operationId: "getAreas" },
  { method: "GET", path: "/events", operationId: "getEvents" },
  { method: "GET", path: "/jurisdiction", operationId: "getJurisdiction" },
  { method: "GET", path: "/jurisdictiongeography", operationId: "getJurisdictionGeography" },
];

/** Response serialisation accepted by the DriveBC Open511 API. */
export type ResponseFormat = "json" | "xml";

/** Event status filter accepted by `GET /events`. */
export type EventStatus = "ALL" | "ACTIVE" | "ARCHIVED";

/** Event type filter accepted by `GET /events`. */
export type EventType =
  | "CONSTRUCTION"
  | "SPECIAL_EVENT"
  | "INCIDENT"
  | "WEATHER_CONDITION"
  | "ROAD_CONDITION";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query parameters shared by every operation of this API. */
export interface FormatQuery {
  /** The format of the response (defaults to `json`). */
  format?: ResponseFormat;
}

/** Query parameters of `GET /events`. */
export interface EventsQuery extends FormatQuery {
  /** Limits the response to events having a given status. */
  status?: EventStatus;
  /** Comma separated severity values (`MINOR`, `MODERATE`, `MAJOR`). */
  severity?: string;
  /** Jurisdiction ID as returned by `GET /jurisdiction`. */
  jurisdiction?: string;
  /** Comma separated event types. */
  event_type?: EventType;
  /** ISO 8601 date/time, optionally prefixed with `<`, `<=`, `>` or `>=`. */
  created?: string;
  /** ISO 8601 date/time, optionally prefixed with `<`, `<=`, `>` or `>=`. */
  updated?: string;
  /** Road name, for example `Highway 1`. */
  road_name?: string;
  /** Area ID as returned by `GET /areas`. */
  area_id?: string;
  /** `[min longitude],[min latitude],[max longitude],[max latitude]` in WGS84. */
  bbox?: string;
}

/** An Open511 link object. */
export interface Open511Link {
  readonly href: string;
  readonly rel?: string;
  readonly method?: string;
  readonly title?: string;
}

/** A named point of interest referenced by areas and jurisdictions. */
export interface Open511NamedLocation {
  readonly id?: string;
  readonly name?: string;
}

/** A geographical area (district) usable to filter events. */
export interface Area {
  readonly id: string;
  readonly name?: string;
  readonly url?: string;
  readonly active?: boolean;
  readonly jurisdiction_url?: string;
  readonly geography_url?: string;
  readonly links?: readonly Open511Link[];
}

/** A jurisdiction publishing data through this API. */
export interface Jurisdiction {
  readonly id: string;
  readonly name?: string;
  readonly url?: string;
  readonly provider_url?: string;
  readonly active?: boolean;
  readonly areas?: readonly Open511NamedLocation[];
  readonly geography_url?: string;
  readonly links?: readonly Open511Link[];
}

/** A road event (accident, construction, weather condition, ...). */
export interface Event {
  readonly id: string;
  readonly status?: EventStatus;
  readonly created?: string;
  readonly updated?: string;
  readonly headline?: string;
  readonly description?: string;
  readonly severity?: "MINOR" | "MODERATE" | "MAJOR";
  readonly event_type?: EventType;
  readonly event_subtypes?: readonly string[];
  readonly areas?: readonly Open511NamedLocation[];
  readonly roads?: readonly Open511NamedLocation[];
  readonly jurisdiction_url?: string;
  readonly geography?: Record<string, unknown>;
  readonly schedule?: Record<string, unknown>;
  readonly links?: readonly Open511Link[];
}

/** Envelope shared by every Open511 collection response. */
export interface Open511Envelope {
  readonly url?: string;
  readonly version?: string;
  readonly publisher?: string;
  readonly license?: string;
  readonly pagination?: Record<string, unknown>;
  readonly links?: readonly Open511Link[];
}

/** Response of `GET /areas`. */
export interface AreasResponse extends Open511Envelope {
  readonly areas: readonly Area[];
}

/** Response of `GET /events`. */
export interface EventsResponse extends Open511Envelope {
  readonly events: readonly Event[];
}

/** Response of `GET /jurisdiction`. */
export interface JurisdictionResponse extends Open511Envelope {
  readonly jurisdictions: readonly Jurisdiction[];
}

/** GeoJSON geometry used by the jurisdiction geography response. */
export interface GeoJsonGeometry {
  readonly type: string;
  readonly coordinates?: unknown;
}

/** One jurisdiction boundary feature. */
export interface JurisdictionGeographyFeature {
  readonly type: "Feature";
  readonly id?: string;
  readonly properties?: Record<string, unknown>;
  readonly geometry?: GeoJsonGeometry;
}

/** Response of `GET /jurisdictiongeography`. */
export interface JurisdictionGeographyResponse {
  readonly type?: string;
  readonly features: readonly JurisdictionGeographyFeature[];
}

/** Constructor options for {@link Open511Client}. */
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
  readonly signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://api.open511.gov.bc.ca";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Query bag handed to the transport layer. */
type QueryParams = Record<string, QueryValue>;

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
  if (text.trim().length === 0) {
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

function compactQuery(query: QueryParams): QueryParams {
  const out: QueryParams = {};
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    out[key] = value;
  }
  return out;
}

function formatParams(query: FormatQuery): QueryParams {
  return { format: query.format };
}

function eventsParams(query: EventsQuery): QueryParams {
  return {
    format: query.format,
    status: query.status,
    severity: query.severity,
    jurisdiction: query.jurisdiction,
    event_type: query.event_type,
    created: query.created,
    updated: query.updated,
    road_name: query.road_name,
    area_id: query.area_id,
    bbox: query.bbox,
  };
}

/**
 * Typed client for DriveBC's Open511 API.
 *
 * @example
 * const client = new Open511Client();
 * const events = await client.getEvents({ event_type: "INCIDENT", status: "ACTIVE" });
 */
export class Open511Client {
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
  buildUrl(path: string, query: QueryParams = {}): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(compactQuery(query))) {
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** `GET /areas` — lists the geographical areas (e.g. districts) usable to filter events. */
  async getAreas(query: FormatQuery = {}, options: RequestOptions = {}): Promise<AreasResponse> {
    return this.request<AreasResponse>("GET", "/areas", formatParams(query), options);
  }

  /** `GET /events` — lists road events (accidents, construction, special events, ...). */
  async getEvents(query: EventsQuery = {}, options: RequestOptions = {}): Promise<EventsResponse> {
    return this.request<EventsResponse>("GET", "/events", eventsParams(query), options);
  }

  /** `GET /jurisdiction` — lists the jurisdictions publishing data through this API. */
  async getJurisdiction(
    query: FormatQuery = {},
    options: RequestOptions = {}
  ): Promise<JurisdictionResponse> {
    return this.request<JurisdictionResponse>(
      "GET",
      "/jurisdiction",
      formatParams(query),
      options
    );
  }

  /** `GET /jurisdictiongeography` — geographical boundaries of every jurisdiction. */
  async getJurisdictionGeography(
    query: FormatQuery = {},
    options: RequestOptions = {}
  ): Promise<JurisdictionGeographyResponse> {
    return this.request<JurisdictionGeographyResponse>(
      "GET",
      "/jurisdictiongeography",
      formatParams(query),
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: QueryParams,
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

/** Convenience factory mirroring `new Open511Client(options)`. */
export function createClient(options: ClientOptions = {}): Open511Client {
  return new Open511Client(options);
}
