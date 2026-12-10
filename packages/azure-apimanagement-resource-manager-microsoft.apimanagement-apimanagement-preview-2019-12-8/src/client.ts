/**
 * Zero-dependency TypeScript SDK for the Azure API Management resource manager
 * Network Status API (`2019-12-01-preview`).
 *
 * Only Web Standards are used: `fetch`, `URL`, `Headers` and `AbortController`.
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/networkstatus",
    operationId: "NetworkStatus_ListByService",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/locations/{locationName}/networkstatus",
    operationId: "NetworkStatus_ListByLocation",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Resource Connectivity Status Type identifier (`x-ms-enum` ConnectivityStatusType). */
export type ConnectivityStatusType = "initializing" | "success" | "failure";

/** Details about connectivity to a resource. */
export interface ConnectivityStatusContract {
  /** Hostname of the resource the service depends on. */
  readonly name: string;
  /** Resource connectivity status. */
  readonly status: ConnectivityStatusType;
  /** Error details of the connectivity to the resource. */
  readonly error?: string;
  /** When the connectivity status was last updated (ISO 8601). */
  readonly lastUpdated: string;
  /** When the connectivity status last changed (ISO 8601). */
  readonly lastStatusChange: string;
}

/** Network status details of an API Management deployment. */
export interface NetworkStatusContract {
  /** DNS server IPv4 addresses visible to the deployment. */
  readonly dnsServers: readonly string[];
  /** Connectivity status of every resource the service depends on. */
  readonly connectivityStatus: readonly ConnectivityStatusContract[];
}

/** Network status of one location in which the service is deployed. */
export interface NetworkStatusContractByLocation {
  /** Location of the service. */
  readonly location?: string;
  /** Network status in that location. */
  readonly networkStatus?: NetworkStatusContract;
}

/** Identifies an API Management service instance. */
export interface ServiceScopeInput {
  /** Subscription id; falls back to the client default when omitted. */
  subscriptionId?: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Identifies an API Management service instance and one of its locations. */
export interface LocationScopeInput extends ServiceScopeInput {
  locationName: string;
}

/** Constructor options for {@link ApiManagementClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure Active Directory bearer token (`azure_auth` / `user_impersonation`). */
  apiToken?: string;
  /** Default subscription id used when a call omits it. */
  subscriptionId?: string;
  /** Value sent as the `api-version` query parameter (default `2019-12-01-preview`). */
  apiVersion?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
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
const DEFAULT_API_VERSION = "2019-12-01-preview";
const SERVICE_PATH = SDK_ENDPOINTS[0]?.path ?? "";
const LOCATION_PATH = SDK_ENDPOINTS[1]?.path ?? "";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);
const MAX_RETRY_DELAY_MS = 2_000;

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

function parseRetryAfter(value: string | null): number | null {
  if (!value) {
    return null;
  }
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return seconds * 1000;
  }
  const date = Date.parse(value);
  if (Number.isFinite(date)) {
    const delta = date - Date.now();
    return delta > 0 ? delta : 0;
  }
  return null;
}

/**
 * Typed client for the Azure API Management Network Status API.
 *
 * @example
 * const client = new ApiManagementClient({ apiToken: token, subscriptionId: sub });
 * const status = await client.listNetworkStatusByService({ resourceGroupName: "rg", serviceName: "apim" });
 */
export class ApiManagementClient {
  readonly baseUrl: string;
  private readonly apiToken: string | undefined;
  private readonly subscriptionId: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiToken = options.apiToken;
    this.subscriptionId = options.subscriptionId;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build the fully qualified URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) {
      throw new Error(`Unsafe request path: ${path}`);
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const expanded = path.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
      const value = pathParams[name];
      if (value === undefined || value === "") {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(value);
    });
    const url = new URL(`${base}${expanded}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * `GET .../service/{serviceName}/networkstatus` (`NetworkStatus_ListByService`).
   *
   * Connectivity status to the external resources the service depends on,
   * for every region in which the service is deployed.
   */
  async listNetworkStatusByService(
    scope: ServiceScopeInput,
    options: RequestOptions = {}
  ): Promise<NetworkStatusContractByLocation[]> {
    return this.request<NetworkStatusContractByLocation[]>(
      "GET",
      SERVICE_PATH,
      {
        subscriptionId: this.requireSubscription(scope.subscriptionId),
        resourceGroupName: scope.resourceGroupName,
        serviceName: scope.serviceName,
      },
      {},
      options
    );
  }

  /**
   * `GET .../service/{serviceName}/locations/{locationName}/networkstatus`
   * (`NetworkStatus_ListByLocation`).
   *
   * Connectivity status and visible DNS servers for one location.
   */
  async listNetworkStatusByLocation(
    scope: LocationScopeInput,
    options: RequestOptions = {}
  ): Promise<NetworkStatusContract> {
    return this.request<NetworkStatusContract>(
      "GET",
      LOCATION_PATH,
      {
        subscriptionId: this.requireSubscription(scope.subscriptionId),
        resourceGroupName: scope.resourceGroupName,
        serviceName: scope.serviceName,
        locationName: scope.locationName,
      },
      {},
      options
    );
  }

  private requireSubscription(explicit: string | undefined): string {
    const value = explicit ?? this.subscriptionId;
    if (!value) {
      throw new Error("subscriptionId is required (pass it per call or to the constructor)");
    }
    return value;
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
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
        if (this.apiToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.apiToken)}`);
        }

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
        if (attempt < this.maxRetries && options.signal?.aborted !== true) {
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
    const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));
    if (retryAfter !== null) {
      return Math.min(retryAfter, MAX_RETRY_DELAY_MS);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new ApiManagementClient(options)`. */
export function createClient(options: ClientOptions = {}): ApiManagementClient {
  return new ApiManagementClient(options);
}
