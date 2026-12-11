/**
 * Zero-dependency TypeScript SDK for the Azure Kusto management API
 * (`apisguru-apis-azure.com-azure-kusto-2019-01-21-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

import { encodePathValue, redactSecrets, sanitizeHeaderName, sanitizeHeaderValue } from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Kusto OpenAPI document. */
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/checkNameAvailability",
    operationId: "DataConnections_CheckNameAvailability",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/dataConnectionValidation",
    operationId: "DataConnections_dataConnectionValidation",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/dataConnections",
    operationId: "DataConnections_ListByDatabase",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/dataConnections/{dataConnectionName}",
    operationId: "DataConnections_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/dataConnections/{dataConnectionName}",
    operationId: "DataConnections_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/dataConnections/{dataConnectionName}",
    operationId: "DataConnections_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/dataConnections/{dataConnectionName}",
    operationId: "DataConnections_CreateOrUpdate",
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

/** The resource model shared by every Kusto resource. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** An error response from Kusto. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
  readonly details?: readonly CloudErrorBody[];
}

/** Envelope of a Kusto error response. */
export interface CloudError {
  readonly error?: CloudErrorBody;
}

/** Azure SKU definition. */
export interface AzureSku {
  readonly name: string;
  readonly tier: string;
  readonly capacity?: number;
}

/** Azure capacity definition. */
export interface AzureCapacity {
  readonly minimum: number;
  readonly maximum: number;
  readonly default: number;
  readonly scaleType: string;
}

/** Azure resource SKU definition. */
export interface AzureResourceSku {
  readonly capacity?: AzureCapacity;
  readonly resourceType?: string;
  readonly sku?: AzureSku;
}

/** A REST API operation. */
export interface Operation {
  readonly name?: string;
  readonly origin?: string;
  readonly display?: Readonly<Record<string, string>>;
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** Result of the operations list request. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
  readonly nextLink?: string;
}

/** Kusto cluster properties. */
export interface ClusterProperties {
  readonly state?: string;
  readonly provisioningState?: string;
  readonly uri?: string;
  readonly dataIngestionUri?: string;
  readonly trustedExternalTenants?: readonly { readonly value?: string }[];
}

/** A Kusto cluster. */
export interface Cluster extends Resource {
  readonly location: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly sku: AzureSku;
  readonly properties?: ClusterProperties;
}

/** A Kusto cluster update payload. */
export interface ClusterUpdate extends Resource {
  readonly location?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly sku?: AzureSku;
  readonly properties?: ClusterProperties;
}

/** The list Kusto clusters response. */
export interface ClusterListResult {
  readonly value?: readonly Cluster[];
}

/** Cluster name availability request. */
export interface ClusterCheckNameRequest {
  readonly name: string;
  readonly type: string;
}

/** Database name availability request. */
export interface DatabaseCheckNameRequest {
  readonly name: string;
  readonly type: string;
}

/** Data connection name availability request. */
export interface DataConnectionCheckNameRequest {
  readonly name: string;
  readonly type: string;
}

/** The result of a name availability request. */
export interface CheckNameResult {
  readonly name?: string;
  readonly nameAvailable?: boolean;
  readonly message?: string;
  readonly reason?: string;
}

/** The list of SKUs available for a new cluster. */
export interface ListSkusResult {
  readonly value?: readonly AzureSku[];
}

/** The list of SKUs available for an existing cluster. */
export interface ListResourceSkusResult {
  readonly value?: readonly AzureResourceSku[];
}

/** Kusto database statistics. */
export interface DatabaseStatistics {
  readonly size?: number;
}

/** Kusto database properties. */
export interface DatabaseProperties {
  readonly softDeletePeriod?: string;
  readonly hotCachePeriod?: string;
  readonly statistics?: DatabaseStatistics;
  readonly provisioningState?: string;
}

/** A Kusto database. */
export interface Database extends Resource {
  readonly location?: string;
  readonly properties?: DatabaseProperties;
}

/** A Kusto database update payload. */
export interface DatabaseUpdate extends Resource {
  readonly location?: string;
  readonly properties?: DatabaseProperties;
}

/** The list Kusto databases response. */
export interface DatabaseListResult {
  readonly value?: readonly Database[];
}

/** A database principal. */
export interface DatabasePrincipal {
  readonly name: string;
  readonly role: string;
  readonly type: string;
  readonly fqn?: string;
  readonly email?: string;
  readonly appId?: string;
}

/** Payload adding or removing database principals. */
export interface DatabasePrincipalListRequest {
  readonly value?: readonly DatabasePrincipal[];
}

/** The list Kusto database principals response. */
export interface DatabasePrincipalListResult {
  readonly value?: readonly DatabasePrincipal[];
}

/** A Kusto data connection. */
export interface DataConnection extends Resource {
  readonly location?: string;
  readonly kind: string;
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** The list Kusto data connections response. */
export interface DataConnectionListResult {
  readonly value?: readonly DataConnection[];
}

/** A data connection validation request. */
export interface DataConnectionValidation {
  readonly dataConnectionName?: string;
  readonly properties?: DataConnection;
}

/** One data connection validation error. */
export interface DataConnectionValidationResult {
  readonly errorMessage?: string;
}

/** The data connection validation response. */
export interface DataConnectionValidationListResult {
  readonly value?: readonly DataConnectionValidationResult[];
}

/** Constructor options for {@link KustoClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2019-01-21`. */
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
const DEFAULT_API_VERSION = "2019-01-21";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const API_VERSION_PATTERN = /^[0-9A-Za-z][0-9A-Za-z.-]{0,31}$/;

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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodePathValue(key, value);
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
 * const client = new KustoClient({ token: process.env.AZURE_TOKEN });
 * const clusters = await client.listClusters(subscriptionId);
 */
export class KustoClient {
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
    if (!API_VERSION_PATTERN.test(this.apiVersion)) {
      throw new Error("Invalid api-version");
    }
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
    const baseUrl = new URL(base);
    if (baseUrl.protocol !== "https:" && baseUrl.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${baseUrl.protocol}`);
    }
    if (baseUrl.username.length > 0 || baseUrl.password.length > 0) {
      throw new Error("Credentials in base URL are rejected");
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.username.length > 0 || url.password.length > 0) {
      throw new Error("URL origin override rejected (SSRF blocked)");
    }
    if (url.hash.length > 0) {
      throw new Error("URL fragment rejected");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.Kusto/operations` - lists available operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.send<OperationListResult>("GET", "/providers/Microsoft.Kusto/operations", {
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Kusto/clusters`. */
  async listClusters(subscriptionId: string, options: RequestOptions = {}): Promise<ClusterListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Kusto/clusters", { subscriptionId });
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
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Kusto/skus", { subscriptionId });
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

  /** `DELETE .../clusters/{clusterName}` - deletes a Kusto cluster. */
  async deleteCluster(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw("DELETE", clusterPath(subscriptionId, resourceGroupName, clusterName), {
      signal: options.signal,
    });
  }

  /** `GET .../clusters/{clusterName}` - gets a Kusto cluster. */
  async getCluster(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    options: RequestOptions = {}
  ): Promise<Cluster> {
    return this.send<Cluster>("GET", clusterPath(subscriptionId, resourceGroupName, clusterName), {
      signal: options.signal,
    });
  }

  /** `PATCH .../clusters/{clusterName}` - updates a Kusto cluster. */
  async updateCluster(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    body: ClusterUpdate,
    options: RequestOptions = {}
  ): Promise<Cluster> {
    return this.send<Cluster>("PATCH", clusterPath(subscriptionId, resourceGroupName, clusterName), {
      body,
      signal: options.signal,
    });
  }

  /** `PUT .../clusters/{clusterName}` - creates or updates a Kusto cluster. */
  async createOrUpdateCluster(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    body: Cluster,
    options: RequestOptions = {}
  ): Promise<Cluster> {
    return this.send<Cluster>("PUT", clusterPath(subscriptionId, resourceGroupName, clusterName), {
      body,
      signal: options.signal,
    });
  }

  /** `POST .../clusters/{clusterName}/checkNameAvailability` - checks a database name. */
  async checkDatabaseNameAvailability(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    body: DatabaseCheckNameRequest,
    options: RequestOptions = {}
  ): Promise<CheckNameResult> {
    const path = `${clusterPath(subscriptionId, resourceGroupName, clusterName)}/checkNameAvailability`;
    return this.send<CheckNameResult>("POST", path, { body, signal: options.signal });
  }

  /** `GET .../clusters/{clusterName}/databases`. */
  async listDatabases(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    options: RequestOptions = {}
  ): Promise<DatabaseListResult> {
    const path = `${clusterPath(subscriptionId, resourceGroupName, clusterName)}/databases`;
    return this.send<DatabaseListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE .../databases/{databaseName}`. */
  async deleteDatabase(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw("DELETE", databasePath(subscriptionId, resourceGroupName, clusterName, databaseName), {
      signal: options.signal,
    });
  }

  /** `GET .../databases/{databaseName}`. */
  async getDatabase(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    options: RequestOptions = {}
  ): Promise<Database> {
    return this.send<Database>("GET", databasePath(subscriptionId, resourceGroupName, clusterName, databaseName), {
      signal: options.signal,
    });
  }

  /** `PATCH .../databases/{databaseName}`. */
  async updateDatabase(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    body: DatabaseUpdate,
    options: RequestOptions = {}
  ): Promise<Database> {
    return this.send<Database>(
      "PATCH",
      databasePath(subscriptionId, resourceGroupName, clusterName, databaseName),
      { body, signal: options.signal }
    );
  }

  /** `PUT .../databases/{databaseName}`. */
  async createOrUpdateDatabase(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    body: Database,
    options: RequestOptions = {}
  ): Promise<Database> {
    return this.send<Database>("PUT", databasePath(subscriptionId, resourceGroupName, clusterName, databaseName), {
      body,
      signal: options.signal,
    });
  }

  /** `POST .../databases/{databaseName}/addPrincipals`. */
  async addDatabasePrincipals(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    body: DatabasePrincipalListRequest,
    options: RequestOptions = {}
  ): Promise<DatabasePrincipalListResult> {
    const path = `${databasePath(subscriptionId, resourceGroupName, clusterName, databaseName)}/addPrincipals`;
    return this.send<DatabasePrincipalListResult>("POST", path, { body, signal: options.signal });
  }

  /** `POST .../databases/{databaseName}/checkNameAvailability`. */
  async checkDataConnectionNameAvailability(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    body: DataConnectionCheckNameRequest,
    options: RequestOptions = {}
  ): Promise<CheckNameResult> {
    const path = `${databasePath(subscriptionId, resourceGroupName, clusterName, databaseName)}/checkNameAvailability`;
    return this.send<CheckNameResult>("POST", path, { body, signal: options.signal });
  }

  /** `POST .../databases/{databaseName}/dataConnectionValidation`. */
  async validateDataConnection(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    body: DataConnectionValidation,
    options: RequestOptions = {}
  ): Promise<DataConnectionValidationListResult> {
    const path = `${databasePath(subscriptionId, resourceGroupName, clusterName, databaseName)}/dataConnectionValidation`;
    return this.send<DataConnectionValidationListResult>("POST", path, { body, signal: options.signal });
  }

  /** `GET .../databases/{databaseName}/dataConnections`. */
  async listDataConnections(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    options: RequestOptions = {}
  ): Promise<DataConnectionListResult> {
    const path = `${databasePath(subscriptionId, resourceGroupName, clusterName, databaseName)}/dataConnections`;
    return this.send<DataConnectionListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE .../dataConnections/{dataConnectionName}`. */
  async deleteDataConnection(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    dataConnectionName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw(
      "DELETE",
      dataConnectionPath(subscriptionId, resourceGroupName, clusterName, databaseName, dataConnectionName),
      { signal: options.signal }
    );
  }

  /** `GET .../dataConnections/{dataConnectionName}`. */
  async getDataConnection(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    dataConnectionName: string,
    options: RequestOptions = {}
  ): Promise<DataConnection> {
    return this.send<DataConnection>(
      "GET",
      dataConnectionPath(subscriptionId, resourceGroupName, clusterName, databaseName, dataConnectionName),
      { signal: options.signal }
    );
  }

  /** `PATCH .../dataConnections/{dataConnectionName}`. */
  async updateDataConnection(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    dataConnectionName: string,
    body: DataConnection,
    options: RequestOptions = {}
  ): Promise<DataConnection> {
    return this.send<DataConnection>(
      "PATCH",
      dataConnectionPath(subscriptionId, resourceGroupName, clusterName, databaseName, dataConnectionName),
      { body, signal: options.signal }
    );
  }

  /** `PUT .../dataConnections/{dataConnectionName}`. */
  async createOrUpdateDataConnection(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    dataConnectionName: string,
    body: DataConnection,
    options: RequestOptions = {}
  ): Promise<DataConnection> {
    return this.send<DataConnection>(
      "PUT",
      dataConnectionPath(subscriptionId, resourceGroupName, clusterName, databaseName, dataConnectionName),
      { body, signal: options.signal }
    );
  }

  /** `POST .../databases/{databaseName}/listPrincipals`. */
  async listDatabasePrincipals(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    options: RequestOptions = {}
  ): Promise<DatabasePrincipalListResult> {
    const path = `${databasePath(subscriptionId, resourceGroupName, clusterName, databaseName)}/listPrincipals`;
    return this.send<DatabasePrincipalListResult>("POST", path, { signal: options.signal });
  }

  /** `POST .../databases/{databaseName}/removePrincipals`. */
  async removeDatabasePrincipals(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    body: DatabasePrincipalListRequest,
    options: RequestOptions = {}
  ): Promise<DatabasePrincipalListResult> {
    const path = `${databasePath(subscriptionId, resourceGroupName, clusterName, databaseName)}/removePrincipals`;
    return this.send<DatabasePrincipalListResult>("POST", path, { body, signal: options.signal });
  }

  /** `GET .../clusters/{clusterName}/skus`. */
  async listSkusByResource(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    options: RequestOptions = {}
  ): Promise<ListResourceSkusResult> {
    const path = `${clusterPath(subscriptionId, resourceGroupName, clusterName)}/skus`;
    return this.send<ListResourceSkusResult>("GET", path, { signal: options.signal });
  }

  /** `POST .../clusters/{clusterName}/start`. */
  async startCluster(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw("POST", `${clusterPath(subscriptionId, resourceGroupName, clusterName)}/start`, {
      signal: options.signal,
    });
  }

  /** `POST .../clusters/{clusterName}/stop`. */
  async stopCluster(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw("POST", `${clusterPath(subscriptionId, resourceGroupName, clusterName)}/stop`, {
      signal: options.signal,
    });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private redactError(error: unknown): unknown {
    if (this.token === undefined || !(error instanceof Error)) {
      return error;
    }
    const message = redactSecrets(error.message, [this.token]);
    if (message === error.message) {
      return error;
    }
    if (error instanceof ApiError) {
      return new ApiError(message, error.status, error.body);
    }
    const replacement = new Error(message);
    replacement.name = error.name;
    return replacement;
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
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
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
        throw this.redactError(error);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw this.redactError(lastError);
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

function clusterPath(subscriptionId: string, resourceGroupName: string, clusterName: string): string {
  return fillPath(
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}",
    { subscriptionId, resourceGroupName, clusterName }
  );
}

function databasePath(
  subscriptionId: string,
  resourceGroupName: string,
  clusterName: string,
  databaseName: string
): string {
  return fillPath(
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}",
    { subscriptionId, resourceGroupName, clusterName, databaseName }
  );
}

function dataConnectionPath(
  subscriptionId: string,
  resourceGroupName: string,
  clusterName: string,
  databaseName: string,
  dataConnectionName: string
): string {
  return fillPath(
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/dataConnections/{dataConnectionName}",
    { subscriptionId, resourceGroupName, clusterName, databaseName, dataConnectionName }
  );
}

/** Convenience factory mirroring `new KustoClient(options)`. */
export function createClient(options: ClientOptions = {}): KustoClient {
  return new KustoClient(options);
}
