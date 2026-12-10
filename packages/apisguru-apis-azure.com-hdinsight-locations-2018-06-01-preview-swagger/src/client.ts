/**
 * Zero-dependency TypeScript SDK for the Azure HDInsight Management API
 * (`apisguru-apis-azure.com-hdinsight-locations-2018-06-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const LOCATIONS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.HDInsight/locations/{location}";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: `${LOCATIONS_PATH}/billingSpecs`,
    operationId: "Locations_ListBillingSpecs",
  },
  {
    method: "GET",
    path: `${LOCATIONS_PATH}/capabilities`,
    operationId: "Locations_GetCapabilities",
  },
  {
    method: "GET",
    path: `${LOCATIONS_PATH}/usages`,
    operationId: "Locations_ListUsages",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** The billing meters. */
export interface BillingMeters {
  readonly meter?: string;
  readonly meterParameter?: string;
  readonly unit?: string;
}

/** The disk billing meters. */
export interface DiskBillingMeters {
  readonly diskRpMeter?: string;
  readonly sku?: string;
  readonly tier?: "Standard" | "Premium";
}

/** The billing resources. */
export interface BillingResources {
  readonly billingMeters?: readonly BillingMeters[];
  readonly diskBillingMeters?: readonly DiskBillingMeters[];
  readonly region?: string;
}

/** A multidimensional virtual machine compatibility filter. */
export interface VmSizeCompatibilityFilterV2 {
  readonly clusterFlavors?: readonly string[];
  readonly clusterVersions?: readonly string[];
  readonly filterMode?: "Exclude" | "Include";
  readonly nodeTypes?: readonly string[];
  readonly osType?: readonly ("Windows" | "Linux")[];
  readonly regions?: readonly string[];
  readonly vmSizes?: readonly string[];
}

/** The response for the regional billingSpecs operation. */
export interface BillingResponseListResult {
  readonly billingResources?: readonly BillingResources[];
  readonly vmSizeFilters?: readonly VmSizeCompatibilityFilterV2[];
  readonly vmSizes?: readonly string[];
}

/** The regional quota capability. */
export interface QuotaCapability {
  readonly cores_used?: number;
  readonly max_cores_allowed?: number;
  readonly regionalQuotas?: readonly RegionalQuotaCapability[];
}

/** The regional quota capacity. */
export interface RegionalQuotaCapability {
  readonly cores_available?: number;
  readonly cores_used?: number;
  readonly region_name?: string;
}

/** The regions capability. */
export interface RegionsCapability {
  readonly available?: readonly string[];
}

/** The version properties. */
export interface VersionSpec {
  readonly componentVersions?: Record<string, string>;
  readonly displayName?: string;
  readonly friendlyName?: string;
  readonly isDefault?: string;
}

/** The version capability. */
export interface VersionsCapability {
  readonly available?: readonly VersionSpec[];
}

/** The virtual machine type compatibility filter. */
export interface VmSizeCompatibilityFilter {
  readonly ClusterFlavors?: readonly string[];
  readonly ClusterVersions?: readonly string[];
  readonly FilterMode?: string;
  readonly NodeTypes?: readonly string[];
  readonly Regions?: readonly string[];
  readonly vmsizes?: readonly string[];
}

/** The virtual machine sizes capability. */
export interface VmSizesCapability {
  readonly available?: readonly string[];
}

/** The Get Capabilities operation response. */
export interface CapabilitiesResult {
  readonly features?: readonly string[];
  readonly quota?: QuotaCapability;
  readonly regions?: Record<string, RegionsCapability>;
  readonly versions?: Record<string, VersionsCapability>;
  readonly vmSize_filters?: readonly VmSizeCompatibilityFilter[];
  readonly vmSizes?: Record<string, VmSizesCapability>;
}

/** The details about a localizable usage name. */
export interface LocalizedName {
  readonly localizedValue?: string;
  readonly value?: string;
}

/** The details about the usage of a particular limited resource. */
export interface Usage {
  readonly currentValue?: number;
  readonly limit?: number;
  readonly name?: LocalizedName;
  readonly unit?: string;
}

/** The response for the regional usages operation. */
export interface UsagesListResult {
  readonly value?: readonly Usage[];
}

/** Describes the format of an error response. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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

/** Parameters identifying one Azure location scoped resource collection. */
export interface LocationParams {
  readonly subscriptionId: string;
  readonly location: string;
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
const DEFAULT_API_VERSION = "2018-06-01-preview";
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
 * Typed client for the Azure HDInsight Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const capabilities = await client.getCapabilities({ subscriptionId, location: "West US" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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
      const value = pathParams[key];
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

  /** `GET .../locations/{location}/billingSpecs` — billing specifications for a location. */
  async listBillingSpecs(params: LocationParams, options: RequestOptions = {}): Promise<BillingResponseListResult> {
    return this.request<BillingResponseListResult>(
      "GET",
      `${LOCATIONS_PATH}/billingSpecs`,
      { subscriptionId: params.subscriptionId, location: params.location },
      options
    );
  }

  /** `GET .../locations/{location}/capabilities` — capabilities for a location. */
  async getCapabilities(params: LocationParams, options: RequestOptions = {}): Promise<CapabilitiesResult> {
    return this.request<CapabilitiesResult>(
      "GET",
      `${LOCATIONS_PATH}/capabilities`,
      { subscriptionId: params.subscriptionId, location: params.location },
      options
    );
  }

  /** `GET .../locations/{location}/usages` — usages for a location. */
  async listUsages(params: LocationParams, options: RequestOptions = {}): Promise<UsagesListResult> {
    return this.request<UsagesListResult>(
      "GET",
      `${LOCATIONS_PATH}/usages`,
      { subscriptionId: params.subscriptionId, location: params.location },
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
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      "api-version": options.apiVersion ?? this.apiVersion,
    });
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
