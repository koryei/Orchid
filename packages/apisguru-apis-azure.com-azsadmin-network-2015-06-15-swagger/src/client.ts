/**
 * Zero-dependency TypeScript SDK for the Azure Stack Admin Network Management
 * API (`apisguru-apis-azure.com-azsadmin-network-2015-06-15-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.Network.Admin/locations", operationId: "OnPremLocations_List" },
  {
    method: "GET",
    path: "/providers/Microsoft.Network.Admin/locations/{location}/operationResults",
    operationId: "LocationsOperationResults_List",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Network.Admin/locations/{location}/operations",
    operationId: "LocationsOperations_List",
  },
  { method: "GET", path: "/providers/Microsoft.Network.Admin/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network.Admin/adminOverview",
    operationId: "ResourceProviderState_Get",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Localized display information for an operation. */
export interface Display {
  readonly operation?: string;
  readonly resource?: string;
  readonly description?: string;
  readonly provider?: string;
}

/** A supported REST operation. */
export interface Operation {
  readonly name?: string;
  readonly display?: Display;
}

/** Paged list of supported operations. */
export interface OperationList {
  readonly value?: readonly Operation[];
  readonly nextLink?: string;
}

/** Describes a supported location. */
export interface Location {
  readonly name?: string;
}

/** Paged list of locations. */
export interface LocationsList {
  readonly value?: readonly Location[];
  readonly nextLink?: string;
}

/** Describes the result of a given operation. */
export interface OperationResult {
  readonly name?: string;
}

/** Paged list of operation results. */
export interface OperationResultList {
  readonly value?: readonly OperationResult[];
  readonly nextLink?: string;
}

/** Resource usage information. */
export interface AdminOverviewResourceUsage {
  readonly inUseResourceCount?: number;
  readonly totalResourceCount?: number;
}

/** Resource health information. */
export interface AdminOverviewResourceHealth {
  readonly errorResourceCount?: number;
  readonly healthUnknownCount?: number;
  readonly healthyResourceCount?: number;
  readonly totalResourceCount?: number;
  readonly warningResourceCount?: number;
}

/** Admin overview properties. */
export interface AdminOverviewProperties {
  readonly backendIpUsage?: AdminOverviewResourceUsage;
  readonly loadBalancerMuxHealth?: AdminOverviewResourceHealth;
  readonly macAddressUsage?: AdminOverviewResourceUsage;
  readonly provisioningState?: string;
  readonly publicIpAddressUsage?: AdminOverviewResourceUsage;
  readonly virtualGatewayHealth?: AdminOverviewResourceHealth;
  readonly virtualNetworkHealth?: AdminOverviewResourceHealth;
}

/** Admin overview resource object. */
export interface AdminOverview {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: AdminOverviewProperties;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Client API version, defaults to `2015-06-15`. */
  apiVersion?: string;
  /** Subscription id used by templated Azure resource paths. */
  subscriptionId?: string;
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

/** Parameters accepted by the `locations` and `operations` operations. */
export interface ListParams {
  /** Client API version overriding the client default. */
  apiVersion?: string;
  /** OData `$filter` expression. */
  filter?: string;
  /** OData `$top` value. */
  top?: string;
  /** OData `$skip` value. */
  skip?: string;
  /** OData `$orderBy` value. */
  orderBy?: string;
  /** OData `$inlineCount` value. */
  inlineCount?: string;
}

/** Parameters accepted by the location-scoped operations. */
export interface LocationParams extends ListParams {
  /** Location of the resource, e.g. `westus`. */
  location: string;
}

/** Parameters accepted by {@link OrchidClient.resourceProviderStateGet}. */
export interface ResourceProviderStateGetParams {
  /** Subscription id, overriding the client default. */
  subscriptionId?: string;
  /** Client API version overriding the client default. */
  apiVersion?: string;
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

const DEFAULT_BASE_URL = "https://adminmanagement.local.azurestack.external";
const DEFAULT_API_VERSION = "2015-06-15";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathSegment(value: string, name: string): string {
  if (value.length === 0 || /[/\\?#\r\n]/.test(value) || value === "." || value === "..") {
    throw new Error(`Invalid path parameter ${name}: ${value}`);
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

function odataQuery(params: ListParams): Record<string, QueryValue> {
  return {
    "$filter": params.filter,
    "$top": params.top,
    "$skip": params.skip,
    "$orderBy": params.orderBy,
    "$inlineCount": params.inlineCount,
  };
}

/**
 * Typed client for the Azure Stack Admin Network Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken, subscriptionId });
 * const locations = await client.onPremLocationsList();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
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

  /** `GET /providers/Microsoft.Network.Admin/locations` — supported locations. */
  async onPremLocationsList(params: ListParams = {}, options: RequestOptions = {}): Promise<LocationsList> {
    return this.request<LocationsList>(
      "GET",
      "/providers/Microsoft.Network.Admin/locations",
      { "api-version": params.apiVersion ?? this.apiVersion, ...odataQuery(params) },
      options
    );
  }

  /** `GET /providers/Microsoft.Network.Admin/locations/{location}/operationResults` — operation results for a location. */
  async locationsOperationResultsList(
    params: LocationParams,
    options: RequestOptions = {}
  ): Promise<OperationResultList> {
    const location = sanitizePathSegment(params.location, "location");
    return this.request<OperationResultList>(
      "GET",
      `/providers/Microsoft.Network.Admin/locations/${location}/operationResults`,
      { "api-version": params.apiVersion ?? this.apiVersion, ...odataQuery(params) },
      options
    );
  }

  /** `GET /providers/Microsoft.Network.Admin/locations/{location}/operations` — supported REST operations for a location. */
  async locationsOperationsList(params: LocationParams, options: RequestOptions = {}): Promise<OperationList> {
    const location = sanitizePathSegment(params.location, "location");
    return this.request<OperationList>(
      "GET",
      `/providers/Microsoft.Network.Admin/locations/${location}/operations`,
      { "api-version": params.apiVersion ?? this.apiVersion, ...odataQuery(params) },
      options
    );
  }

  /** `GET /providers/Microsoft.Network.Admin/operations` — supported REST operations. */
  async operationsList(params: ListParams = {}, options: RequestOptions = {}): Promise<OperationList> {
    return this.request<OperationList>(
      "GET",
      "/providers/Microsoft.Network.Admin/operations",
      { "api-version": params.apiVersion ?? this.apiVersion, ...odataQuery(params) },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network.Admin/adminOverview` — network resource provider overview. */
  async resourceProviderStateGet(
    params: ResourceProviderStateGetParams = {},
    options: RequestOptions = {}
  ): Promise<AdminOverview> {
    const subscriptionId = params.subscriptionId ?? this.subscriptionId;
    if (subscriptionId === undefined) {
      throw new Error("subscriptionId is required for resourceProviderStateGet");
    }
    const subscription = sanitizePathSegment(subscriptionId, "subscriptionId");
    return this.request<AdminOverview>(
      "GET",
      `/subscriptions/${subscription}/providers/Microsoft.Network.Admin/adminOverview`,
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
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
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
