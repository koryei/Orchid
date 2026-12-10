/**
 * Zero-dependency TypeScript SDK for the Azure Network Private Link Service API
 * (`apisguru-apis-azure.com-network-privatelinkservice-2019-07-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Endpoint paths exactly as declared in the OpenAPI document. */
export const API_PATHS = {
  autoApprovedPrivateLinkServices:
    "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/autoApprovedPrivateLinkServices",
  checkPrivateLinkServiceVisibility:
    "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/checkPrivateLinkServiceVisibility",
  privateLinkServicesBySubscription:
    "/subscriptions/{subscriptionId}/providers/Microsoft.Network/privateLinkServices",
  autoApprovedPrivateLinkServicesByResourceGroup:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/locations/{location}/autoApprovedPrivateLinkServices",
  checkPrivateLinkServiceVisibilityByResourceGroup:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/locations/{location}/checkPrivateLinkServiceVisibility",
  privateLinkServicesByResourceGroup:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateLinkServices",
  privateLinkService:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateLinkServices/{serviceName}",
  privateEndpointConnection:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateLinkServices/{serviceName}/privateEndpointConnections/{peConnectionName}",
} as const;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: API_PATHS.autoApprovedPrivateLinkServices,
    operationId: "PrivateLinkServices_ListAutoApprovedPrivateLinkServices",
  },
  {
    method: "POST",
    path: API_PATHS.checkPrivateLinkServiceVisibility,
    operationId: "PrivateLinkServices_CheckPrivateLinkServiceVisibility",
  },
  {
    method: "GET",
    path: API_PATHS.privateLinkServicesBySubscription,
    operationId: "PrivateLinkServices_ListBySubscription",
  },
  {
    method: "GET",
    path: API_PATHS.autoApprovedPrivateLinkServicesByResourceGroup,
    operationId: "PrivateLinkServices_ListAutoApprovedPrivateLinkServicesByResourceGroup",
  },
  {
    method: "POST",
    path: API_PATHS.checkPrivateLinkServiceVisibilityByResourceGroup,
    operationId: "PrivateLinkServices_CheckPrivateLinkServiceVisibilityByResourceGroup",
  },
  {
    method: "GET",
    path: API_PATHS.privateLinkServicesByResourceGroup,
    operationId: "PrivateLinkServices_List",
  },
  {
    method: "DELETE",
    path: API_PATHS.privateLinkService,
    operationId: "PrivateLinkServices_Delete",
  },
  {
    method: "GET",
    path: API_PATHS.privateLinkService,
    operationId: "PrivateLinkServices_Get",
  },
  {
    method: "PUT",
    path: API_PATHS.privateLinkService,
    operationId: "PrivateLinkServices_CreateOrUpdate",
  },
  {
    method: "DELETE",
    path: API_PATHS.privateEndpointConnection,
    operationId: "PrivateLinkServices_DeletePrivateEndpointConnection",
  },
  {
    method: "PUT",
    path: API_PATHS.privateEndpointConnection,
    operationId: "PrivateLinkServices_UpdatePrivateEndpointConnection",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters shared by every operation. */
export interface SubscriptionParams {
  subscriptionId: string;
}

/** Path parameters for region-scoped operations. */
export interface LocationParams extends SubscriptionParams {
  location: string;
}

/** Path parameters for region-scoped operations inside a resource group. */
export interface ResourceGroupLocationParams extends LocationParams {
  resourceGroupName: string;
}

/** Path parameters for resource-group-scoped operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Path parameters identifying a single private link service. */
export interface ServiceParams extends ResourceGroupParams {
  serviceName: string;
}

/** Path parameters identifying a private endpoint connection. */
export interface ConnectionParams extends ServiceParams {
  peConnectionName: string;
}

/** Sub-resource reference with an Azure resource id. */
export interface SubResource {
  id?: string;
}

/** Common Azure resource envelope. */
export interface Resource extends SubResource {
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
  etag?: string;
}

/** The base resource set for visibility and auto-approval. */
export interface ResourceSet {
  subscriptions?: string[];
}

/** Properties of a private link service. */
export interface PrivateLinkServiceProperties {
  alias?: string;
  autoApproval?: ResourceSet;
  fqdns?: string[];
  ipConfigurations?: PrivateLinkServiceIpConfiguration[];
  loadBalancerFrontendIpConfigurations?: SubResource[];
  networkInterfaces?: Resource[];
  privateEndpointConnections?: PrivateEndpointConnection[];
  visibility?: ResourceSet;
  provisioningState?: "Succeeded" | "Updating" | "Deleting" | "Failed";
}

/** The private link service ip configuration. */
export interface PrivateLinkServiceIpConfiguration extends SubResource {
  name?: string;
  etag?: string;
  type?: string;
  properties?: {
    privateIPAddress?: string;
    privateIPAddressVersion?: "IPv4" | "IPv6";
    privateIPAllocationMethod?: "Static" | "Dynamic";
    primary?: boolean;
    provisioningState?: "Succeeded" | "Updating" | "Deleting" | "Failed";
    subnet?: SubResource;
  };
}

/** A collection of information about a connection's state. */
export interface PrivateLinkServiceConnectionState {
  actionsRequired?: string;
  description?: string;
  status?: string;
}

/** Private endpoint connection properties. */
export interface PrivateEndpointConnectionProperties {
  privateEndpoint?: SubResource;
  privateLinkServiceConnectionState?: PrivateLinkServiceConnectionState;
  provisioningState?: "Succeeded" | "Updating" | "Deleting" | "Failed";
}

/** PrivateEndpointConnection resource. */
export interface PrivateEndpointConnection extends Resource {
  properties?: PrivateEndpointConnectionProperties;
}

/** Private link service resource. */
export interface PrivateLinkService extends Resource {
  properties?: PrivateLinkServiceProperties;
}

/** Response for the ListPrivateLinkService API service call. */
export interface PrivateLinkServiceListResult {
  value?: PrivateLinkService[];
  nextLink?: string;
}

/** The information of an AutoApprovedPrivateLinkService. */
export interface AutoApprovedPrivateLinkService {
  privateLinkService?: string;
}

/** An array of private link service ids that can be auto approved. */
export interface AutoApprovedPrivateLinkServicesResult {
  value?: AutoApprovedPrivateLinkService[];
  nextLink?: string;
}

/** Request body of the CheckPrivateLinkServiceVisibility API call. */
export interface CheckPrivateLinkServiceVisibilityRequest {
  privateLinkServiceAlias?: string;
}

/** Response for the CheckPrivateLinkServiceVisibility API call. */
export interface PrivateLinkServiceVisibility {
  visible?: boolean;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value (default `2019-07-01`). */
  apiVersion?: string;
  /** Default subscription id used when a call omits it. */
  subscriptionId?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Bearer token (OAuth2 user impersonation) added as `Authorization`. */
  accessToken?: string;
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
const DEFAULT_API_VERSION = "2019-07-01";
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
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function fillPath(template: string, params: Record<string, QueryValue>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

/**
 * Typed client for the Azure Network Private Link Service API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const services = await client.list({ subscriptionId, resourceGroupName: "rg1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly accessToken: string | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.headers = options.headers ?? {};
    this.accessToken = options.accessToken;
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

  /** Resolve the subscription id from the call parameters or client defaults. */
  private subscriptionOf(params: SubscriptionParams | undefined): string {
    const id = params?.subscriptionId ?? this.subscriptionId;
    if (!id) {
      throw new Error("Missing required path parameter: subscriptionId");
    }
    return id;
  }

  /** `GET` auto-approved private link services in a subscription region. */
  async listAutoApprovedPrivateLinkServices(
    params: LocationParams,
    options: RequestOptions = {}
  ): Promise<AutoApprovedPrivateLinkServicesResult> {
    return this.request<AutoApprovedPrivateLinkServicesResult>(
      "GET",
      API_PATHS.autoApprovedPrivateLinkServices,
      { subscriptionId: this.subscriptionOf(params), location: params.location },
      {},
      undefined,
      options
    );
  }

  /** `POST` whether the subscription is visible to private link service. */
  async checkPrivateLinkServiceVisibility(
    params: LocationParams & { body: CheckPrivateLinkServiceVisibilityRequest },
    options: RequestOptions = {}
  ): Promise<PrivateLinkServiceVisibility> {
    return this.request<PrivateLinkServiceVisibility>(
      "POST",
      API_PATHS.checkPrivateLinkServiceVisibility,
      { subscriptionId: this.subscriptionOf(params), location: params.location },
      {},
      params.body,
      options
    );
  }

  /** `GET` all private link services in a subscription. */
  async listBySubscription(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<PrivateLinkServiceListResult> {
    return this.request<PrivateLinkServiceListResult>(
      "GET",
      API_PATHS.privateLinkServicesBySubscription,
      { subscriptionId: this.subscriptionOf(params) },
      {},
      undefined,
      options
    );
  }

  /** `GET` auto-approved private link services in a resource group region. */
  async listAutoApprovedPrivateLinkServicesByResourceGroup(
    params: ResourceGroupLocationParams,
    options: RequestOptions = {}
  ): Promise<AutoApprovedPrivateLinkServicesResult> {
    return this.request<AutoApprovedPrivateLinkServicesResult>(
      "GET",
      API_PATHS.autoApprovedPrivateLinkServicesByResourceGroup,
      {
        subscriptionId: this.subscriptionOf(params),
        resourceGroupName: params.resourceGroupName,
        location: params.location,
      },
      {},
      undefined,
      options
    );
  }

  /** `POST` whether the subscription is visible in a resource group region. */
  async checkPrivateLinkServiceVisibilityByResourceGroup(
    params: ResourceGroupLocationParams & { body: CheckPrivateLinkServiceVisibilityRequest },
    options: RequestOptions = {}
  ): Promise<PrivateLinkServiceVisibility> {
    return this.request<PrivateLinkServiceVisibility>(
      "POST",
      API_PATHS.checkPrivateLinkServiceVisibilityByResourceGroup,
      {
        subscriptionId: this.subscriptionOf(params),
        resourceGroupName: params.resourceGroupName,
        location: params.location,
      },
      {},
      params.body,
      options
    );
  }

  /** `GET` all private link services in a resource group. */
  async list(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<PrivateLinkServiceListResult> {
    return this.request<PrivateLinkServiceListResult>(
      "GET",
      API_PATHS.privateLinkServicesByResourceGroup,
      { subscriptionId: this.subscriptionOf(params), resourceGroupName: params.resourceGroupName },
      {},
      undefined,
      options
    );
  }

  /** `DELETE` the specified private link service. */
  async delete(params: ServiceParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      API_PATHS.privateLinkService,
      this.servicePath(params),
      {},
      undefined,
      options
    );
  }

  /** `GET` the specified private link service by resource group. */
  async get(
    params: ServiceParams & { expand?: string },
    options: RequestOptions = {}
  ): Promise<PrivateLinkService> {
    return this.request<PrivateLinkService>(
      "GET",
      API_PATHS.privateLinkService,
      this.servicePath(params),
      { "$expand": params.expand },
      undefined,
      options
    );
  }

  /** `PUT` create or update a private link service in a resource group. */
  async createOrUpdate(
    params: ServiceParams & { body: PrivateLinkService },
    options: RequestOptions = {}
  ): Promise<PrivateLinkService> {
    return this.request<PrivateLinkService>(
      "PUT",
      API_PATHS.privateLinkService,
      this.servicePath(params),
      {},
      params.body,
      options
    );
  }

  /** `DELETE` a private endpoint connection of a private link service. */
  async deletePrivateEndpointConnection(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      API_PATHS.privateEndpointConnection,
      this.connectionPath(params),
      {},
      undefined,
      options
    );
  }

  /** `PUT` approve or reject a private endpoint connection. */
  async updatePrivateEndpointConnection(
    params: ConnectionParams & { body: PrivateEndpointConnection },
    options: RequestOptions = {}
  ): Promise<PrivateEndpointConnection> {
    return this.request<PrivateEndpointConnection>(
      "PUT",
      API_PATHS.privateEndpointConnection,
      this.connectionPath(params),
      {},
      params.body,
      options
    );
  }

  private servicePath(params: ServiceParams): Record<string, QueryValue> {
    return {
      subscriptionId: this.subscriptionOf(params),
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    };
  }

  private connectionPath(params: ConnectionParams): Record<string, QueryValue> {
    return {
      ...this.servicePath(params),
      peConnectionName: params.peConnectionName,
    };
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, QueryValue>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(pathTemplate, pathParams);
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...query });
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
        if (this.accessToken) {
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
