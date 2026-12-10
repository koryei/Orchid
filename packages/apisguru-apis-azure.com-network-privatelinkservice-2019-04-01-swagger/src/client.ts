/**
 * Zero-dependency TypeScript SDK for the Azure Private Link Service API
 * (`apisguru-apis-azure.com-network-privatelinkservice-2019-04-01-swagger`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUP = `${SUBSCRIPTION}/resourceGroups/{resourceGroupName}`;
const NETWORK = "/providers/Microsoft.Network";
const LOCATION = `${NETWORK}/locations/{location}`;
const PRIVATE_LINK_SERVICES = `${NETWORK}/privateLinkServices`;

const AUTO_APPROVED_PATH = `${LOCATION}/autoApprovedPrivateLinkServices`;
const VISIBILITY_PATH = `${LOCATION}/checkPrivateLinkServiceVisibility`;
const SERVICE_PATH = `${PRIVATE_LINK_SERVICES}/{serviceName}`;
const CONNECTION_PATH = `${SERVICE_PATH}/privateEndpointConnections/{peConnectionName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: `${SUBSCRIPTION}${AUTO_APPROVED_PATH}`,
    operationId: "PrivateLinkServices_ListAutoApprovedPrivateLinkServices",
  },
  {
    method: "POST",
    path: `${SUBSCRIPTION}${VISIBILITY_PATH}`,
    operationId: "PrivateLinkServices_CheckPrivateLinkServiceVisibility",
  },
  {
    method: "GET",
    path: `${SUBSCRIPTION}${PRIVATE_LINK_SERVICES}`,
    operationId: "PrivateLinkServices_ListBySubscription",
  },
  {
    method: "GET",
    path: `${RESOURCE_GROUP}${AUTO_APPROVED_PATH}`,
    operationId: "PrivateLinkServices_ListAutoApprovedPrivateLinkServicesByResourceGroup",
  },
  {
    method: "POST",
    path: `${RESOURCE_GROUP}${VISIBILITY_PATH}`,
    operationId: "PrivateLinkServices_CheckPrivateLinkServiceVisibilityByResourceGroup",
  },
  { method: "GET", path: `${RESOURCE_GROUP}${PRIVATE_LINK_SERVICES}`, operationId: "PrivateLinkServices_List" },
  { method: "DELETE", path: `${RESOURCE_GROUP}${SERVICE_PATH}`, operationId: "PrivateLinkServices_Delete" },
  { method: "GET", path: `${RESOURCE_GROUP}${SERVICE_PATH}`, operationId: "PrivateLinkServices_Get" },
  { method: "PUT", path: `${RESOURCE_GROUP}${SERVICE_PATH}`, operationId: "PrivateLinkServices_CreateOrUpdate" },
  {
    method: "DELETE",
    path: `${RESOURCE_GROUP}${CONNECTION_PATH}`,
    operationId: "PrivateLinkServices_DeletePrivateEndpointConnection",
  },
  {
    method: "PUT",
    path: `${RESOURCE_GROUP}${CONNECTION_PATH}`,
    operationId: "PrivateLinkServices_UpdatePrivateEndpointConnection",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The current provisioning state of an Azure Network resource. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** IP address version of a private link service IP configuration. */
export type IpVersion = "IPv4" | "IPv6";

/** IP allocation method of a private link service IP configuration. */
export type IpAllocationMethod = "Static" | "Dynamic";

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** The base resource set used for visibility and auto-approval. */
export interface ResourceSet {
  readonly subscriptions?: readonly string[];
}

/** A collection of information about a connection between consumer and provider. */
export interface PrivateLinkServiceConnectionState {
  readonly actionsRequired?: string;
  readonly description?: string;
  readonly status?: string;
}

/** Properties of a subnet. */
export interface SubnetPropertiesFormat {
  readonly addressPrefix?: string;
  readonly provisioningState?: ProvisioningState;
}

/** Subnet in a virtual network resource. */
export interface Subnet extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: SubnetPropertiesFormat;
}

/** Properties of a private link service IP configuration. */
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

/** Properties of a load balancer frontend IP configuration. */
export interface FrontendIPConfigurationPropertiesFormat {
  readonly privateIPAddress?: string;
  readonly privateIPAllocationMethod?: IpAllocationMethod;
  readonly provisioningState?: ProvisioningState;
  readonly subnet?: Subnet;
}

/** Frontend IP address of the load balancer. */
export interface FrontendIPConfiguration extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: FrontendIPConfigurationPropertiesFormat;
  readonly zones?: readonly string[];
}

/** Properties of a network interface. */
export interface NetworkInterfacePropertiesFormat {
  readonly etag?: string;
  readonly macAddress?: string;
  readonly primary?: boolean;
  readonly provisioningState?: ProvisioningState;
  readonly virtualMachine?: SubResource;
}

/** A network interface in a resource group. */
export interface NetworkInterface extends SubResource {
  readonly etag?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: NetworkInterfacePropertiesFormat;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Properties of a private endpoint. */
export interface PrivateEndpointProperties {
  readonly networkInterfaces?: readonly NetworkInterface[];
  readonly privateLinkServiceConnections?: readonly PrivateLinkServiceConnectionState[];
  readonly provisioningState?: ProvisioningState;
  readonly subnet?: Subnet;
}

/** Private endpoint resource. */
export interface PrivateEndpoint extends SubResource {
  readonly etag?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: PrivateEndpointProperties;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Properties of the private endpoint connection. */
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

/** Properties of the private link service. */
export interface PrivateLinkServiceProperties {
  readonly alias?: string;
  readonly autoApproval?: ResourceSet;
  readonly fqdns?: readonly string[];
  readonly ipConfigurations?: readonly PrivateLinkServiceIpConfiguration[];
  readonly loadBalancerFrontendIpConfigurations?: readonly FrontendIPConfiguration[];
  readonly networkInterfaces?: readonly NetworkInterface[];
  readonly privateEndpointConnections?: readonly PrivateEndpointConnection[];
  readonly provisioningState?: ProvisioningState;
  readonly visibility?: ResourceSet;
}

/** Private link service resource. */
export interface PrivateLinkService extends SubResource {
  readonly etag?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: PrivateLinkServiceProperties;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Response for the ListPrivateLinkService API service call. */
export interface PrivateLinkServiceListResult {
  readonly nextLink?: string;
  readonly value?: readonly PrivateLinkService[];
}

/** The information of an auto-approved private link service. */
export interface AutoApprovedPrivateLinkService {
  readonly privateLinkService?: string;
}

/** An array of private link service ids that can be linked with auto approval. */
export interface AutoApprovedPrivateLinkServicesResult {
  readonly nextLink?: string;
  readonly value?: readonly AutoApprovedPrivateLinkService[];
}

/** Response for the CheckPrivateLinkServiceVisibility API service call. */
export interface PrivateLinkServiceVisibility {
  readonly visible?: boolean;
}

/** Request body of the CheckPrivateLinkServiceVisibility API service call. */
export interface CheckPrivateLinkServiceVisibilityRequest {
  readonly privateLinkServiceAlias?: string;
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
  readonly signal?: AbortSignal;
}

/** Parameters shared by every operation of this API. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Parameters for the subscription-wide, location-scoped operations. */
export interface LocationParams extends SubscriptionParams {
  location: string;
}

/** Parameters for the resource-group, location-scoped operations. */
export interface ResourceGroupLocationParams extends LocationParams {
  resourceGroupName: string;
}

/** Parameters for the resource-group scoped collection operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Parameters for operations on one private link service. */
export interface PrivateLinkServiceParams extends ResourceGroupParams {
  serviceName: string;
  apiVersion?: string;
}

/** Parameters for operations on one private endpoint connection. */
export interface PrivateEndpointConnectionParams extends PrivateLinkServiceParams {
  peConnectionName: string;
}

/** Parameters for `PrivateLinkServices_Get`. */
export interface PrivateLinkServiceGetParams extends PrivateLinkServiceParams {
  $expand?: string;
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
const DEFAULT_API_VERSION = "2019-04-01";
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
  if (value === "." || value === ".." || value.includes("/") || value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${label}`);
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
 * Typed client for the Azure Private Link Service API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const services = await client.list({ subscriptionId: "sub", resourceGroupName: "rg1" });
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

  /** Build a same-origin URL for an endpoint path. */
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

  /** `GET .../subscriptions/{subscriptionId}/providers/.../autoApprovedPrivateLinkServices`. */
  async listAutoApprovedPrivateLinkServices(
    params: LocationParams,
    options: RequestOptions = {}
  ): Promise<AutoApprovedPrivateLinkServicesResult> {
    return this.request<AutoApprovedPrivateLinkServicesResult>(
      "GET",
      `${this.subscriptionPath(params.subscriptionId)}${NETWORK}/locations/${encodeSegment(params.location, "location")}/autoApprovedPrivateLinkServices`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../subscriptions/{subscriptionId}/providers/.../checkPrivateLinkServiceVisibility`. */
  async checkPrivateLinkServiceVisibility(
    params: LocationParams,
    body: CheckPrivateLinkServiceVisibilityRequest,
    options: RequestOptions = {}
  ): Promise<PrivateLinkServiceVisibility> {
    return this.request<PrivateLinkServiceVisibility>(
      "POST",
      `${this.subscriptionPath(params.subscriptionId)}${NETWORK}/locations/${encodeSegment(params.location, "location")}/checkPrivateLinkServiceVisibility`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `GET .../subscriptions/{subscriptionId}/providers/Microsoft.Network/privateLinkServices`. */
  async listBySubscription(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<PrivateLinkServiceListResult> {
    return this.request<PrivateLinkServiceListResult>(
      "GET",
      `${this.subscriptionPath(params.subscriptionId)}${PRIVATE_LINK_SERVICES}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/.../autoApprovedPrivateLinkServices`. */
  async listAutoApprovedPrivateLinkServicesByResourceGroup(
    params: ResourceGroupLocationParams,
    options: RequestOptions = {}
  ): Promise<AutoApprovedPrivateLinkServicesResult> {
    return this.request<AutoApprovedPrivateLinkServicesResult>(
      "GET",
      `${this.groupPath(params.subscriptionId, params.resourceGroupName)}${NETWORK}/locations/${encodeSegment(params.location, "location")}/autoApprovedPrivateLinkServices`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../resourceGroups/{resourceGroupName}/providers/.../checkPrivateLinkServiceVisibility`. */
  async checkPrivateLinkServiceVisibilityByResourceGroup(
    params: ResourceGroupLocationParams,
    body: CheckPrivateLinkServiceVisibilityRequest,
    options: RequestOptions = {}
  ): Promise<PrivateLinkServiceVisibility> {
    return this.request<PrivateLinkServiceVisibility>(
      "POST",
      `${this.groupPath(params.subscriptionId, params.resourceGroupName)}${NETWORK}/locations/${encodeSegment(params.location, "location")}/checkPrivateLinkServiceVisibility`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateLinkServices`. */
  async list(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<PrivateLinkServiceListResult> {
    return this.request<PrivateLinkServiceListResult>(
      "GET",
      `${this.groupPath(params.subscriptionId, params.resourceGroupName)}${PRIVATE_LINK_SERVICES}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../privateLinkServices/{serviceName}`. */
  async get(
    params: PrivateLinkServiceGetParams,
    options: RequestOptions = {}
  ): Promise<PrivateLinkService> {
    return this.request<PrivateLinkService>(
      "GET",
      this.servicePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion, $expand: params.$expand },
      undefined,
      options
    );
  }

  /** `PUT .../privateLinkServices/{serviceName}`. */
  async createOrUpdate(
    params: PrivateLinkServiceParams,
    body: PrivateLinkService,
    options: RequestOptions = {}
  ): Promise<PrivateLinkService> {
    return this.request<PrivateLinkService>(
      "PUT",
      this.servicePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../privateLinkServices/{serviceName}`. */
  async delete(
    params: PrivateLinkServiceParams,
    options: RequestOptions = {}
  ): Promise<PrivateLinkService | undefined> {
    return this.request<PrivateLinkService | undefined>(
      "DELETE",
      this.servicePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../privateLinkServices/{serviceName}/privateEndpointConnections/{peConnectionName}`. */
  async updatePrivateEndpointConnection(
    params: PrivateEndpointConnectionParams,
    body: PrivateEndpointConnection,
    options: RequestOptions = {}
  ): Promise<PrivateEndpointConnection> {
    return this.request<PrivateEndpointConnection>(
      "PUT",
      this.connectionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../privateLinkServices/{serviceName}/privateEndpointConnections/{peConnectionName}`. */
  async deletePrivateEndpointConnection(
    params: PrivateEndpointConnectionParams,
    options: RequestOptions = {}
  ): Promise<PrivateEndpointConnection | undefined> {
    return this.request<PrivateEndpointConnection | undefined>(
      "DELETE",
      this.connectionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private subscriptionPath(subscriptionId: string): string {
    return `/subscriptions/${encodeSegment(subscriptionId, "subscriptionId")}`;
  }

  private groupPath(subscriptionId: string, resourceGroupName: string): string {
    return `${this.subscriptionPath(subscriptionId)}/resourceGroups/${encodeSegment(
      resourceGroupName,
      "resourceGroupName"
    )}`;
  }

  private servicePath(params: PrivateLinkServiceParams): string {
    return `${this.groupPath(params.subscriptionId, params.resourceGroupName)}${PRIVATE_LINK_SERVICES}/${encodeSegment(
      params.serviceName,
      "serviceName"
    )}`;
  }

  private connectionPath(params: PrivateEndpointConnectionParams): string {
    return `${this.servicePath(params)}/privateEndpointConnections/${encodeSegment(
      params.peConnectionName,
      "peConnectionName"
    )}`;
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
