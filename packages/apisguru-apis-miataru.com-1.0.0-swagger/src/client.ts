/**
 * Zero-dependency TypeScript SDK for the Miataru API
 * (`apisguru-apis-miataru.com-1.0.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { sanitizePathSegment } from "./paths";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/GetLocation", operationId: "getLocation" },
  { method: "GET", path: "/GetLocationGeoJSON/{deviceID}", operationId: "getLocationGeoJSON" },
  { method: "POST", path: "/GetLocationHistory", operationId: "getLocationHistory" },
  { method: "POST", path: "/GetVisitorHistory", operationId: "getVisitorHistory" },
  { method: "POST", path: "/UpdateLocation", operationId: "updateLocation" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Optional request configuration accepted by the Miataru service methods. */
export interface MiataruConfig {
  readonly RequestMiataruDeviceID: string;
}

/** One device whose location is requested. */
export interface MiataruGetLocationDevice {
  readonly Device: string;
}

/** Body of `POST /GetLocation`. */
export interface GetLocationRequest {
  readonly MiataruConfig?: MiataruConfig;
  readonly MiataruGetLocation: readonly MiataruGetLocationDevice[];
}

/** A single stored location record. */
export interface MiataruLocation {
  readonly Device: string;
  readonly Timestamp: string;
  readonly Longitude: string;
  readonly Latitude: string;
  readonly HorizontalAccuracy: string;
}

/** Response of `POST /GetLocation`. */
export interface GetLocationResponse {
  readonly MiataruLocation: readonly MiataruLocation[];
}

/** GeoJSON geometry of a device location. */
export interface GeoJsonGeometry {
  readonly type: string;
  readonly coordinates: readonly number[];
}

/** GeoJSON properties of a device location. */
export interface GeoJsonProperties {
  readonly name: string;
}

/** Response of `GET /GetLocationGeoJSON/{deviceID}`. */
export interface GetLocationGeoJSONResponse {
  readonly geometry: GeoJsonGeometry;
  readonly properties: GeoJsonProperties;
  readonly type: string;
}

/** Body of `POST /GetLocationHistory`. */
export interface GetLocationHistoryRequest {
  readonly MiataruConfig?: MiataruConfig;
  readonly MiataruGetLocationHistory: {
    readonly Device: string;
    readonly Amount: string;
  };
}

/** Server-side location history configuration. */
export interface MiataruServerConfig {
  readonly MaximumNumberOfLocationUpdates: string;
  readonly AvailableDeviceLocationUpdates: string;
}

/** Response of `POST /GetLocationHistory`. */
export interface GetLocationHistoryResponse {
  readonly MiataruServerConfig: MiataruServerConfig;
  readonly MiataruLocation: readonly MiataruLocation[];
}

/** Body of `POST /GetVisitorHistory`. */
export interface GetVisitorHistoryRequest {
  readonly MiataruGetVisitorHistory: {
    readonly Device: string;
    readonly Amount: string;
  };
}

/** One recorded visitor of a device. */
export interface MiataruVisitors {
  readonly DeviceID: string;
  readonly TimeStamp: string;
}

/** Server-side visitor history configuration. */
export interface MiataruVisitorServerConfig {
  readonly MaximumNumberOfVisitorHistory: string;
  readonly AvailableVisitorHistory: string;
}

/** Response of `POST /GetVisitorHistory`. */
export interface GetVisitorHistoryResponse {
  readonly MiataruServerConfig: MiataruVisitorServerConfig;
  readonly MiataruVisitors: readonly MiataruVisitors[];
}

/** Update configuration sent with `POST /UpdateLocation`. */
export interface MiataruUpdateConfig {
  readonly EnableLocationHistory: string;
  readonly LocationDataRetentionTime: string;
}

/** Body of `POST /UpdateLocation`. */
export interface UpdateLocationRequest {
  readonly MiataruConfig: MiataruUpdateConfig;
  readonly MiataruLocation: readonly MiataruLocation[];
}

/** Acknowledgement returned by `POST /UpdateLocation`. */
export interface Ack {
  readonly MiataruResponse: string;
  readonly MiataruVerboseResponse: string;
}

/** Constructor options for {@link MiataruClient}. */
export interface ClientOptions {
  /** API root, defaults to the first HTTPS server of the OpenAPI document. */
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

const DEFAULT_BASE_URL = "https://service.miataru.com/v1";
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
 * Typed client for the Miataru API.
 *
 * @example
 * const client = new MiataruClient();
 * const location = await client.getLocation({ MiataruGetLocation: [{ Device: "abc" }] });
 */
export class MiataruClient {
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

  /** `POST /GetLocation` — latest known location of one or more devices. */
  async getLocation(
    body: GetLocationRequest,
    options: RequestOptions = {}
  ): Promise<GetLocationResponse> {
    return this.request<GetLocationResponse>("POST", "/GetLocation", body, options);
  }

  /** `GET /GetLocationGeoJSON/{deviceID}` — device location as GeoJSON. */
  async getLocationGeoJSON(
    deviceID: string,
    options: RequestOptions = {}
  ): Promise<GetLocationGeoJSONResponse> {
    const path = `/GetLocationGeoJSON/${sanitizePathSegment(deviceID)}`;
    return this.request<GetLocationGeoJSONResponse>("GET", path, undefined, options);
  }

  /** `POST /GetLocationHistory` — stored location history of one device. */
  async getLocationHistory(
    body: GetLocationHistoryRequest,
    options: RequestOptions = {}
  ): Promise<GetLocationHistoryResponse> {
    return this.request<GetLocationHistoryResponse>("POST", "/GetLocationHistory", body, options);
  }

  /** `POST /GetVisitorHistory` — visitor history of one device. */
  async getVisitorHistory(
    body: GetVisitorHistoryRequest,
    options: RequestOptions = {}
  ): Promise<GetVisitorHistoryResponse> {
    return this.request<GetVisitorHistoryResponse>("POST", "/GetVisitorHistory", body, options);
  }

  /** `POST /UpdateLocation` — publish new locations for devices. */
  async updateLocation(body: UpdateLocationRequest, options: RequestOptions = {}): Promise<Ack> {
    return this.request<Ack>("POST", "/UpdateLocation", body, options);
  }

  private async request<T>(
    method: string,
    path: string,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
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
        const payload = body === undefined ? undefined : JSON.stringify(body);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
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

/** Convenience factory mirroring `new MiataruClient(options)`. */
export function createClient(options: ClientOptions = {}): MiataruClient {
  return new MiataruClient(options);
}
