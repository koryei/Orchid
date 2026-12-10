/**
 * Zero-dependency TypeScript SDK for the Azure SQL Database capabilities API
 * (`apisguru-apis-azure.com-sql-capabilities-2017-10-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Path template of the only operation in the OpenAPI document. */
export const CAPABILITIES_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationName}/capabilities";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: CAPABILITIES_PATH,
    operationId: "Capabilities_ListByLocation",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Units a capability limit can be expressed in. */
export type CapabilityStatus = "Visible" | "Available" | "Default" | "Disabled";

/** Unit type used to measure a performance level. */
export type PerformanceLevelUnit = "DTU" | "VCores";

/** Units used by a maximum size capability. */
export type MaxSizeUnit = "Megabytes" | "Gigabytes" | "Terabytes" | "Petabytes";

/** Units used by a log size capability. */
export type LogSizeUnit = MaxSizeUnit | "Percent";

/** The maximum size capability. */
export interface MaxSizeCapability {
  readonly limit?: number;
  readonly unit?: MaxSizeUnit;
}

/** The log size capability. */
export interface LogSizeCapability {
  readonly limit?: number;
  readonly unit?: LogSizeUnit;
}

/** The maximum size range capability. */
export interface MaxSizeRangeCapability {
  readonly logSize?: LogSizeCapability;
  readonly maxValue?: MaxSizeCapability;
  readonly minValue?: MaxSizeCapability;
  readonly reason?: string;
  readonly scaleSize?: MaxSizeCapability;
  readonly status?: CapabilityStatus;
}

/** The performance level capability. */
export interface PerformanceLevelCapability {
  readonly unit?: PerformanceLevelUnit;
  readonly value?: number;
}

/** An ARM Resource SKU. */
export interface Sku {
  readonly capacity?: number;
  readonly family?: string;
  readonly name: string;
  readonly size?: string;
  readonly tier?: string;
}

/** The license type capability. */
export interface LicenseTypeCapability {
  readonly name?: string;
  readonly reason?: string;
  readonly status?: CapabilityStatus;
}

/** The service objectives capability. */
export interface ServiceObjectiveCapability {
  readonly id?: string;
  readonly includedMaxSize?: MaxSizeCapability;
  readonly name?: string;
  readonly performanceLevel?: PerformanceLevelCapability;
  readonly reason?: string;
  readonly sku?: Sku;
  readonly status?: CapabilityStatus;
  readonly supportedLicenseTypes?: readonly LicenseTypeCapability[];
  readonly supportedMaxSizes?: readonly MaxSizeRangeCapability[];
}

/** The edition capability. */
export interface EditionCapability {
  readonly name?: string;
  readonly reason?: string;
  readonly status?: CapabilityStatus;
  readonly supportedServiceLevelObjectives?: readonly ServiceObjectiveCapability[];
  readonly zoneRedundant?: boolean;
}

/** The minimum per-database performance level capability. */
export interface ElasticPoolPerDatabaseMinPerformanceLevelCapability {
  readonly limit?: number;
  readonly reason?: string;
  readonly status?: CapabilityStatus;
  readonly unit?: PerformanceLevelUnit;
}

/** The max per-database performance level capability. */
export interface ElasticPoolPerDatabaseMaxPerformanceLevelCapability {
  readonly limit?: number;
  readonly reason?: string;
  readonly status?: CapabilityStatus;
  readonly supportedPerDatabaseMinPerformanceLevels?: readonly ElasticPoolPerDatabaseMinPerformanceLevelCapability[];
  readonly unit?: PerformanceLevelUnit;
}

/** The Elastic Pool performance level capability. */
export interface ElasticPoolPerformanceLevelCapability {
  readonly includedMaxSize?: MaxSizeCapability;
  readonly maxDatabaseCount?: number;
  readonly performanceLevel?: PerformanceLevelCapability;
  readonly reason?: string;
  readonly sku?: Sku;
  readonly status?: CapabilityStatus;
  readonly supportedLicenseTypes?: readonly LicenseTypeCapability[];
  readonly supportedMaxSizes?: readonly MaxSizeRangeCapability[];
  readonly supportedPerDatabaseMaxPerformanceLevels?: readonly ElasticPoolPerDatabaseMaxPerformanceLevelCapability[];
  readonly supportedPerDatabaseMaxSizes?: readonly MaxSizeRangeCapability[];
}

/** The elastic pool edition capability. */
export interface ElasticPoolEditionCapability {
  readonly name?: string;
  readonly reason?: string;
  readonly status?: CapabilityStatus;
  readonly supportedElasticPoolPerformanceLevels?: readonly ElasticPoolPerformanceLevelCapability[];
  readonly zoneRedundant?: boolean;
}

/** The managed instance virtual cores capability. */
export interface ManagedInstanceVcoresCapability {
  readonly name?: string;
  readonly reason?: string;
  readonly status?: CapabilityStatus;
  readonly value?: number;
}

/** The managed server family capability. */
export interface ManagedInstanceFamilyCapability {
  readonly includedMaxSize?: MaxSizeCapability;
  readonly name?: string;
  readonly reason?: string;
  readonly sku?: string;
  readonly status?: CapabilityStatus;
  readonly supportedLicenseTypes?: readonly LicenseTypeCapability[];
  readonly supportedStorageSizes?: readonly MaxSizeRangeCapability[];
  readonly supportedVcoresValues?: readonly ManagedInstanceVcoresCapability[];
}

/** The managed server capability. */
export interface ManagedInstanceEditionCapability {
  readonly name?: string;
  readonly reason?: string;
  readonly status?: CapabilityStatus;
  readonly supportedFamilies?: readonly ManagedInstanceFamilyCapability[];
}

/** The managed instance capability. */
export interface ManagedInstanceVersionCapability {
  readonly name?: string;
  readonly reason?: string;
  readonly status?: CapabilityStatus;
  readonly supportedEditions?: readonly ManagedInstanceEditionCapability[];
}

/** The server capability. */
export interface ServerVersionCapability {
  readonly name?: string;
  readonly reason?: string;
  readonly status?: CapabilityStatus;
  readonly supportedEditions?: readonly EditionCapability[];
  readonly supportedElasticPoolEditions?: readonly ElasticPoolEditionCapability[];
}

/** The location capability. */
export interface LocationCapabilities {
  readonly name?: string;
  readonly reason?: string;
  readonly status?: CapabilityStatus;
  readonly supportedManagedInstanceVersions?: readonly ManagedInstanceVersionCapability[];
  readonly supportedServerVersions?: readonly ServerVersionCapability[];
}

/** Groups of capabilities that can be requested from the location endpoint. */
export type CapabilityGroup =
  | "supportedEditions"
  | "supportedElasticPoolEditions"
  | "supportedManagedInstanceVersions";

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription identifier used to fill `{subscriptionId}`. */
  subscriptionId?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  readonly apiVersion?: string;
}

/** Parameters accepted by the location capabilities operation. */
export interface ListByLocationParams {
  /** The location name whose capabilities are retrieved. */
  readonly locationName: string;
  /** If specified, restricts the response to only include the selected item. */
  readonly include?: CapabilityGroup;
  /** Overrides the client subscription id for this call. */
  readonly subscriptionId?: string;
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
const DEFAULT_API_VERSION = "2017-10-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure SQL Database capabilities API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token, subscriptionId });
 * const capabilities = await client.listByLocation({ locationName: "northeurope" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * `GET .../locations/{locationName}/capabilities` — gets the subscription
   * capabilities available for the specified location.
   */
  async listByLocation(
    params: ListByLocationParams,
    options: RequestOptions = {}
  ): Promise<LocationCapabilities> {
    return this.request<LocationCapabilities>(
      "GET",
      CAPABILITIES_PATH,
      {
        subscriptionId: params.subscriptionId ?? this.subscriptionId,
        locationName: params.locationName,
      },
      { include: params.include, "api-version": options.apiVersion ?? this.apiVersion },
      options
    );
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, query);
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
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
