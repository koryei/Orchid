/**
 * Zero-dependency TypeScript SDK for the Azure Cognitive Search management
 * API (`apisguru-apis-azure.com-search-2019-10-01-preview-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.Search/operations", operationId: "Operations_List" },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Search/checkNameAvailability",
    operationId: "Services_CheckNameAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Search/searchServices",
    operationId: "Services_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices",
    operationId: "Services_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{searchServiceName}",
    operationId: "Services_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{searchServiceName}",
    operationId: "Services_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{searchServiceName}",
    operationId: "Services_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{searchServiceName}",
    operationId: "Services_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{searchServiceName}/createQueryKey/{name}",
    operationId: "QueryKeys_Create",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{searchServiceName}/deleteQueryKey/{key}",
    operationId: "QueryKeys_Delete",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{searchServiceName}/listAdminKeys",
    operationId: "AdminKeys_Get",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{searchServiceName}/listQueryKeys",
    operationId: "QueryKeys_ListBySearchService",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{searchServiceName}/privateEndpointConnections/{privateEndpointConnectionName}",
    operationId: "PrivateEndpointConnections_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{searchServiceName}/privateEndpointConnections/{privateEndpointConnectionName}",
    operationId: "PrivateEndpointConnections_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{searchServiceName}/privateEndpointConnections/{privateEndpointConnectionName}",
    operationId: "PrivateEndpointConnections_Update",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{searchServiceName}/regenerateAdminKey/{keyKind}",
    operationId: "AdminKeys_Regenerate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The SKU of a Search service. */
export type SkuName =
  | "free"
  | "basic"
  | "standard"
  | "standard2"
  | "standard3"
  | "storage_optimized_l1"
  | "storage_optimized_l2";

/** Identity type of a resource. */
export type IdentityType = "None" | "SystemAssigned";

/** Level of access to the Search service endpoint. */
export type EndpointAccess = "Public" | "Private";

/** Hosting mode of the Search service. */
export type HostingMode = "default" | "highDensity";

/** Provisioning state of the Search service. */
export type ProvisioningState = "succeeded" | "provisioning" | "failed";

/** Runtime status of the Search service. */
export type SearchServiceStatus =
  | "running"
  | "provisioning"
  | "deleting"
  | "degraded"
  | "disabled"
  | "error";

/** Private link connection status. */
export type PrivateLinkServiceConnectionStatus = "Pending" | "Approved" | "Rejected" | "Disconnected";

/** Which admin key to regenerate. */
export type AdminKeyKind = "primary" | "secondary";

/** Reason a Search service name is unavailable. */
export type UnavailableNameReason = "Invalid" | "AlreadyExists";

/** Identity for a resource. */
export interface Identity {
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly type: IdentityType;
}

/** Base type for all Azure resources. */
export interface Resource {
  readonly id?: string;
  readonly identity?: Identity;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Defines the SKU of a Search service. */
export interface Sku {
  readonly name?: SkuName;
}

/** One IP restriction rule of a Search service. */
export interface IpRule {
  readonly value?: string;
}

/** Network specific rules that determine how the service may be reached. */
export interface NetworkRuleSet {
  readonly endpointAccess?: EndpointAccess;
  readonly ipRules?: readonly IpRule[];
}

/** The state of a private link service connection. */
export interface PrivateLinkServiceConnectionState {
  readonly actionsRequired?: string;
  readonly description?: string;
  readonly status?: PrivateLinkServiceConnectionStatus;
}

/** The private endpoint resource from Microsoft.Network. */
export interface PrivateEndpoint {
  readonly id?: string;
}

/** Properties of a private endpoint connection. */
export interface PrivateEndpointConnectionProperties {
  readonly privateEndpoint?: PrivateEndpoint;
  readonly privateLinkServiceConnectionState?: PrivateLinkServiceConnectionState;
}

/** An existing private endpoint connection to the Search service. */
export interface PrivateEndpointConnection {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: PrivateEndpointConnectionProperties;
  readonly type?: string;
}

/** Properties of a Search service. */
export interface SearchServiceProperties {
  readonly hostingMode?: HostingMode;
  readonly networkRuleSet?: NetworkRuleSet;
  readonly partitionCount?: number;
  readonly privateEndpointConnections?: readonly PrivateEndpointConnection[];
  readonly provisioningState?: ProvisioningState;
  readonly replicaCount?: number;
  readonly status?: SearchServiceStatus;
  readonly statusDetails?: string;
}

/** Describes a Search service and its current state. */
export interface SearchService extends Resource {
  readonly properties?: SearchServiceProperties;
  readonly sku?: Sku;
}

/** Response containing a list of Search services. */
export interface SearchServiceListResult {
  readonly value?: readonly SearchService[];
}

/** Input of the check name availability API. */
export interface CheckNameAvailabilityInput {
  readonly name: string;
  readonly type: "searchServices";
}

/** Output of the check name availability API. */
export interface CheckNameAvailabilityOutput {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: UnavailableNameReason;
}

/** Primary and secondary admin API keys of a Search service. */
export interface AdminKeyResult {
  readonly primaryKey?: string;
  readonly secondaryKey?: string;
}

/** An API key with query-only permissions. */
export interface QueryKey {
  readonly key?: string;
  readonly name?: string;
}

/** Response containing the query API keys of a Search service. */
export interface ListQueryKeysResult {
  readonly value?: readonly QueryKey[];
}

/** Display metadata of one REST operation. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** Describes a REST API operation. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
}

/** Result of the request to list REST API operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** Describes a particular API error with an error code and a message. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly details?: readonly CloudErrorBody[];
  readonly message?: string;
  readonly target?: string;
}

/** Contains information about an API error. */
export interface CloudError {
  readonly error?: CloudErrorBody;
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

/** Parameters shared by every operation of the resource provider. */
export interface SubscriptionParams {
  subscriptionId: string;
  clientRequestId?: string;
  apiVersion?: string;
}

/** Parameters addressing one Search service. */
export interface ServiceParams extends SubscriptionParams {
  resourceGroupName: string;
  searchServiceName: string;
}

/** Parameters addressing one private endpoint connection. */
export interface ConnectionParams extends ServiceParams {
  privateEndpointConnectionName: string;
}

/** Options accepted by `Operations_List`. */
export interface OperationsListParams {
  apiVersion?: string;
}

/** Options accepted by `Services_CheckNameAvailability`. */
export interface CheckNameAvailabilityParams extends SubscriptionParams {
  body: CheckNameAvailabilityInput;
}

/** Options accepted by the service create/update operations. */
export interface ServiceBodyParams extends ServiceParams {
  body: SearchService;
}

/** Options accepted by `QueryKeys_Create`. */
export interface QueryKeysCreateParams extends ServiceParams {
  name: string;
}

/** Options accepted by `QueryKeys_Delete`. */
export interface QueryKeysDeleteParams extends ServiceParams {
  key: string;
}

/** Options accepted by `AdminKeys_Regenerate`. */
export interface AdminKeysRegenerateParams extends ServiceParams {
  keyKind: AdminKeyKind;
}

/** Options accepted by `PrivateEndpointConnections_Update`. */
export interface ConnectionUpdateParams extends ConnectionParams {
  body: PrivateEndpointConnection;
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
const DEFAULT_API_VERSION = "2019-10-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const ROOT = "/subscriptions/{subscriptionId}";
const SERVICES_PATH = `${ROOT}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices`;
const SERVICE_PATH = `${SERVICES_PATH}/{searchServiceName}`;
const CONNECTION_PATH = `${SERVICE_PATH}/privateEndpointConnections/{privateEndpointConnectionName}`;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function segment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (value.includes("..") || value.includes("/") || value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string) =>
    segment(params[key] ?? "", key)
  );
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
 * Typed client for the Azure Cognitive Search management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const services = await client.servicesListBySubscription({ subscriptionId: "sub" });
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

  /** `GET /providers/Microsoft.Search/operations` — list every Search RP operation. */
  async operationsList(
    params: OperationsListParams = {},
    options: RequestOptions = {}
  ): Promise<OperationListResult> {
    return this.send<OperationListResult>("GET", "/providers/Microsoft.Search/operations", params.apiVersion, options);
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Search/checkNameAvailability`. */
  async servicesCheckNameAvailability(
    params: CheckNameAvailabilityParams,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityOutput> {
    const path = fillPath(`${ROOT}/providers/Microsoft.Search/checkNameAvailability`, {
      subscriptionId: params.subscriptionId,
    });
    return this.send<CheckNameAvailabilityOutput>(
      "POST",
      path,
      params.apiVersion,
      options,
      params.body,
      params.clientRequestId
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Search/searchServices`. */
  async servicesListBySubscription(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<SearchServiceListResult> {
    const path = fillPath(`${ROOT}/providers/Microsoft.Search/searchServices`, {
      subscriptionId: params.subscriptionId,
    });
    return this.send<SearchServiceListResult>("GET", path, params.apiVersion, options, undefined, params.clientRequestId);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices`. */
  async servicesListByResourceGroup(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<SearchServiceListResult> {
    const path = fillPath(SERVICES_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
    });
    return this.send<SearchServiceListResult>("GET", path, params.apiVersion, options, undefined, params.clientRequestId);
  }

  /** `PUT .../searchServices/{searchServiceName}` — create or update a Search service. */
  async servicesCreateOrUpdate(
    params: ServiceBodyParams,
    options: RequestOptions = {}
  ): Promise<SearchService> {
    return this.send<SearchService>(
      "PUT",
      this.servicePath(params),
      params.apiVersion,
      options,
      params.body,
      params.clientRequestId
    );
  }

  /** `PATCH .../searchServices/{searchServiceName}` — update an existing Search service. */
  async servicesUpdate(params: ServiceBodyParams, options: RequestOptions = {}): Promise<SearchService> {
    return this.send<SearchService>(
      "PATCH",
      this.servicePath(params),
      params.apiVersion,
      options,
      params.body,
      params.clientRequestId
    );
  }

  /** `GET .../searchServices/{searchServiceName}` — get one Search service. */
  async servicesGet(params: ServiceParams, options: RequestOptions = {}): Promise<SearchService> {
    return this.send<SearchService>(
      "GET",
      this.servicePath(params),
      params.apiVersion,
      options,
      undefined,
      params.clientRequestId
    );
  }

  /** `DELETE .../searchServices/{searchServiceName}` — delete a Search service. */
  async servicesDelete(params: ServiceParams, options: RequestOptions = {}): Promise<void> {
    await this.send<undefined>(
      "DELETE",
      this.servicePath(params),
      params.apiVersion,
      options,
      undefined,
      params.clientRequestId
    );
  }

  /** `POST .../createQueryKey/{name}` — generate a new query key. */
  async queryKeysCreate(params: QueryKeysCreateParams, options: RequestOptions = {}): Promise<QueryKey> {
    const path = `${this.servicePath(params)}/createQueryKey/${segment(params.name, "name")}`;
    return this.send<QueryKey>("POST", path, params.apiVersion, options, undefined, params.clientRequestId);
  }

  /** `DELETE .../deleteQueryKey/{key}` — delete the given query key. */
  async queryKeysDelete(params: QueryKeysDeleteParams, options: RequestOptions = {}): Promise<void> {
    const path = `${this.servicePath(params)}/deleteQueryKey/${segment(params.key, "key")}`;
    await this.send<undefined>("DELETE", path, params.apiVersion, options, undefined, params.clientRequestId);
  }

  /** `POST .../listAdminKeys` — get the primary and secondary admin keys. */
  async adminKeysGet(params: ServiceParams, options: RequestOptions = {}): Promise<AdminKeyResult> {
    const path = `${this.servicePath(params)}/listAdminKeys`;
    return this.send<AdminKeyResult>("POST", path, params.apiVersion, options, undefined, params.clientRequestId);
  }

  /** `POST .../listQueryKeys` — list the query keys of the Search service. */
  async queryKeysListBySearchService(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<ListQueryKeysResult> {
    const path = `${this.servicePath(params)}/listQueryKeys`;
    return this.send<ListQueryKeysResult>(
      "POST",
      path,
      params.apiVersion,
      options,
      undefined,
      params.clientRequestId
    );
  }

  /** `POST .../regenerateAdminKey/{keyKind}` — regenerate one admin key. */
  async adminKeysRegenerate(
    params: AdminKeysRegenerateParams,
    options: RequestOptions = {}
  ): Promise<AdminKeyResult> {
    const path = `${this.servicePath(params)}/regenerateAdminKey/${segment(params.keyKind, "keyKind")}`;
    return this.send<AdminKeyResult>("POST", path, params.apiVersion, options, undefined, params.clientRequestId);
  }

  /** `PUT .../privateEndpointConnections/{privateEndpointConnectionName}`. */
  async privateEndpointConnectionsUpdate(
    params: ConnectionUpdateParams,
    options: RequestOptions = {}
  ): Promise<PrivateEndpointConnection> {
    return this.send<PrivateEndpointConnection>(
      "PUT",
      this.connectionPath(params),
      params.apiVersion,
      options,
      params.body,
      params.clientRequestId
    );
  }

  /** `GET .../privateEndpointConnections/{privateEndpointConnectionName}`. */
  async privateEndpointConnectionsGet(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<PrivateEndpointConnection> {
    return this.send<PrivateEndpointConnection>(
      "GET",
      this.connectionPath(params),
      params.apiVersion,
      options,
      undefined,
      params.clientRequestId
    );
  }

  /** `DELETE .../privateEndpointConnections/{privateEndpointConnectionName}`. */
  async privateEndpointConnectionsDelete(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<PrivateEndpointConnection | undefined> {
    return this.send<PrivateEndpointConnection | undefined>(
      "DELETE",
      this.connectionPath(params),
      params.apiVersion,
      options,
      undefined,
      params.clientRequestId
    );
  }

  private servicePath(params: ServiceParams): string {
    return fillPath(SERVICE_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      searchServiceName: params.searchServiceName,
    });
  }

  private connectionPath(params: ConnectionParams): string {
    return fillPath(CONNECTION_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      searchServiceName: params.searchServiceName,
      privateEndpointConnectionName: params.privateEndpointConnectionName,
    });
  }

  private send<T>(
    method: string,
    path: string,
    apiVersion: string | undefined,
    options: RequestOptions,
    body?: unknown,
    clientRequestId?: string
  ): Promise<T> {
    return this.request<T>(
      method,
      path,
      { "api-version": apiVersion ?? this.apiVersion },
      options,
      body,
      clientRequestId
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body: unknown,
    clientRequestId: string | undefined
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
        if (clientRequestId !== undefined) {
          headers.set("x-ms-client-request-id", sanitizeHeaderValue(clientRequestId));
        }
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
