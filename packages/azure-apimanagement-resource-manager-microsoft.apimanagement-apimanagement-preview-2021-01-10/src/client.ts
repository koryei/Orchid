/**
 * Zero-dependency TypeScript SDK for the Azure API Management network status
 * API (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-01-10`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const NETWORK_STATUS_BY_SERVICE_PATH = `${SERVICE_PATH}/networkstatus`;
const NETWORK_STATUS_BY_LOCATION_PATH = `${SERVICE_PATH}/locations/{locationName}/networkstatus`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: NETWORK_STATUS_BY_SERVICE_PATH,
    operationId: "NetworkStatus_ListByService",
  },
  {
    method: "GET",
    path: NETWORK_STATUS_BY_LOCATION_PATH,
    operationId: "NetworkStatus_ListByLocation",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Resource Connectivity Status Type identifier. */
export type ConnectivityStatusType = "initializing" | "success" | "failure";

/** Details about connectivity to a resource. */
export interface ConnectivityStatusContract {
  /** Error details of the connectivity to the resource. */
  readonly error?: string;
  /** Whether the dependency is optional. */
  readonly isOptional: boolean;
  /** When the connectivity status last changed (ISO 8601 date-time). */
  readonly lastStatusChange: string;
  /** When the connectivity status was last updated (ISO 8601 date-time). */
  readonly lastUpdated: string;
  /** Hostname of the resource the service depends on. */
  readonly name: string;
  /** Resource type of the dependency. */
  readonly resourceType: string;
  /** Resource connectivity status. */
  readonly status: ConnectivityStatusType;
}

/** Network Status details. */
export interface NetworkStatusContract {
  /** Connectivity status of every resource the service depends on. */
  readonly connectivityStatus: readonly ConnectivityStatusContract[];
  /** DNS servers visible to the deployment (IPv4 addresses). */
  readonly dnsServers: readonly string[];
}

/** Network Status in a Location. */
export interface NetworkStatusContractByLocation {
  /** Location of the service. */
  readonly location?: string;
  readonly networkStatus?: NetworkStatusContract;
}

/** Error Field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error Body contract. */
export interface ErrorBodyContract {
  readonly code?: string;
  readonly message?: string;
  readonly details?: readonly ErrorFieldContract[];
}

/** Error Response. */
export interface ErrorResponse {
  readonly error?: ErrorBodyContract;
}

/** Shared path parameters of every network status operation. */
export interface NetworkStatusScopeParams {
  /** The name of the resource group. */
  resourceGroupName: string;
  /** The name of the API Management service. */
  serviceName: string;
  /** Version of the API to be used with the client request. */
  apiVersion?: string;
}

/** Parameters accepted by {@link OrchidClient.networkStatusListByService}. */
export type ListByServiceParams = NetworkStatusScopeParams;

/** Parameters accepted by {@link OrchidClient.networkStatusListByLocation}. */
export interface ListByLocationParams extends NetworkStatusScopeParams {
  /** Location in which the API Management service is deployed, e.g. `West US`. */
  locationName: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription id used to fill `{subscriptionId}`. */
  subscriptionId?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string;
  /** Default `api-version` query value (default `2021-01-01-preview`). */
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
const DEFAULT_API_VERSION = "2021-01-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

interface RawResponse {
  readonly status: number;
  readonly ok: boolean;
  readonly headers: Headers;
  readonly text: string;
}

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

function segment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
}

function parseJson(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  return JSON.parse(text);
}

/**
 * Typed client for the Azure API Management network status API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken });
 * const statuses = await client.networkStatusListByService({ resourceGroupName: "rg1", serviceName: "apimService1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.accessToken = options.accessToken;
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

  /** Fill `{placeholder}` segments of an OpenAPI path template. */
  resolvePath(template: string, values: Record<string, string>): string {
    return template.replace(/\{([A-Za-z0-9_]+)\}/g, (match: string, key: string): string => {
      const value = values[key];
      return value === undefined ? match : segment(value);
    });
  }

  /**
   * `GET .../service/{serviceName}/networkstatus` (`NetworkStatus_ListByService`)
   * — gets the connectivity status and DNS servers for every region in which
   * the service is deployed.
   */
  async networkStatusListByService(
    params: ListByServiceParams,
    options: RequestOptions = {}
  ): Promise<readonly NetworkStatusContractByLocation[]> {
    const path = this.resolvePath(NETWORK_STATUS_BY_SERVICE_PATH, {
      subscriptionId: this.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    });
    const raw = await this.send(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
    return this.decode<readonly NetworkStatusContractByLocation[]>(raw, "GET", path);
  }

  /**
   * `GET .../service/{serviceName}/locations/{locationName}/networkstatus`
   * (`NetworkStatus_ListByLocation`) — gets the connectivity status and DNS
   * servers for one location of the service deployment.
   */
  async networkStatusListByLocation(
    params: ListByLocationParams,
    options: RequestOptions = {}
  ): Promise<NetworkStatusContract> {
    const path = this.resolvePath(NETWORK_STATUS_BY_LOCATION_PATH, {
      subscriptionId: this.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
      locationName: params.locationName,
    });
    const raw = await this.send(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
    return this.decode<NetworkStatusContract>(raw, "GET", path);
  }

  private decode<T>(raw: RawResponse, method: string, path: string): T {
    if (!raw.ok) {
      throw new ApiError(`HTTP ${raw.status} for ${method} ${path}`, raw.status, this.errorBody(raw.text));
    }
    try {
      return parseJson(raw.text) as T;
    } catch {
      throw new ApiError("Malformed JSON response", raw.status, raw.text);
    }
  }

  private errorBody(text: string): unknown {
    try {
      return parseJson(text);
    } catch {
      return text;
    }
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    payload: { body?: unknown; headers?: Record<string, string> } | undefined,
    options: RequestOptions
  ): Promise<RawResponse> {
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
        for (const [key, value] of Object.entries(payload?.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload?.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(payload.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const raw: RawResponse = {
          status: response.status,
          ok: response.ok,
          headers: response.headers,
          text,
        };

        if (response.ok) {
          return raw;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          this.errorBody(text)
        );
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
