/**
 * Zero-dependency TypeScript SDK for the Azure API Management Network Status API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-04-11`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Path template of `NetworkStatus_ListByService`. */
const PATH_LIST_BY_SERVICE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/networkstatus";

/** Path template of `NetworkStatus_ListByLocation`. */
const PATH_LIST_BY_LOCATION =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/locations/{locationName}/networkstatus";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: PATH_LIST_BY_SERVICE,
    operationId: "NetworkStatus_ListByService",
  },
  {
    method: "GET",
    path: PATH_LIST_BY_LOCATION,
    operationId: "NetworkStatus_ListByLocation",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Connectivity status type identifier. */
export type ConnectivityStatusType = "initializing" | "success" | "failure";

/** Details about connectivity to a resource. */
export interface ConnectivityStatusContract {
  readonly name: string;
  readonly status: ConnectivityStatusType;
  readonly error?: string;
  readonly lastUpdated: string;
  readonly lastStatusChange: string;
  readonly resourceType: string;
  readonly isOptional: boolean;
}

/** Network Status details. */
export interface NetworkStatusContract {
  readonly dnsServers: readonly string[];
  readonly connectivityStatus: readonly ConnectivityStatusContract[];
}

/** Network Status in a Location. */
export interface NetworkStatusContractByLocation {
  readonly location?: string;
  readonly networkStatus?: NetworkStatusContract;
}

/** Path parameters shared by every operation of this API. */
export interface ServicePathParams {
  /** Falls back to the client's `subscriptionId` when omitted. */
  subscriptionId?: string;
  /** Falls back to the client's `resourceGroupName` when omitted. */
  resourceGroupName?: string;
  /** Falls back to the client's `serviceName` when omitted. */
  serviceName?: string;
  /** API version query parameter (falls back to the client's `apiVersion`). */
  apiVersion?: string;
}

/** Parameters for `NetworkStatus_ListByService`. */
export type ListByServiceParams = ServicePathParams;

/** Parameters for `NetworkStatus_ListByLocation`. */
export interface ListByLocationParams extends ServicePathParams {
  locationName: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription identifier used by every path template. */
  subscriptionId?: string;
  /** Azure resource group name used by every path template. */
  resourceGroupName?: string;
  /** API Management service name used by every path template. */
  serviceName?: string;
  /** API version sent as the `api-version` query parameter (default `2022-04-01-preview`). */
  apiVersion?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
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
const DEFAULT_API_VERSION = "2022-04-01-preview";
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

function requireParam(name: string, value: string | undefined): string {
  if (value === undefined || value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

function fillPath(template: string, params: Record<string, string | undefined>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, key: string) => requireParam(key, params[key]));
}

/**
 * Typed client for the Azure API Management Network Status API.
 *
 * @example
 * const client = new OrchidClient({
 *   subscriptionId: process.env.AZURE_SUBSCRIPTION_ID,
 *   resourceGroupName: "rg-apim",
 *   serviceName: "apim-prod",
 *   accessToken: process.env.AZURE_TOKEN,
 * });
 * const status = await client.networkStatusListByLocation({ locationName: "westus" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly resourceGroupName: string | undefined;
  private readonly serviceName: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.resourceGroupName = options.resourceGroupName;
    this.serviceName = options.serviceName;
    this.accessToken = options.accessToken;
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
   * `GET .../service/{serviceName}/networkstatus` (`NetworkStatus_ListByService`).
   *
   * Gets the connectivity status of external resources the service depends on,
   * for every region the service is deployed in, plus visible DNS servers.
   */
  async networkStatusListByService(
    params: ListByServiceParams = {},
    options: RequestOptions = {}
  ): Promise<NetworkStatusContractByLocation[]> {
    const path = fillPath(PATH_LIST_BY_SERVICE, {
      subscriptionId: params.subscriptionId ?? this.subscriptionId,
      resourceGroupName: params.resourceGroupName ?? this.resourceGroupName,
      serviceName: params.serviceName ?? this.serviceName,
    });
    return this.request<NetworkStatusContractByLocation[]>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /**
   * `GET .../service/{serviceName}/locations/{locationName}/networkstatus`
   * (`NetworkStatus_ListByLocation`).
   *
   * Gets the connectivity status of external resources for a single location.
   */
  async networkStatusListByLocation(
    params: ListByLocationParams,
    options: RequestOptions = {}
  ): Promise<NetworkStatusContract> {
    const path = fillPath(PATH_LIST_BY_LOCATION, {
      subscriptionId: params.subscriptionId ?? this.subscriptionId,
      resourceGroupName: params.resourceGroupName ?? this.resourceGroupName,
      serviceName: params.serviceName ?? this.serviceName,
      locationName: params.locationName,
    });
    return this.request<NetworkStatusContract>(
      "GET",
      path,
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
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
