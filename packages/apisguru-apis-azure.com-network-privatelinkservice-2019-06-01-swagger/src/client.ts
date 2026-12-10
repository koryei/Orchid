/**
 * Zero-dependency TypeScript SDK for the Azure Private Link Service management API
 * (`apisguru-apis-azure.com-network-privatelinkservice-2019-06-01-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/autoApprovedPrivateLinkServices",
    operationId: "PrivateLinkServices_ListAutoApprovedPrivateLinkServices",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/checkPrivateLinkServiceVisibility",
    operationId: "PrivateLinkServices_CheckPrivateLinkServiceVisibility",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/privateLinkServices",
    operationId: "PrivateLinkServices_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/locations/{location}/autoApprovedPrivateLinkServices",
    operationId: "PrivateLinkServices_ListAutoApprovedPrivateLinkServicesByResourceGroup",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/locations/{location}/checkPrivateLinkServiceVisibility",
    operationId: "PrivateLinkServices_CheckPrivateLinkServiceVisibilityByResourceGroup",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateLinkServices",
    operationId: "PrivateLinkServices_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateLinkServices/{serviceName}",
    operationId: "PrivateLinkServices_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateLinkServices/{serviceName}",
    operationId: "PrivateLinkServices_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateLinkServices/{serviceName}",
    operationId: "PrivateLinkServices_CreateOrUpdate",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateLinkServices/{serviceName}/privateEndpointConnections/{peConnectionName}",
    operationId: "PrivateLinkServices_DeletePrivateEndpointConnection",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateLinkServices/{serviceName}/privateEndpointConnections/{peConnectionName}",
    operationId: "PrivateLinkServices_UpdatePrivateEndpointConnection",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** The current provisioning state of a resource. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** IP address version of a private link service IP configuration. */
export type IpVersion = "IPv4" | "IPv6";

/** IP address allocation method of a private link service IP configuration. */
export type IpAllocationMethod = "Static" | "Dynamic";

/** Common Azure resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** A subnet in a virtual network. */
export interface Subnet extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: Record<string, unknown>;
}

/** Frontend IP configuration of a load balancer. */
export interface FrontendIpConfiguration extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: Record<string, unknown>;
  readonly type?: string;
  readonly zones?: readonly string[];
}

/** A network interface in a resource group. */
export interface NetworkInterface extends Resource {
  readonly etag?: string;
  readonly properties?: Record<string, unknown>;
}

/** A private IP address of a private link service IP configuration. */
export interface PrivateLinkServiceIpConfigurationProperties {
  readonly primary?: boolean;
  readonly privateIPAddress?: string;
  readonly privateIPAddressVersion?: IpVersion;
  readonly privateIPAllocationMethod?: IpAllocationMethod;
  readonly provisioningState?: ProvisioningState;
  readonly subnet?: Subnet;
}

/** The private link service IP configuration. */
export interface PrivateLinkServiceIpConfiguration extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: PrivateLinkServiceIpConfigurationProperties;
  readonly type?: string;
}

/** A collection of information about the state of a connection. */
export interface PrivateLinkServiceConnectionState {
  readonly actionsRequired?: string;
  readonly description?: string;
  readonly status?: string;
}

/** A private endpoint resource referenced by a connection. */
export interface PrivateEndpoint extends Resource {
  readonly etag?: string;
  readonly properties?: Record<string, unknown>;
}

/** Properties of a private endpoint connection. */
export interface PrivateEndpointConnectionProperties {
  readonly privateEndpoint?: PrivateEndpoint;
  readonly privateLinkServiceConnectionState?: PrivateLinkServiceConnectionState;
  readonly provisioningState?: ProvisioningState;
}

/** Private endpoint connection resource. */
export interface PrivateEndpointConnection extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: PrivateEndpointConnectionProperties;
  readonly type?: string;
}

/** The base resource set for visibility and auto-approval. */
export interface ResourceSet {
  readonly subscriptions?: readonly string[];
}

/** Properties of the private link service. */
export interface PrivateLinkServiceProperties {
  readonly alias?: string;
  readonly autoApproval?: ResourceSet;
  readonly fqdns?: readonly string[];
  readonly ipConfigurations?: readonly PrivateLinkServiceIpConfiguration[];
  readonly loadBalancerFrontendIpConfigurations?: readonly FrontendIpConfiguration[];
  readonly networkInterfaces?: readonly NetworkInterface[];
  readonly privateEndpointConnections?: readonly PrivateEndpointConnection[];
  readonly provisioningState?: ProvisioningState;
  readonly visibility?: ResourceSet;
}

/** Private link service resource. */
export interface PrivateLinkService extends Resource {
  readonly etag?: string;
  readonly properties?: PrivateLinkServiceProperties;
}

/** Response for the ListPrivateLinkService API service call. */
export interface PrivateLinkServiceListResult {
  readonly nextLink?: string;
  readonly value?: readonly PrivateLinkService[];
}

/** The information of an AutoApprovedPrivateLinkService. */
export interface AutoApprovedPrivateLinkService {
  readonly privateLinkService?: string;
}

/** An array of private link service ids that can be linked with auto approval. */
export interface AutoApprovedPrivateLinkServicesResult {
  readonly nextLink?: string;
  readonly value?: readonly AutoApprovedPrivateLinkService[];
}

/** Request body of the CheckPrivateLinkServiceVisibility API service call. */
export interface CheckPrivateLinkServiceVisibilityRequest {
  readonly privateLinkServiceAlias?: string;
}

/** Response for the CheckPrivateLinkServiceVisibility API service call. */
export interface PrivateLinkServiceVisibility {
  readonly visible?: boolean;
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

/** Parameters identifying one private link service. */
export interface ServiceParams {
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Parameters identifying one private endpoint connection of a private link service. */
export interface ConnectionParams extends ServiceParams {
  readonly peConnectionName: string;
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
const DEFAULT_API_VERSION = "2019-06-01";
const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network";
const RESOURCE_GROUP_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";
const SERVICES_PATH = `${RESOURCE_GROUP_PATH}/privateLinkServices`;
const SERVICE_PATH = `${SERVICES_PATH}/{serviceName}`;
const CONNECTION_PATH = `${SERVICE_PATH}/privateEndpointConnections/{peConnectionName}`;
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
 * Typed client for the Azure Private Link Service management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN, subscriptionId });
 * const services = await client.listByResourceGroup("myResourceGroup");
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

  constructor(options: ClientOptions & { subscriptionId?: string } = {}) {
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

  /** `GET .../locations/{location}/autoApprovedPrivateLinkServices` for the subscription. */
  async listAutoApprovedPrivateLinkServices(
    location: string,
    options: RequestOptions = {}
  ): Promise<AutoApprovedPrivateLinkServicesResult> {
    return this.request<AutoApprovedPrivateLinkServicesResult>(
      "GET",
      `${SUBSCRIPTION_PATH}/locations/{location}/autoApprovedPrivateLinkServices`,
      { location },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../locations/{location}/checkPrivateLinkServiceVisibility` for the subscription. */
  async checkPrivateLinkServiceVisibility(
    location: string,
    body: CheckPrivateLinkServiceVisibilityRequest,
    options: RequestOptions = {}
  ): Promise<PrivateLinkServiceVisibility> {
    return this.request<PrivateLinkServiceVisibility>(
      "POST",
      `${SUBSCRIPTION_PATH}/locations/{location}/checkPrivateLinkServiceVisibility`,
      { location },
      { "api-version": options.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/privateLinkServices`. */
  async listBySubscription(options: RequestOptions = {}): Promise<PrivateLinkServiceListResult> {
    return this.request<PrivateLinkServiceListResult>(
      "GET",
      `${SUBSCRIPTION_PATH}/privateLinkServices`,
      {},
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../locations/{location}/autoApprovedPrivateLinkServices`. */
  async listAutoApprovedPrivateLinkServicesByResourceGroup(
    resourceGroupName: string,
    location: string,
    options: RequestOptions = {}
  ): Promise<AutoApprovedPrivateLinkServicesResult> {
    return this.request<AutoApprovedPrivateLinkServicesResult>(
      "GET",
      `${RESOURCE_GROUP_PATH}/locations/{location}/autoApprovedPrivateLinkServices`,
      { resourceGroupName, location },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../resourceGroups/{resourceGroupName}/.../locations/{location}/checkPrivateLinkServiceVisibility`. */
  async checkPrivateLinkServiceVisibilityByResourceGroup(
    resourceGroupName: string,
    location: string,
    body: CheckPrivateLinkServiceVisibilityRequest,
    options: RequestOptions = {}
  ): Promise<PrivateLinkServiceVisibility> {
    return this.request<PrivateLinkServiceVisibility>(
      "POST",
      `${RESOURCE_GROUP_PATH}/locations/{location}/checkPrivateLinkServiceVisibility`,
      { resourceGroupName, location },
      { "api-version": options.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../privateLinkServices` — list services in a resource group. */
  async list(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<PrivateLinkServiceListResult> {
    return this.request<PrivateLinkServiceListResult>(
      "GET",
      SERVICES_PATH,
      { resourceGroupName },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../privateLinkServices/{serviceName}` — get one private link service. */
  async get(params: ServiceParams, expand?: string, options: RequestOptions = {}): Promise<PrivateLinkService> {
    return this.request<PrivateLinkService>(
      "GET",
      SERVICE_PATH,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion, $expand: expand },
      undefined,
      options
    );
  }

  /** `PUT .../privateLinkServices/{serviceName}` — create or update a private link service (long running). */
  async createOrUpdate(
    params: ServiceParams,
    body: PrivateLinkService,
    options: RequestOptions = {}
  ): Promise<PrivateLinkService> {
    return this.request<PrivateLinkService>(
      "PUT",
      SERVICE_PATH,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../privateLinkServices/{serviceName}` — delete a private link service (long running). */
  async remove(params: ServiceParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      SERVICE_PATH,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../privateEndpointConnections/{peConnectionName}` — approve or reject a connection. */
  async updatePrivateEndpointConnection(
    params: ConnectionParams,
    body: PrivateEndpointConnection,
    options: RequestOptions = {}
  ): Promise<PrivateEndpointConnection> {
    return this.request<PrivateEndpointConnection>(
      "PUT",
      CONNECTION_PATH,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../privateEndpointConnections/{peConnectionName}` — delete a connection (long running). */
  async deletePrivateEndpointConnection(params: ConnectionParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      CONNECTION_PATH,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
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
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, query);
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
export function createClient(options: ClientOptions & { subscriptionId?: string } = {}): OrchidClient {
  return new OrchidClient(options);
}
