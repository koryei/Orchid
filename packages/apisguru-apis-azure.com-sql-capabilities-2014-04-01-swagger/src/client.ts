/**
 * Zero-dependency TypeScript SDK for the Azure SQL Database capabilities API
 * (`apisguru-apis-azure.com-sql-capabilities-2014-04-01-swagger`).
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
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationId}/capabilities",
    operationId: "Capabilities_ListByLocation",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Availability status of a capability. */
export type CapabilityStatus = "Visible" | "Available" | "Default" | "Disabled";

/** Units a size limit is expressed in. */
export type MaxSizeUnit = "Megabytes" | "Gigabytes" | "Terabytes" | "Petabytes";

/** The maximum size limits for a database. */
export interface MaxSizeCapability {
  readonly limit?: number;
  readonly status?: CapabilityStatus;
  readonly unit?: MaxSizeUnit;
}

/** A possible performance level of a service objective capability. */
export interface PerformanceLevel {
  readonly unit?: "DTU";
  readonly value?: number;
}

/** The service objectives capability. */
export interface ServiceObjectiveCapability {
  readonly id?: string;
  readonly includedMaxSize?: MaxSizeCapability;
  readonly name?: string;
  readonly performanceLevel?: PerformanceLevel;
  readonly status?: CapabilityStatus;
  readonly supportedMaxSizes?: readonly MaxSizeCapability[];
}

/** The database edition capabilities. */
export interface EditionCapability {
  readonly name?: string;
  readonly status?: CapabilityStatus;
  readonly supportedServiceLevelObjectives?: readonly ServiceObjectiveCapability[];
  readonly zoneRedundant?: boolean;
}

/** The minimum per-database DTU capability. */
export interface ElasticPoolPerDatabaseMinDtuCapability {
  readonly limit?: number;
  readonly status?: CapabilityStatus;
}

/** The max per-database DTU capability. */
export interface ElasticPoolPerDatabaseMaxDtuCapability {
  readonly limit?: number;
  readonly status?: CapabilityStatus;
  readonly supportedPerDatabaseMinDtus?: readonly ElasticPoolPerDatabaseMinDtuCapability[];
}

/** The Elastic Pool DTU capability. */
export interface ElasticPoolDtuCapability {
  readonly includedMaxSize?: MaxSizeCapability;
  readonly limit?: number;
  readonly maxDatabaseCount?: number;
  readonly status?: CapabilityStatus;
  readonly supportedMaxSizes?: readonly MaxSizeCapability[];
  readonly supportedPerDatabaseMaxDtus?: readonly ElasticPoolPerDatabaseMaxDtuCapability[];
  readonly supportedPerDatabaseMaxSizes?: readonly MaxSizeCapability[];
}

/** The elastic pool edition capabilities. */
export interface ElasticPoolEditionCapability {
  readonly name?: string;
  readonly status?: CapabilityStatus;
  readonly supportedElasticPoolDtus?: readonly ElasticPoolDtuCapability[];
  readonly zoneRedundant?: boolean;
}

/** The server capabilities. */
export interface ServerVersionCapability {
  readonly name?: string;
  readonly status?: CapabilityStatus;
  readonly supportedEditions?: readonly EditionCapability[];
  readonly supportedElasticPoolEditions?: readonly ElasticPoolEditionCapability[];
}

/** The capabilities for a location. */
export interface LocationCapabilities {
  readonly name?: string;
  readonly status?: CapabilityStatus;
  readonly supportedServerVersions?: readonly ServerVersionCapability[];
}

/** Parameters accepted by {@link OrchidClient.capabilitiesListByLocation}. */
export interface CapabilitiesListByLocationParams {
  subscriptionId: string;
  locationId: string;
  apiVersion?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API version query value, defaults to `2014-04-01`. */
  apiVersion?: string;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2014-04-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`${label} must not be empty`);
  }
  return encodeURIComponent(value);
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
 * Typed client for the Azure SQL Database capabilities API.
 *
 * @example
 * const client = new OrchidClient();
 * const caps = await client.capabilitiesListByLocation({
 *   subscriptionId: "00000000-1111-2222-3333-444444444444",
 *   locationId: "eastus2euap",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationId}/capabilities`
   * — gets the capabilities available for the specified location.
   */
  async capabilitiesListByLocation(
    params: CapabilitiesListByLocationParams,
    options: RequestOptions = {}
  ): Promise<LocationCapabilities> {
    const subscriptionId = encodeSegment(params.subscriptionId, "subscriptionId");
    const locationId = encodeSegment(params.locationId, "locationId");
    return this.request<LocationCapabilities>(
      "GET",
      `/subscriptions/${subscriptionId}/providers/Microsoft.Sql/locations/${locationId}/capabilities`,
      { "api-version": params.apiVersion ?? this.apiVersion },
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
