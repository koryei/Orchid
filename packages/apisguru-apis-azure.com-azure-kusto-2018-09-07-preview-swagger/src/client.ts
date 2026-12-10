/**
 * Zero-dependency TypeScript SDK for the Azure Kusto management API
 * (`apisguru-apis-azure.com-azure-kusto-2018-09-07-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the KustoManagementClient OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.Kusto/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Kusto/clusters",
    operationId: "Clusters_List",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Kusto/locations/{location}/checkNameAvailability",
    operationId: "Clusters_CheckNameAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Kusto/skus",
    operationId: "Clusters_ListSkus",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters",
    operationId: "Clusters_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}",
    operationId: "Clusters_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}",
    operationId: "Clusters_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}",
    operationId: "Clusters_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}",
    operationId: "Clusters_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/checkNameAvailability",
    operationId: "Databases_CheckNameAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases",
    operationId: "Databases_ListByCluster",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}",
    operationId: "Databases_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}",
    operationId: "Databases_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}",
    operationId: "Databases_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}",
    operationId: "Databases_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/addPrincipals",
    operationId: "Databases_AddPrincipals",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/eventhubConnectionValidation",
    operationId: "EventHubConnections_eventhubConnectionValidation",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/eventhubconnections",
    operationId: "EventHubConnections_ListByDatabase",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/eventhubconnections/{eventHubConnectionName}",
    operationId: "EventHubConnections_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/eventhubconnections/{eventHubConnectionName}",
    operationId: "EventHubConnections_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/eventhubconnections/{eventHubConnectionName}",
    operationId: "EventHubConnections_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/eventhubconnections/{eventHubConnectionName}",
    operationId: "EventHubConnections_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/listPrincipals",
    operationId: "Databases_ListPrincipals",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/removePrincipals",
    operationId: "Databases_RemovePrincipals",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/skus",
    operationId: "Clusters_ListSkusByResource",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/start",
    operationId: "Clusters_Start",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/stop",
    operationId: "Clusters_Stop",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Azure resource SKU. */
export interface AzureSku {
  name?: string;
  tier?: string;
  capacity?: number;
}

/** Capacity limits of an Azure resource SKU. */
export interface AzureCapacity {
  minimum?: number;
  maximum?: number;
  default?: number;
  scaleType?: string;
}

/** A SKU available for an existing resource. */
export interface AzureResourceSku {
  resourceType?: string;
  sku?: AzureSku;
  capacity?: AzureCapacity;
}

/** A GUID representing an external tenant. */
export interface TrustedExternalTenant {
  value?: string;
}

/** Properties of a Kusto cluster. */
export interface ClusterProperties {
  state?: string;
  provisioningState?: string;
  uri?: string;
  dataIngestionUri?: string;
  trustedExternalTenants?: TrustedExternalTenant[];
}

/** Class representing a Kusto cluster. */
export interface Cluster {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
  etag?: string;
  sku?: AzureSku;
  properties?: ClusterProperties;
}

/** Class representing an update to a Kusto cluster. */
export interface ClusterUpdate {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
  etag?: string;
  sku?: AzureSku;
  properties?: ClusterProperties;
}

/** The list Kusto clusters operation response. */
export interface ClusterListResult {
  value?: Cluster[];
}

/** Cluster name availability request. */
export interface ClusterCheckNameRequest {
  name: string;
  type: string;
}

/** Database name availability request. */
export interface DatabaseCheckNameRequest {
  name: string;
  type: string;
}

/** Result of a name availability check. */
export interface CheckNameResult {
  nameAvailable?: boolean;
  name?: string;
  message?: string;
}

/** Statistics of a Kusto database. */
export interface DatabaseStatistics {
  size?: number;
}

/** Properties of a Kusto database. */
export interface DatabaseProperties {
  softDeletePeriodInDays?: number;
  hotCachePeriodInDays?: number;
  provisioningState?: string;
  statistics?: DatabaseStatistics;
}

/** Class representing a Kusto database. */
export interface Database {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
  etag?: string;
  properties?: DatabaseProperties;
}

/** Class representing an update to a Kusto database. */
export interface DatabaseUpdate {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  etag?: string;
  properties?: DatabaseProperties;
}

/** The list Kusto databases operation response. */
export interface DatabaseListResult {
  value?: Database[];
}

/** A database principal. */
export interface DatabasePrincipal {
  name?: string;
  role?: string;
  type?: string;
  fqn?: string;
  email?: string;
  appId?: string;
}

/** The list Kusto database principals operation request. */
export interface DatabasePrincipalListRequest {
  value?: DatabasePrincipal[];
}

/** The list Kusto database principals operation response. */
export interface DatabasePrincipalListResult {
  value?: DatabasePrincipal[];
}

/** Properties of a Kusto event hub connection. */
export interface EventHubConnectionProperties {
  eventHubResourceId?: string;
  consumerGroup?: string;
  tableName?: string;
  mappingRuleName?: string;
  dataFormat?: string;
}

/** Class representing an event hub connection. */
export interface EventHubConnection {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  properties?: EventHubConnectionProperties;
}

/** Class representing an update to an event hub connection. */
export interface EventHubConnectionUpdate {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  properties?: EventHubConnectionProperties;
}

/** The list Kusto event hub connections operation response. */
export interface EventHubConnectionListResult {
  value?: EventHubConnection[];
}

/** Class representing an event hub connection validation. */
export interface EventHubConnectionValidation {
  eventhubConnectionName?: string;
  properties?: EventHubConnectionProperties;
}

/** One validation error of an event hub connection. */
export interface EventHubConnectionValidationResult {
  errorMessage?: string;
}

/** The list Kusto event hub connection validation result. */
export interface EventHubConnectionValidationListResult {
  value?: EventHubConnectionValidationResult[];
}

/** List of available SKUs for a new Kusto cluster. */
export interface ListSkusResult {
  value?: AzureSku[];
}

/** List of available SKUs for an existing Kusto cluster. */
export interface ListResourceSkusResult {
  value?: AzureResourceSku[];
}

/** Display information of a REST operation. */
export interface OperationDisplay {
  provider?: string;
  resource?: string;
  operation?: string;
  description?: string;
}

/** A REST API operation. */
export interface Operation {
  name?: string;
  display?: OperationDisplay;
  origin?: string;
  properties?: Record<string, unknown>;
}

/** Result of the request to list REST API operations. */
export interface OperationListResult {
  value?: Operation[];
  nextLink?: string;
}

/** Body of a Kusto error response. */
export interface CloudErrorBody {
  code?: string;
  message?: string;
  target?: string;
  details?: CloudErrorBody[];
}

/** An error response from Kusto. */
export interface CloudError {
  error?: CloudErrorBody;
}

/** Constructor options for {@link KustoManagementClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-09-07-preview`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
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
const DEFAULT_API_VERSION = "2018-09-07-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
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

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    if (value === "." || value === ".." || value.includes("/")) {
      throw new Error("Path traversal segment rejected");
    }
    return encodeURIComponent(value);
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
 * Typed client for the Azure Kusto management API.
 *
 * @example
 * const client = new KustoManagementClient({ token: process.env.AZURE_TOKEN });
 * const clusters = await client.listClusters("00000000-0000-0000-0000-000000000000");
 */
export class KustoManagementClient {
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

  /** `GET /providers/Microsoft.Kusto/operations` - available Kusto provider operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.send<OperationListResult>("GET", "/providers/Microsoft.Kusto/operations", {
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Kusto/clusters`. */
  async listClusters(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ClusterListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Kusto/clusters", {
      subscriptionId,
    });
    return this.send<ClusterListResult>("GET", path, { signal: options.signal });
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Kusto/locations/{location}/checkNameAvailability`. */
  async checkClusterNameAvailability(
    subscriptionId: string,
    location: string,
    body: ClusterCheckNameRequest,
    options: RequestOptions = {}
  ): Promise<CheckNameResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Kusto/locations/{location}/checkNameAvailability",
      { subscriptionId, location }
    );
    return this.send<CheckNameResult>("POST", path, { body, signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Kusto/skus`. */
  async listSkus(subscriptionId: string, options: RequestOptions = {}): Promise<ListSkusResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Kusto/skus", {
      subscriptionId,
    });
    return this.send<ListSkusResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters`. */
  async listClustersByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ClusterListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters",
      { subscriptionId, resourceGroupName }
    );
    return this.send<ClusterListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}`. */
  async deleteCluster(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}",
      { subscriptionId, resourceGroupName, clusterName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}`. */
  async getCluster(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    options: RequestOptions = {}
  ): Promise<Cluster> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}",
      { subscriptionId, resourceGroupName, clusterName }
    );
    return this.send<Cluster>("GET", path, { signal: options.signal });
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}`. */
  async updateCluster(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    body: ClusterUpdate,
    options: RequestOptions = {}
  ): Promise<Cluster> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}",
      { subscriptionId, resourceGroupName, clusterName }
    );
    return this.send<Cluster>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}`. */
  async createOrUpdateCluster(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    body: Cluster,
    options: RequestOptions = {}
  ): Promise<Cluster> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}",
      { subscriptionId, resourceGroupName, clusterName }
    );
    return this.send<Cluster>("PUT", path, { body, signal: options.signal });
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/checkNameAvailability`. */
  async checkDatabaseNameAvailability(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    body: DatabaseCheckNameRequest,
    options: RequestOptions = {}
  ): Promise<CheckNameResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/checkNameAvailability",
      { subscriptionId, resourceGroupName, clusterName }
    );
    return this.send<CheckNameResult>("POST", path, { body, signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases`. */
  async listDatabases(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    options: RequestOptions = {}
  ): Promise<DatabaseListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases",
      { subscriptionId, resourceGroupName, clusterName }
    );
    return this.send<DatabaseListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}`. */
  async deleteDatabase(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}",
      { subscriptionId, resourceGroupName, clusterName, databaseName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}`. */
  async getDatabase(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    options: RequestOptions = {}
  ): Promise<Database> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}",
      { subscriptionId, resourceGroupName, clusterName, databaseName }
    );
    return this.send<Database>("GET", path, { signal: options.signal });
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}`. */
  async updateDatabase(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    body: DatabaseUpdate,
    options: RequestOptions = {}
  ): Promise<Database> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}",
      { subscriptionId, resourceGroupName, clusterName, databaseName }
    );
    return this.send<Database>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}`. */
  async createOrUpdateDatabase(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    body: Database,
    options: RequestOptions = {}
  ): Promise<Database> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}",
      { subscriptionId, resourceGroupName, clusterName, databaseName }
    );
    return this.send<Database>("PUT", path, { body, signal: options.signal });
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/addPrincipals`. */
  async addPrincipals(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    body: DatabasePrincipalListRequest,
    options: RequestOptions = {}
  ): Promise<DatabasePrincipalListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/addPrincipals",
      { subscriptionId, resourceGroupName, clusterName, databaseName }
    );
    return this.send<DatabasePrincipalListResult>("POST", path, { body, signal: options.signal });
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/eventhubConnectionValidation`. */
  async validateEventHubConnection(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    body: EventHubConnectionValidation,
    options: RequestOptions = {}
  ): Promise<EventHubConnectionValidationListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/eventhubConnectionValidation",
      { subscriptionId, resourceGroupName, clusterName, databaseName }
    );
    return this.send<EventHubConnectionValidationListResult>("POST", path, {
      body,
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/eventhubconnections`. */
  async listEventHubConnections(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    options: RequestOptions = {}
  ): Promise<EventHubConnectionListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/eventhubconnections",
      { subscriptionId, resourceGroupName, clusterName, databaseName }
    );
    return this.send<EventHubConnectionListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/eventhubconnections/{eventHubConnectionName}`. */
  async deleteEventHubConnection(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    eventHubConnectionName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/eventhubconnections/{eventHubConnectionName}",
      { subscriptionId, resourceGroupName, clusterName, databaseName, eventHubConnectionName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/eventhubconnections/{eventHubConnectionName}`. */
  async getEventHubConnection(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    eventHubConnectionName: string,
    options: RequestOptions = {}
  ): Promise<EventHubConnection> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/eventhubconnections/{eventHubConnectionName}",
      { subscriptionId, resourceGroupName, clusterName, databaseName, eventHubConnectionName }
    );
    return this.send<EventHubConnection>("GET", path, { signal: options.signal });
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/eventhubconnections/{eventHubConnectionName}`. */
  async updateEventHubConnection(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    eventHubConnectionName: string,
    body: EventHubConnectionUpdate,
    options: RequestOptions = {}
  ): Promise<EventHubConnection> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/eventhubconnections/{eventHubConnectionName}",
      { subscriptionId, resourceGroupName, clusterName, databaseName, eventHubConnectionName }
    );
    return this.send<EventHubConnection>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/eventhubconnections/{eventHubConnectionName}`. */
  async createOrUpdateEventHubConnection(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    eventHubConnectionName: string,
    body: EventHubConnection,
    options: RequestOptions = {}
  ): Promise<EventHubConnection> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/eventhubconnections/{eventHubConnectionName}",
      { subscriptionId, resourceGroupName, clusterName, databaseName, eventHubConnectionName }
    );
    return this.send<EventHubConnection>("PUT", path, { body, signal: options.signal });
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/listPrincipals`. */
  async listPrincipals(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    options: RequestOptions = {}
  ): Promise<DatabasePrincipalListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/listPrincipals",
      { subscriptionId, resourceGroupName, clusterName, databaseName }
    );
    return this.send<DatabasePrincipalListResult>("POST", path, { signal: options.signal });
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/removePrincipals`. */
  async removePrincipals(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    body: DatabasePrincipalListRequest,
    options: RequestOptions = {}
  ): Promise<DatabasePrincipalListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/removePrincipals",
      { subscriptionId, resourceGroupName, clusterName, databaseName }
    );
    return this.send<DatabasePrincipalListResult>("POST", path, { body, signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/skus`. */
  async listSkusByResource(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    options: RequestOptions = {}
  ): Promise<ListResourceSkusResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/skus",
      { subscriptionId, resourceGroupName, clusterName }
    );
    return this.send<ListResourceSkusResult>("GET", path, { signal: options.signal });
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/start`. */
  async startCluster(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/start",
      { subscriptionId, resourceGroupName, clusterName }
    );
    await this.sendRaw("POST", path, { signal: options.signal });
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/stop`. */
  async stopCluster(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/stop",
      { subscriptionId, resourceGroupName, clusterName }
    );
    await this.sendRaw("POST", path, { signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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

/** Convenience factory mirroring `new KustoManagementClient(options)`. */
export function createClient(options: ClientOptions = {}): KustoManagementClient {
  return new KustoManagementClient(options);
}
