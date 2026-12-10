/**
 * Zero-dependency TypeScript SDK for Azure Network Private Endpoints
 * (`apisguru-apis-azure.com-network-privateendpoint-2019-08-01-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/availablePrivateEndpointTypes",
    operationId: "AvailablePrivateEndpointTypes_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/privateEndpoints",
    operationId: "PrivateEndpoints_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/locations/{location}/availablePrivateEndpointTypes",
    operationId: "AvailablePrivateEndpointTypes_ListByResourceGroup",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateEndpoints",
    operationId: "PrivateEndpoints_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateEndpoints/{privateEndpointName}",
    operationId: "PrivateEndpoints_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateEndpoints/{privateEndpointName}",
    operationId: "PrivateEndpoints_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateEndpoints/{privateEndpointName}",
    operationId: "PrivateEndpoints_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Provisioning state of an Azure resource. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** A unique identifier of an Azure resource. */
export interface SubResource {
  readonly id?: string;
}

/** The information of an AvailablePrivateEndpointType. */
export interface AvailablePrivateEndpointType {
  readonly id?: string;
  readonly name?: string;
  readonly resourceName?: string;
  readonly type?: string;
}

/** An array of available PrivateEndpoint types. */
export interface AvailablePrivateEndpointTypesResult {
  readonly nextLink?: string;
  readonly value?: readonly AvailablePrivateEndpointType[];
}

/** A collection of information about the state of a connection. */
export interface PrivateLinkServiceConnectionState {
  readonly actionsRequired?: string;
  readonly description?: string;
  readonly status?: string;
}

/** Properties of the PrivateLinkServiceConnection. */
export interface PrivateLinkServiceConnectionProperties {
  readonly groupIds?: readonly string[];
  readonly privateLinkServiceConnectionState?: PrivateLinkServiceConnectionState;
  readonly privateLinkServiceId?: string;
  readonly provisioningState?: ProvisioningState;
  readonly requestMessage?: string;
}

/** PrivateLinkServiceConnection resource. */
export interface PrivateLinkServiceConnection extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: PrivateLinkServiceConnectionProperties;
  readonly type?: string;
}

/** Properties of the private endpoint. */
export interface PrivateEndpointProperties {
  readonly manualPrivateLinkServiceConnections?: readonly PrivateLinkServiceConnection[];
  readonly networkInterfaces?: readonly SubResource[];
  readonly privateLinkServiceConnections?: readonly PrivateLinkServiceConnection[];
  readonly provisioningState?: ProvisioningState;
  readonly subnet?: SubResource;
}

/** Private endpoint resource. */
export interface PrivateEndpoint {
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: PrivateEndpointProperties;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Response for the ListPrivateEndpoints API service call. */
export interface PrivateEndpointListResult {
  readonly nextLink?: string;
  readonly value?: readonly PrivateEndpoint[];
}

/** Common error details representation. */
export interface ErrorDetails {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Common error representation returned on the `default` response. */
export interface CloudError {
  readonly code?: string;
  readonly details?: readonly ErrorDetails[];
  readonly innerError?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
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

/** Options accepted by the subscription-wide available type listing. */
export interface AvailablePrivateEndpointTypesListParams {
  subscriptionId: string;
  location: string;
  apiVersion?: string;
}

/** Options accepted by the resource-group available type listing. */
export interface AvailablePrivateEndpointTypesListByResourceGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
  location: string;
  apiVersion?: string;
}

/** Options accepted by `PrivateEndpoints_ListBySubscription`. */
export interface PrivateEndpointsListBySubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by `PrivateEndpoints_List`. */
export interface PrivateEndpointsListParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Options accepted by `PrivateEndpoints_Get`. */
export interface PrivateEndpointsGetParams {
  subscriptionId: string;
  resourceGroupName: string;
  privateEndpointName: string;
  /** Expands referenced resources. */
  expand?: string;
  apiVersion?: string;
}

/** Options accepted by `PrivateEndpoints_CreateOrUpdate`. */
export interface PrivateEndpointsCreateOrUpdateParams {
  subscriptionId: string;
  resourceGroupName: string;
  privateEndpointName: string;
  /** Parameters supplied to the create or update private endpoint operation. */
  body: PrivateEndpoint;
  apiVersion?: string;
}

/** Options accepted by `PrivateEndpoints_Delete`. */
export interface PrivateEndpointsDeleteParams {
  subscriptionId: string;
  resourceGroupName: string;
  privateEndpointName: string;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-08-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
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
 * Typed client for Azure Network Private Endpoints.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const endpoints = await client.privateEndpointsList({ subscriptionId, resourceGroupName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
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

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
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
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/availablePrivateEndpointTypes`
   * — resource types that can be linked to a Private Endpoint in this subscription in this region.
   */
  async availablePrivateEndpointTypesList(
    params: AvailablePrivateEndpointTypesListParams,
    options: RequestOptions = {}
  ): Promise<AvailablePrivateEndpointTypesResult> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/providers/Microsoft.Network/locations/${encodeSegment(params.location, "location")}` +
      "/availablePrivateEndpointTypes";
    return this.request<AvailablePrivateEndpointTypesResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/privateEndpoints`
   * — all private endpoints in a subscription.
   */
  async privateEndpointsListBySubscription(
    params: PrivateEndpointsListBySubscriptionParams,
    options: RequestOptions = {}
  ): Promise<PrivateEndpointListResult> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      "/providers/Microsoft.Network/privateEndpoints";
    return this.request<PrivateEndpointListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/locations/{location}/availablePrivateEndpointTypes`
   * — resource types that can be linked to a Private Endpoint in this subscription in this region.
   */
  async availablePrivateEndpointTypesListByResourceGroup(
    params: AvailablePrivateEndpointTypesListByResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<AvailablePrivateEndpointTypesResult> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      `/providers/Microsoft.Network/locations/${encodeSegment(params.location, "location")}` +
      "/availablePrivateEndpointTypes";
    return this.request<AvailablePrivateEndpointTypesResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateEndpoints`
   * — all private endpoints in a resource group.
   */
  async privateEndpointsList(
    params: PrivateEndpointsListParams,
    options: RequestOptions = {}
  ): Promise<PrivateEndpointListResult> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Network/privateEndpoints";
    return this.request<PrivateEndpointListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET .../privateEndpoints/{privateEndpointName}` — the specified private
   * endpoint by resource group.
   */
  async privateEndpointsGet(
    params: PrivateEndpointsGetParams,
    options: RequestOptions = {}
  ): Promise<PrivateEndpoint> {
    return this.request<PrivateEndpoint>(
      "GET",
      this.endpointPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion, "$expand": params.expand },
      undefined,
      options
    );
  }

  /**
   * `PUT .../privateEndpoints/{privateEndpointName}` — creates or updates a
   * private endpoint in the specified resource group.
   */
  async privateEndpointsCreateOrUpdate(
    params: PrivateEndpointsCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<PrivateEndpoint> {
    return this.request<PrivateEndpoint>(
      "PUT",
      this.endpointPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /**
   * `DELETE .../privateEndpoints/{privateEndpointName}` — deletes the
   * specified private endpoint.
   */
  async privateEndpointsDelete(
    params: PrivateEndpointsDeleteParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.endpointPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private endpointPath(params: {
    subscriptionId: string;
    resourceGroupName: string;
    privateEndpointName: string;
  }): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      `/providers/Microsoft.Network/privateEndpoints/${encodeSegment(params.privateEndpointName, "privateEndpointName")}`
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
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
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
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
