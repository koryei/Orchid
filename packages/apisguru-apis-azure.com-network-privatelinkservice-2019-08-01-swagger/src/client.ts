/**
 * Zero-dependency TypeScript SDK for the Azure Network Private Link Service API
 * (`apisguru-apis-azure.com-network-privatelinkservice-2019-08-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUB = "/subscriptions/{subscriptionId}";
const RG = "/resourceGroups/{resourceGroupName}";
const NET_LOC = "{base}/providers/Microsoft.Network/locations/{location}";
const NET_PLS = "{base}/providers/Microsoft.Network/privateLinkServices";

const PATHS = {
  autoApprovedSub: NET_LOC.replace("{base}", SUB) + "/autoApprovedPrivateLinkServices",
  checkVisibilitySub: NET_LOC.replace("{base}", SUB) + "/checkPrivateLinkServiceVisibility",
  listBySubscription: NET_PLS.replace("{base}", SUB),
  autoApprovedRg: NET_LOC.replace("{base}", SUB + RG) + "/autoApprovedPrivateLinkServices",
  checkVisibilityRg: NET_LOC.replace("{base}", SUB + RG) + "/checkPrivateLinkServiceVisibility",
  list: NET_PLS.replace("{base}", SUB + RG),
  service: NET_PLS.replace("{base}", SUB + RG) + "/{serviceName}",
  peConnection: NET_PLS.replace("{base}", SUB + RG) + "/{serviceName}/privateEndpointConnections/{peConnectionName}",
} as const;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: PATHS.autoApprovedSub, operationId: "PrivateLinkServices_ListAutoApprovedPrivateLinkServices" },
  {
    method: "POST",
    path: PATHS.checkVisibilitySub,
    operationId: "PrivateLinkServices_CheckPrivateLinkServiceVisibility",
  },
  { method: "GET", path: PATHS.listBySubscription, operationId: "PrivateLinkServices_ListBySubscription" },
  {
    method: "GET",
    path: PATHS.autoApprovedRg,
    operationId: "PrivateLinkServices_ListAutoApprovedPrivateLinkServicesByResourceGroup",
  },
  {
    method: "POST",
    path: PATHS.checkVisibilityRg,
    operationId: "PrivateLinkServices_CheckPrivateLinkServiceVisibilityByResourceGroup",
  },
  { method: "GET", path: PATHS.list, operationId: "PrivateLinkServices_List" },
  { method: "DELETE", path: PATHS.service, operationId: "PrivateLinkServices_Delete" },
  { method: "GET", path: PATHS.service, operationId: "PrivateLinkServices_Get" },
  { method: "PUT", path: PATHS.service, operationId: "PrivateLinkServices_CreateOrUpdate" },
  {
    method: "DELETE",
    path: PATHS.peConnection,
    operationId: "PrivateLinkServices_DeletePrivateEndpointConnection",
  },
  {
    method: "PUT",
    path: PATHS.peConnection,
    operationId: "PrivateLinkServices_UpdatePrivateEndpointConnection",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** The base resource set used for visibility and auto-approval. */
export interface ResourceSet {
  readonly subscriptions?: readonly string[];
}

/** A collection of information about a consumer/provider connection state. */
export interface PrivateLinkServiceConnectionState {
  readonly actionsRequired?: string;
  readonly description?: string;
  readonly status?: string;
}

/** Properties of a private endpoint connection. */
export interface PrivateEndpointConnectionProperties {
  readonly privateEndpoint?: { readonly id?: string } | null;
  readonly privateLinkServiceConnectionState?: PrivateLinkServiceConnectionState;
  readonly provisioningState?: string;
}

/** Private endpoint connection resource. */
export interface PrivateEndpointConnection {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly etag?: string;
  readonly properties?: PrivateEndpointConnectionProperties;
}

/** Properties of a private link service IP configuration. */
export interface PrivateLinkServiceIpConfigurationProperties {
  readonly primary?: boolean;
  readonly privateIPAddress?: string;
  readonly privateIPAddressVersion?: string;
  readonly privateIPAllocationMethod?: string;
  readonly provisioningState?: string;
  readonly subnet?: { readonly id?: string; readonly name?: string } | null;
}

/** The private link service IP configuration. */
export interface PrivateLinkServiceIpConfiguration {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly etag?: string;
  readonly properties?: PrivateLinkServiceIpConfigurationProperties;
}

/** Properties of the private link service. */
export interface PrivateLinkServiceProperties {
  readonly alias?: string;
  readonly autoApproval?: ResourceSet;
  readonly fqdns?: readonly string[];
  readonly ipConfigurations?: readonly PrivateLinkServiceIpConfiguration[];
  readonly loadBalancerFrontendIpConfigurations?: readonly { readonly id?: string }[];
  readonly networkInterfaces?: readonly { readonly id?: string }[];
  readonly privateEndpointConnections?: readonly PrivateEndpointConnection[];
  readonly provisioningState?: string;
  readonly visibility?: ResourceSet;
}

/** Private link service resource. */
export interface PrivateLinkService {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly type?: string;
  readonly tags?: Record<string, string>;
  readonly etag?: string;
  readonly properties?: PrivateLinkServiceProperties;
}

/** Response for the ListPrivateLinkService API service call. */
export interface PrivateLinkServiceListResult {
  readonly value?: readonly PrivateLinkService[];
  readonly nextLink?: string;
}

/** The information of an auto-approved private link service. */
export interface AutoApprovedPrivateLinkService {
  readonly privateLinkService?: string;
}

/** An array of private link service ids that can be auto-approved. */
export interface AutoApprovedPrivateLinkServicesResult {
  readonly value?: readonly AutoApprovedPrivateLinkService[];
  readonly nextLink?: string;
}

/** Response for the CheckPrivateLinkServiceVisibility API service call. */
export interface PrivateLinkServiceVisibility {
  readonly visible?: boolean;
}

/** Request body of the CheckPrivateLinkServiceVisibility API service call. */
export interface CheckPrivateLinkServiceVisibilityRequest {
  readonly privateLinkServiceAlias?: string;
}

/** Parameters shared by every operation (subscription plus API version). */
export interface BaseParams {
  readonly subscriptionId: string;
  readonly apiVersion?: string;
}

/** Parameters accepted by {@link OrchidClient.get}. */
export interface GetParams extends BaseParams {
  readonly resourceGroupName: string;
  readonly serviceName: string;
  readonly expand?: string;
}

/** Parameters accepted by {@link OrchidClient.createOrUpdate}. */
export interface CreateOrUpdateParams extends GetParams {
  readonly body: PrivateLinkService;
}

/** Parameters accepted by {@link OrchidClient.updatePrivateEndpointConnection}. */
export interface UpdatePrivateEndpointConnectionParams extends BaseParams {
  readonly resourceGroupName: string;
  readonly serviceName: string;
  readonly peConnectionName: string;
  readonly body: PrivateEndpointConnection;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value (default `2019-08-01`). */
  apiVersion?: string;
  /** Bearer token (or full Authorization value) sent with every request. */
  token?: string;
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

function encodePathValue(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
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
 * Typed client for the Azure Network Private Link Service API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const services = await client.list({ subscriptionId: "sub", resourceGroupName: "rg1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query?: Record<string, QueryValue>
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathValue(value);
    });
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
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

  /** GET auto-approved private link services for a subscription and location. */
  async listAutoApprovedPrivateLinkServices(
    params: BaseParams & { readonly location: string },
    options: RequestOptions = {}
  ): Promise<AutoApprovedPrivateLinkServicesResult> {
    return this.request<AutoApprovedPrivateLinkServicesResult>(
      "GET",
      PATHS.autoApprovedSub,
      { subscriptionId: params.subscriptionId, location: params.location },
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** POST a visibility check for a subscription and location. */
  async checkPrivateLinkServiceVisibility(
    params: BaseParams & {
      readonly location: string;
      readonly body: CheckPrivateLinkServiceVisibilityRequest;
    },
    options: RequestOptions = {}
  ): Promise<PrivateLinkServiceVisibility> {
    return this.request<PrivateLinkServiceVisibility>(
      "POST",
      PATHS.checkVisibilitySub,
      { subscriptionId: params.subscriptionId, location: params.location },
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** GET every private link service in a subscription. */
  async listBySubscription(
    params: BaseParams,
    options: RequestOptions = {}
  ): Promise<PrivateLinkServiceListResult> {
    return this.request<PrivateLinkServiceListResult>(
      "GET",
      PATHS.listBySubscription,
      { subscriptionId: params.subscriptionId },
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** GET auto-approved private link services for a resource group and location. */
  async listAutoApprovedPrivateLinkServicesByResourceGroup(
    params: BaseParams & { readonly resourceGroupName: string; readonly location: string },
    options: RequestOptions = {}
  ): Promise<AutoApprovedPrivateLinkServicesResult> {
    return this.request<AutoApprovedPrivateLinkServicesResult>(
      "GET",
      PATHS.autoApprovedRg,
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        location: params.location,
      },
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** POST a visibility check scoped to a resource group and location. */
  async checkPrivateLinkServiceVisibilityByResourceGroup(
    params: BaseParams & {
      readonly resourceGroupName: string;
      readonly location: string;
      readonly body: CheckPrivateLinkServiceVisibilityRequest;
    },
    options: RequestOptions = {}
  ): Promise<PrivateLinkServiceVisibility> {
    return this.request<PrivateLinkServiceVisibility>(
      "POST",
      PATHS.checkVisibilityRg,
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        location: params.location,
      },
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** GET every private link service in a resource group. */
  async list(
    params: BaseParams & { readonly resourceGroupName: string },
    options: RequestOptions = {}
  ): Promise<PrivateLinkServiceListResult> {
    return this.request<PrivateLinkServiceListResult>(
      "GET",
      PATHS.list,
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName },
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** DELETE a private link service. */
  async delete(params: Omit<GetParams, "expand">, options: RequestOptions = {}): Promise<void> {
    await this.request<void>(
      "DELETE",
      PATHS.service,
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        serviceName: params.serviceName,
      },
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** GET one private link service by resource group. */
  async get(params: GetParams, options: RequestOptions = {}): Promise<PrivateLinkService> {
    return this.request<PrivateLinkService>(
      "GET",
      PATHS.service,
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        serviceName: params.serviceName,
      },
      { "api-version": params.apiVersion ?? this.apiVersion, $expand: params.expand },
      undefined,
      options
    );
  }

  /** PUT (create or update) a private link service. */
  async createOrUpdate(
    params: CreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<PrivateLinkService> {
    return this.request<PrivateLinkService>(
      "PUT",
      PATHS.service,
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        serviceName: params.serviceName,
      },
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** DELETE a private endpoint connection of a private link service. */
  async deletePrivateEndpointConnection(
    params: BaseParams & {
      readonly resourceGroupName: string;
      readonly serviceName: string;
      readonly peConnectionName: string;
    },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<void>(
      "DELETE",
      PATHS.peConnection,
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        serviceName: params.serviceName,
        peConnectionName: params.peConnectionName,
      },
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** PUT (approve or reject) a private endpoint connection of a private link service. */
  async updatePrivateEndpointConnection(
    params: UpdatePrivateEndpointConnectionParams,
    options: RequestOptions = {}
  ): Promise<PrivateEndpointConnection> {
    return this.request<PrivateEndpointConnection>(
      "PUT",
      PATHS.peConnection,
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        serviceName: params.serviceName,
        peConnectionName: params.peConnectionName,
      },
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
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
        if (this.token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.token}`));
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
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${pathTemplate}`,
          response.status,
          parsed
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
