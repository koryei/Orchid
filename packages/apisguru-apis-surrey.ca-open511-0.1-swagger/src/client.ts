/**
 * Zero-dependency TypeScript SDK for the City of Surrey Open511 API
 * (`apisguru-apis-surrey.ca-open511-0.1-swagger`).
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
  { method: "GET", path: "/areas", operationId: "listAreas" },
  { method: "GET", path: "/events", operationId: "listEvents" },
  { method: "GET", path: "/jurisdiction", operationId: "listJurisdictions" },
  { method: "GET", path: "/jurisdictiongeography", operationId: "listJurisdictionGeography" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A single Open511 resource returned by the API. */
export interface Open511Resource {
  readonly id?: string;
  readonly type?: string;
  readonly name?: string;
  readonly [field: string]: unknown;
}

/** Open511 collection envelope. */
export interface Open511Collection<Item = Open511Resource> {
  readonly areas?: readonly Item[];
  readonly events?: readonly Item[];
  readonly jurisdictions?: readonly Item[];
  readonly jurisdictiongeographies?: readonly Item[];
  readonly meta?: Record<string, unknown>;
  readonly [field: string]: unknown;
}

/** Severity values accepted by the events endpoint. */
export type EventSeverity = "MINOR" | "MODERATE" | "MAJOR";

/** Event type values accepted by the events endpoint. */
export type EventType = "CONSTRUCTION" | "INCIDENT" | "SPECIAL_EVENT" | "WEATHER_CONDITION";

/** Parameters accepted by {@link SurreyClient.listAreas}. */
export interface FormatParams {
  /** Response serialization format (`json`, `xml`). */
  format?: string;
}

/** Parameters accepted by {@link SurreyClient.listEvents}. */
export interface EventsParams extends FormatParams {
  /** Restrict to events with the given status. */
  status?: string;
  /** One or more severities, comma separated when several are given. */
  severity?: EventSeverity | string;
  /** Jurisdiction ID as returned by the jurisdiction resource. */
  jurisdiction?: string;
  /** One or more event types, comma separated when several are given. */
  eventType?: EventType | string;
  /** ISO 8601 creation filter, optionally prefixed with `<`, `<=`, `>` or `>=`. */
  created?: string;
  /** ISO 8601 last-update filter, optionally prefixed with `<`, `<=`, `>` or `>=`. */
  updated?: string;
  /** Road name filter, for example `Highway 1`. */
  roadName?: string;
  /** Area ID as returned by the areas resource. */
  areaId?: string;
  /** `[minLon],[minLat],[maxLon],[maxLat]` in WGS84 coordinates. */
  bbox?: string;
}

/** Constructor options for {@link SurreyClient}. */
export interface ClientOptions {
  /** API root, defaults to the server declared by the OpenAPI document. */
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

const DEFAULT_BASE_URL = "http://data.surrey.ca/open511";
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
 * Typed client for the City of Surrey Open511 real-time traffic API.
 *
 * @example
 * const client = new SurreyClient();
 * const areas = await client.listAreas({ format: "json" });
 */
export class SurreyClient {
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
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /areas` — geographical boundaries of every jurisdiction. */
  async listAreas(params: FormatParams = {}, options: RequestOptions = {}): Promise<Open511Collection> {
    return this.request<Open511Collection>("GET", "/areas", { format: params.format }, options);
  }

  /** `GET /events` — real time traffic obstruction events. */
  async listEvents(params: EventsParams = {}, options: RequestOptions = {}): Promise<Open511Collection> {
    return this.request<Open511Collection>(
      "GET",
      "/events",
      {
        format: params.format,
        status: params.status,
        severity: params.severity,
        jurisdiction: params.jurisdiction,
        event_type: params.eventType,
        created: params.created,
        updated: params.updated,
        road_name: params.roadName,
        area_id: params.areaId,
        bbox: params.bbox,
      },
      options
    );
  }

  /** `GET /jurisdiction` — jurisdictions publishing data through this API. */
  async listJurisdictions(
    params: FormatParams = {},
    options: RequestOptions = {}
  ): Promise<Open511Collection> {
    return this.request<Open511Collection>("GET", "/jurisdiction", { format: params.format }, options);
  }

  /** `GET /jurisdictiongeography` — geographical boundaries per jurisdiction. */
  async listJurisdictionGeography(
    params: FormatParams = {},
    options: RequestOptions = {}
  ): Promise<Open511Collection> {
    return this.request<Open511Collection>(
      "GET",
      "/jurisdictiongeography",
      { format: params.format },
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

/** Convenience factory mirroring `new SurreyClient(options)`. */
export function createClient(options: ClientOptions = {}): SurreyClient {
  return new SurreyClient(options);
}
