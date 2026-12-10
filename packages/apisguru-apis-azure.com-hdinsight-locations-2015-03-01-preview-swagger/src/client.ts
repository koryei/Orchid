/**
 * Zero-dependency TypeScript SDK for the Azure HDInsight Locations API
 * (`apisguru-apis-azure.com-hdinsight-locations-2015-03-01-preview-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.HDInsight/locations/{location}/billingSpecs",
    operationId: "Locations_ListBillingSpecs",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.HDInsight/locations/{location}/capabilities",
    operationId: "Locations_GetCapabilities",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.HDInsight/locations/{location}/usages",
    operationId: "Locations_ListUsages",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** The billing meters for one region. */
export interface BillingMeters {
  readonly meter?: string;
  readonly meterParameter?: string;
  readonly unit?: string;
}

/** The managed disk billing meters for one region. */
export interface DiskBillingMeters {
  readonly diskRpMeter?: string;
  readonly sku?: string;
  readonly tier?: "Standard" | "Premium";
}

/** The billing resources of one region. */
export interface BillingResources {
  readonly billingMeters?: readonly BillingMeters[];
  readonly diskBillingMeters?: readonly DiskBillingMeters[];
  readonly region?: string;
}

/** A multidimensional virtual machine size compatibility filter. */
export interface VmSizeCompatibilityFilterV2 {
  readonly clusterFlavors?: readonly string[];
  readonly clusterVersions?: readonly string[];
  readonly filterMode?: "Exclude" | "Include";
  readonly nodeTypes?: readonly string[];
  readonly osType?: readonly ("Windows" | "Linux")[];
  readonly regions?: readonly string[];
  readonly vmSizes?: readonly string[];
}

/** Response of `Locations_ListBillingSpecs`. */
export interface BillingResponseListResult {
  readonly billingResources?: readonly BillingResources[];
  readonly vmSizeFilters?: readonly VmSizeCompatibilityFilterV2[];
  readonly vmSizes?: readonly string[];
}

/** The localized name of a limited resource. */
export interface LocalizedName {
  readonly localizedValue?: string;
  readonly value?: string;
}

/** Regional quota capacity. */
export interface RegionalQuotaCapability {
  readonly cores_available?: number;
  readonly cores_used?: number;
  readonly region_name?: string;
}

/** Regional quota capability of the subscription. */
export interface QuotaCapability {
  readonly cores_used?: number;
  readonly max_cores_allowed?: number;
  readonly regionalQuotas?: readonly RegionalQuotaCapability[];
}

/** Region availability for one cluster kind. */
export interface RegionsCapability {
  readonly available?: readonly string[];
}

/** One HDInsight version definition. */
export interface VersionSpec {
  readonly componentVersions?: Record<string, string>;
  readonly displayName?: string;
  readonly friendlyName?: string;
  readonly isDefault?: string;
}

/** Version availability for one cluster kind. */
export interface VersionsCapability {
  readonly available?: readonly VersionSpec[];
}

/** Virtual machine size availability for one cluster kind. */
export interface VmSizesCapability {
  readonly available?: readonly string[];
}

/** Legacy multidimensional virtual machine size compatibility filter. */
export interface VmSizeCompatibilityFilter {
  readonly ClusterFlavors?: readonly string[];
  readonly ClusterVersions?: readonly string[];
  readonly FilterMode?: string;
  readonly NodeTypes?: readonly string[];
  readonly Regions?: readonly string[];
  readonly vmsizes?: readonly string[];
}

/** Response of `Locations_GetCapabilities`. */
export interface CapabilitiesResult {
  readonly features?: readonly string[];
  readonly quota?: QuotaCapability;
  readonly regions?: Record<string, RegionsCapability>;
  readonly versions?: Record<string, VersionsCapability>;
  readonly vmSize_filters?: readonly VmSizeCompatibilityFilter[];
  readonly vmSizes?: Record<string, VmSizesCapability>;
}

/** Details about the usage of a limited resource. */
export interface Usage {
  readonly currentValue?: number;
  readonly limit?: number;
  readonly name?: LocalizedName;
  readonly unit?: string;
}

/** Response of `Locations_ListUsages`. */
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
  /** Subscription that owns the requests (fills the `subscriptionId` path parameter). */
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
  readonly subscriptionId?: string;
}

/** Parameters identifying one Azure location (region). */
export interface LocationParams {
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
const DEFAULT_API_VERSION = "2015-03-01-preview";
const LOCATION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.HDInsight/locations/{location}";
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
 * Typed client for the Azure HDInsight Locations API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN, subscriptionId });
 * const capabilities = await client.getCapabilities({ location: "eastus" });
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

  /** `GET .../locations/{location}/billingSpecs` — billing specifications for a location. */
  async listBillingSpecs(params: LocationParams, options: RequestOptions = {}): Promise<BillingResponseListResult> {
    return this.request<BillingResponseListResult>(
      "GET",
      `${LOCATION_PATH}/billingSpecs`,
      { location: params.location },
      undefined,
      options
    );
  }

  /** `GET .../locations/{location}/capabilities` — capabilities for a location. */
  async getCapabilities(params: LocationParams, options: RequestOptions = {}): Promise<CapabilitiesResult> {
    return this.request<CapabilitiesResult>(
      "GET",
      `${LOCATION_PATH}/capabilities`,
      { location: params.location },
      undefined,
      options
    );
  }

  /** `GET .../locations/{location}/usages` — usages for a location. */
  async listUsages(params: LocationParams, options: RequestOptions = {}): Promise<UsagesListResult> {
    return this.request<UsagesListResult>(
      "GET",
      `${LOCATION_PATH}/usages`,
      { location: params.location },
      undefined,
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
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const params: Record<string, PathValue> = { ...pathParams };
    if (options.subscriptionId !== undefined) {
      params.subscriptionId = options.subscriptionId;
    }
    const url = this.buildUrl(pathTemplate, params, {
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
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
