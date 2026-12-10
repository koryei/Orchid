/**
 * Zero-dependency TypeScript SDK for the Azure Kusto Management API
 * (`apisguru-apis-azure.com-azure-kusto-2019-11-09-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A JSON object as returned by the Azure Resource Manager. */
export type JsonObject = Record<string, unknown>;

const CLUSTERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters";
const CLUSTER_PATH = `${CLUSTERS_PATH}/{clusterName}`;
const ATTACHED_CONFIGS_PATH = `${CLUSTER_PATH}/attachedDatabaseConfigurations`;
const ATTACHED_CONFIG_PATH = `${ATTACHED_CONFIGS_PATH}/{attachedDatabaseConfigurationName}`;
const DATABASES_PATH = `${CLUSTER_PATH}/databases`;
const DATABASE_PATH = `${DATABASES_PATH}/{databaseName}`;
const DATA_CONNECTIONS_PATH = `${DATABASE_PATH}/dataConnections`;
const DATA_CONNECTION_PATH = `${DATA_CONNECTIONS_PATH}/{dataConnectionName}`;
const DB_PRINCIPAL_ASSIGNMENTS_PATH = `${DATABASE_PATH}/principalAssignments`;
const DB_PRINCIPAL_ASSIGNMENT_PATH = `${DB_PRINCIPAL_ASSIGNMENTS_PATH}/{principalAssignmentName}`;
const CLUSTER_PRINCIPAL_ASSIGNMENTS_PATH = `${CLUSTER_PATH}/principalAssignments`;
const CLUSTER_PRINCIPAL_ASSIGNMENT_PATH = `${CLUSTER_PRINCIPAL_ASSIGNMENTS_PATH}/{principalAssignmentName}`;

/** 100% of the operations defined in the OpenAPI document. */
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
  { method: "GET", path: CLUSTERS_PATH, operationId: "Clusters_ListByResourceGroup" },
  { method: "DELETE", path: CLUSTER_PATH, operationId: "Clusters_Delete" },
  { method: "GET", path: CLUSTER_PATH, operationId: "Clusters_Get" },
  { method: "PATCH", path: CLUSTER_PATH, operationId: "Clusters_Update" },
  { method: "PUT", path: CLUSTER_PATH, operationId: "Clusters_CreateOrUpdate" },
  { method: "GET", path: ATTACHED_CONFIGS_PATH, operationId: "AttachedDatabaseConfigurations_ListByCluster" },
  { method: "DELETE", path: ATTACHED_CONFIG_PATH, operationId: "AttachedDatabaseConfigurations_Delete" },
  { method: "GET", path: ATTACHED_CONFIG_PATH, operationId: "AttachedDatabaseConfigurations_Get" },
  { method: "PUT", path: ATTACHED_CONFIG_PATH, operationId: "AttachedDatabaseConfigurations_CreateOrUpdate" },
  { method: "POST", path: `${CLUSTER_PATH}/checkNameAvailability`, operationId: "Databases_CheckNameAvailability" },
  {
    method: "POST",
    path: `${CLUSTER_PATH}/checkPrincipalAssignmentNameAvailability`,
    operationId: "ClusterPrincipalAssignments_CheckNameAvailability",
  },
  { method: "GET", path: DATABASES_PATH, operationId: "Databases_ListByCluster" },
  { method: "DELETE", path: DATABASE_PATH, operationId: "Databases_Delete" },
  { method: "GET", path: DATABASE_PATH, operationId: "Databases_Get" },
  { method: "PATCH", path: DATABASE_PATH, operationId: "Databases_Update" },
  { method: "PUT", path: DATABASE_PATH, operationId: "Databases_CreateOrUpdate" },
  { method: "POST", path: `${DATABASE_PATH}/addPrincipals`, operationId: "Databases_AddPrincipals" },
  { method: "POST", path: `${DATABASE_PATH}/checkNameAvailability`, operationId: "DataConnections_CheckNameAvailability" },
  {
    method: "POST",
    path: `${DATABASE_PATH}/checkPrincipalAssignmentNameAvailability`,
    operationId: "DatabasePrincipalAssignments_CheckNameAvailability",
  },
  { method: "POST", path: `${DATABASE_PATH}/dataConnectionValidation`, operationId: "DataConnections_dataConnectionValidation" },
  { method: "GET", path: DATA_CONNECTIONS_PATH, operationId: "DataConnections_ListByDatabase" },
  { method: "DELETE", path: DATA_CONNECTION_PATH, operationId: "DataConnections_Delete" },
  { method: "GET", path: DATA_CONNECTION_PATH, operationId: "DataConnections_Get" },
  { method: "PATCH", path: DATA_CONNECTION_PATH, operationId: "DataConnections_Update" },
  { method: "PUT", path: DATA_CONNECTION_PATH, operationId: "DataConnections_CreateOrUpdate" },
  { method: "POST", path: `${DATABASE_PATH}/listPrincipals`, operationId: "Databases_ListPrincipals" },
  { method: "GET", path: DB_PRINCIPAL_ASSIGNMENTS_PATH, operationId: "DatabasePrincipalAssignments_List" },
  { method: "DELETE", path: DB_PRINCIPAL_ASSIGNMENT_PATH, operationId: "DatabasePrincipalAssignments_Delete" },
  { method: "GET", path: DB_PRINCIPAL_ASSIGNMENT_PATH, operationId: "DatabasePrincipalAssignments_Get" },
  { method: "PUT", path: DB_PRINCIPAL_ASSIGNMENT_PATH, operationId: "DatabasePrincipalAssignments_CreateOrUpdate" },
  { method: "POST", path: `${DATABASE_PATH}/removePrincipals`, operationId: "Databases_RemovePrincipals" },
  { method: "POST", path: `${CLUSTER_PATH}/detachFollowerDatabases`, operationId: "Clusters_DetachFollowerDatabases" },
  { method: "POST", path: `${CLUSTER_PATH}/diagnoseVirtualNetwork`, operationId: "Clusters_DiagnoseVirtualNetwork" },
  { method: "POST", path: `${CLUSTER_PATH}/listFollowerDatabases`, operationId: "Clusters_ListFollowerDatabases" },
  { method: "GET", path: CLUSTER_PRINCIPAL_ASSIGNMENTS_PATH, operationId: "ClusterPrincipalAssignments_List" },
  { method: "DELETE", path: CLUSTER_PRINCIPAL_ASSIGNMENT_PATH, operationId: "ClusterPrincipalAssignments_Delete" },
  { method: "GET", path: CLUSTER_PRINCIPAL_ASSIGNMENT_PATH, operationId: "ClusterPrincipalAssignments_Get" },
  { method: "PUT", path: CLUSTER_PRINCIPAL_ASSIGNMENT_PATH, operationId: "ClusterPrincipalAssignments_CreateOrUpdate" },
  { method: "GET", path: `${CLUSTER_PATH}/skus`, operationId: "Clusters_ListSkusByResource" },
  { method: "POST", path: `${CLUSTER_PATH}/start`, operationId: "Clusters_Start" },
  { method: "POST", path: `${CLUSTER_PATH}/stop`, operationId: "Clusters_Stop" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** ARM endpoint, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2019-11-09`. */
  apiVersion?: string;
  /** Bearer token (or a prefix such as `Bearer ` + token). */
  authToken?: string;
  /** Lazily resolved authorization header value. */
  getAuthHeader?: () => Promise<string | undefined> | string | undefined;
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

/** Common ARM tracking fields. */
export interface ArmResource {
  id?: string;
  name?: string;
  type?: string;
}

/** A REST API operation. */
export interface Operation {
  name?: string;
  display?: JsonObject;
  origin?: string;
  properties?: JsonObject;
}

/** Result of `Operations_List`. */
export interface OperationListResult {
  value?: readonly Operation[];
  nextLink?: string;
}

/** An error response from Kusto. */
export interface CloudErrorBody {
  code?: string;
  message?: string;
  target?: string;
  details?: readonly CloudErrorBody[];
}

/** Top level ARM error envelope. */
export interface CloudError {
  error?: CloudErrorBody;
}

/** Azure SKU definition. */
export interface AzureSku {
  name: string;
  tier: string;
  capacity?: number;
}

/** Cluster runtime properties. */
export interface ClusterProperties {
  state?: string;
  stateReason?: string;
  provisioningState?: string;
  uri?: string;
  dataIngestionUri?: string;
  enableStreamingIngest?: boolean;
  enableDiskEncryption?: boolean;
  keyVaultProperties?: JsonObject;
  optimizedAutoscale?: JsonObject;
  trustedExternalTenants?: readonly JsonObject[];
  virtualNetworkConfiguration?: JsonObject;
}

/** Managed identity of a cluster. */
export interface Identity {
  type: string;
  principalId?: string;
  tenantId?: string;
  userAssignedIdentities?: JsonObject;
}

/** A Kusto cluster. */
export interface Cluster extends ArmResource {
  location?: string;
  tags?: Record<string, string>;
  sku?: AzureSku;
  properties?: ClusterProperties;
  identity?: Identity;
  zones?: readonly string[];
}

/** Result of `Clusters_List` and `Clusters_ListByResourceGroup`. */
export interface ClusterListResult {
  value?: readonly Cluster[];
}

/** Patch payload for a cluster. */
export interface ClusterUpdate extends ArmResource {
  location?: string;
  tags?: Record<string, string>;
  sku?: AzureSku;
  properties?: ClusterProperties;
  identity?: Identity;
}

/** Result of a name availability check. */
export interface CheckNameResult {
  name?: string;
  nameAvailable?: boolean;
  message?: string;
  reason?: string;
}

/** Kusto SKU description. */
export interface SkuDescription {
  name?: string;
  tier?: string;
  locations?: readonly string[];
  resourceType?: string;
  locationInfo?: readonly JsonObject[];
  restrictions?: readonly JsonObject[];
}

/** Result of `Clusters_ListSkus`. */
export interface SkuDescriptionList {
  value?: readonly SkuDescription[];
}

/** An attached database configuration. */
export interface AttachedDatabaseConfiguration extends ArmResource {
  location?: string;
  properties?: JsonObject;
}

/** Result of `AttachedDatabaseConfigurations_ListByCluster`. */
export interface AttachedDatabaseConfigurationListResult {
  value?: readonly AttachedDatabaseConfiguration[];
}

/** A Kusto database. */
export interface Database extends ArmResource {
  location?: string;
  kind?: string;
  properties?: JsonObject;
}

/** Result of `Databases_ListByCluster`. */
export interface DatabaseListResult {
  value?: readonly Database[];
}

/** A database principal. */
export interface DatabasePrincipal {
  name: string;
  role: string;
  type: string;
  appId?: string;
  email?: string;
  fqn?: string;
  tenantName?: string;
}

/** Principal list payload/result. */
export interface DatabasePrincipalList {
  value?: readonly DatabasePrincipal[];
}

/** A data connection. */
export interface DataConnection extends ArmResource {
  location?: string;
  kind: string;
  properties?: JsonObject;
}

/** Result of `DataConnections_ListByDatabase`. */
export interface DataConnectionListResult {
  value?: readonly DataConnection[];
}

/** A single data connection validation error. */
export interface DataConnectionValidationResult {
  errorMessage?: string;
}

/** Result of `DataConnections_dataConnectionValidation`. */
export interface DataConnectionValidationListResult {
  value?: readonly DataConnectionValidationResult[];
}

/** A cluster principal assignment. */
export interface ClusterPrincipalAssignment extends ArmResource {
  properties?: JsonObject;
}

/** Result of `ClusterPrincipalAssignments_List`. */
export interface ClusterPrincipalAssignmentListResult {
  value?: readonly ClusterPrincipalAssignment[];
}

/** A database principal assignment. */
export interface DatabasePrincipalAssignment extends ArmResource {
  properties?: JsonObject;
}

/** Result of `DatabasePrincipalAssignments_List`. */
export interface DatabasePrincipalAssignmentListResult {
  value?: readonly DatabasePrincipalAssignment[];
}

/** A follower database request/definition. */
export interface FollowerDatabaseDefinition {
  clusterResourceId: string;
  attachedDatabaseConfigurationName: string;
  databaseName?: string;
}

/** Result of `Clusters_ListFollowerDatabases`. */
export interface FollowerDatabaseListResult {
  value?: readonly FollowerDatabaseDefinition[];
}

/** Result of `Clusters_DiagnoseVirtualNetwork`. */
export interface DiagnoseVirtualNetworkResult {
  findings?: readonly string[];
}

/** Available SKU for an existing resource. */
export interface AzureResourceSku {
  resourceType?: string;
  sku?: AzureSku;
  capacity?: JsonObject;
}

/** Result of `Clusters_ListSkusByResource`. */
export interface ListResourceSkusResult {
  value?: readonly AzureResourceSku[];
}

/** Parameters addressing a subscription. */
export interface SubscriptionScope extends RequestOptions {
  subscriptionId: string;
}

/** Parameters addressing a resource group. */
export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

/** Parameters addressing a cluster. */
export interface ClusterScope extends ResourceGroupScope {
  clusterName: string;
}

/** Parameters addressing an attached database configuration. */
export interface AttachedDatabaseConfigurationScope extends ClusterScope {
  attachedDatabaseConfigurationName: string;
}

/** Parameters addressing a database. */
export interface DatabaseScope extends ClusterScope {
  databaseName: string;
}

/** Parameters addressing a data connection. */
export interface DataConnectionScope extends DatabaseScope {
  dataConnectionName: string;
}

/** Parameters addressing a cluster principal assignment. */
export interface ClusterPrincipalAssignmentScope extends ClusterScope {
  principalAssignmentName: string;
}

/** Parameters addressing a database principal assignment. */
export interface DatabasePrincipalAssignmentScope extends DatabaseScope {
  principalAssignmentName: string;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-11-09";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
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
 * Typed client for the Azure Kusto Management API.
 *
 * @example
 * const client = new OrchidClient({ authToken: process.env.AZURE_TOKEN });
 * const clusters = await client.clustersList({ subscriptionId: "00000000-0000-0000-0000-000000000000" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly authToken: string | undefined;
  private readonly getAuthHeader: ClientOptions["getAuthHeader"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.authToken = options.authToken;
    this.getAuthHeader = options.getAuthHeader;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(pathTemplate: string, pathParams: Record<string, string | number | boolean> = {}): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    return url;
  }

  /** `GET /providers/Microsoft.Kusto/operations` */
  operationsList(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", "/providers/Microsoft.Kusto/operations", {}, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Kusto/clusters` */
  clustersList(params: SubscriptionScope): Promise<ClusterListResult> {
    return this.request<ClusterListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Kusto/clusters",
      { subscriptionId: params.subscriptionId },
      undefined,
      params
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Kusto/locations/{location}/checkNameAvailability` */
  clustersCheckNameAvailability(
    params: SubscriptionScope & { location: string; body: JsonObject }
  ): Promise<CheckNameResult> {
    return this.request<CheckNameResult>(
      "POST",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Kusto/locations/{location}/checkNameAvailability",
      { subscriptionId: params.subscriptionId, location: params.location },
      params.body,
      params
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Kusto/skus` */
  clustersListSkus(params: SubscriptionScope): Promise<SkuDescriptionList> {
    return this.request<SkuDescriptionList>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Kusto/skus",
      { subscriptionId: params.subscriptionId },
      undefined,
      params
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters` */
  clustersListByResourceGroup(params: ResourceGroupScope): Promise<ClusterListResult> {
    return this.request<ClusterListResult>("GET", CLUSTERS_PATH, this.scopePath(params), undefined, params);
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}` */
  clustersDelete(params: ClusterScope): Promise<void> {
    return this.request<void>("DELETE", CLUSTER_PATH, this.scopePath(params), undefined, params);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}` */
  clustersGet(params: ClusterScope): Promise<Cluster> {
    return this.request<Cluster>("GET", CLUSTER_PATH, this.scopePath(params), undefined, params);
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}` */
  clustersUpdate(params: ClusterScope & { body: ClusterUpdate }): Promise<Cluster> {
    return this.request<Cluster>("PATCH", CLUSTER_PATH, this.scopePath(params), params.body, params);
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}` */
  clustersCreateOrUpdate(params: ClusterScope & { body: Cluster }): Promise<Cluster> {
    return this.request<Cluster>("PUT", CLUSTER_PATH, this.scopePath(params), params.body, params);
  }

  /** `GET .../clusters/{clusterName}/attachedDatabaseConfigurations` */
  attachedDatabaseConfigurationsListByCluster(
    params: ClusterScope
  ): Promise<AttachedDatabaseConfigurationListResult> {
    return this.request<AttachedDatabaseConfigurationListResult>(
      "GET",
      ATTACHED_CONFIGS_PATH,
      this.scopePath(params),
      undefined,
      params
    );
  }

  /** `DELETE .../attachedDatabaseConfigurations/{attachedDatabaseConfigurationName}` */
  attachedDatabaseConfigurationsDelete(params: AttachedDatabaseConfigurationScope): Promise<void> {
    return this.request<void>("DELETE", ATTACHED_CONFIG_PATH, this.scopePath(params), undefined, params);
  }

  /** `GET .../attachedDatabaseConfigurations/{attachedDatabaseConfigurationName}` */
  attachedDatabaseConfigurationsGet(params: AttachedDatabaseConfigurationScope): Promise<AttachedDatabaseConfiguration> {
    return this.request<AttachedDatabaseConfiguration>(
      "GET",
      ATTACHED_CONFIG_PATH,
      this.scopePath(params),
      undefined,
      params
    );
  }

  /** `PUT .../attachedDatabaseConfigurations/{attachedDatabaseConfigurationName}` */
  attachedDatabaseConfigurationsCreateOrUpdate(
    params: AttachedDatabaseConfigurationScope & { body: AttachedDatabaseConfiguration }
  ): Promise<AttachedDatabaseConfiguration> {
    return this.request<AttachedDatabaseConfiguration>(
      "PUT",
      ATTACHED_CONFIG_PATH,
      this.scopePath(params),
      params.body,
      params
    );
  }

  /** `POST .../clusters/{clusterName}/checkNameAvailability` */
  databasesCheckNameAvailability(params: ClusterScope & { body: JsonObject }): Promise<CheckNameResult> {
    return this.request<CheckNameResult>(
      "POST",
      `${CLUSTER_PATH}/checkNameAvailability`,
      this.scopePath(params),
      params.body,
      params
    );
  }

  /** `POST .../clusters/{clusterName}/checkPrincipalAssignmentNameAvailability` */
  clusterPrincipalAssignmentsCheckNameAvailability(
    params: ClusterScope & { body: JsonObject }
  ): Promise<CheckNameResult> {
    return this.request<CheckNameResult>(
      "POST",
      `${CLUSTER_PATH}/checkPrincipalAssignmentNameAvailability`,
      this.scopePath(params),
      params.body,
      params
    );
  }

  /** `GET .../clusters/{clusterName}/databases` */
  databasesListByCluster(params: ClusterScope): Promise<DatabaseListResult> {
    return this.request<DatabaseListResult>("GET", DATABASES_PATH, this.scopePath(params), undefined, params);
  }

  /** `DELETE .../clusters/{clusterName}/databases/{databaseName}` */
  databasesDelete(params: DatabaseScope): Promise<void> {
    return this.request<void>("DELETE", DATABASE_PATH, this.scopePath(params), undefined, params);
  }

  /** `GET .../clusters/{clusterName}/databases/{databaseName}` */
  databasesGet(params: DatabaseScope): Promise<Database> {
    return this.request<Database>("GET", DATABASE_PATH, this.scopePath(params), undefined, params);
  }

  /** `PATCH .../clusters/{clusterName}/databases/{databaseName}` */
  databasesUpdate(params: DatabaseScope & { body: Database }): Promise<Database> {
    return this.request<Database>("PATCH", DATABASE_PATH, this.scopePath(params), params.body, params);
  }

  /** `PUT .../clusters/{clusterName}/databases/{databaseName}` */
  databasesCreateOrUpdate(params: DatabaseScope & { body: Database }): Promise<Database> {
    return this.request<Database>("PUT", DATABASE_PATH, this.scopePath(params), params.body, params);
  }

  /** `POST .../databases/{databaseName}/addPrincipals` */
  databasesAddPrincipals(params: DatabaseScope & { body: DatabasePrincipalList }): Promise<DatabasePrincipalList> {
    return this.request<DatabasePrincipalList>(
      "POST",
      `${DATABASE_PATH}/addPrincipals`,
      this.scopePath(params),
      params.body,
      params
    );
  }

  /** `POST .../databases/{databaseName}/checkNameAvailability` */
  dataConnectionsCheckNameAvailability(params: DatabaseScope & { body: JsonObject }): Promise<CheckNameResult> {
    return this.request<CheckNameResult>(
      "POST",
      `${DATABASE_PATH}/checkNameAvailability`,
      this.scopePath(params),
      params.body,
      params
    );
  }

  /** `POST .../databases/{databaseName}/checkPrincipalAssignmentNameAvailability` */
  databasePrincipalAssignmentsCheckNameAvailability(
    params: DatabaseScope & { body: JsonObject }
  ): Promise<CheckNameResult> {
    return this.request<CheckNameResult>(
      "POST",
      `${DATABASE_PATH}/checkPrincipalAssignmentNameAvailability`,
      this.scopePath(params),
      params.body,
      params
    );
  }

  /** `POST .../databases/{databaseName}/dataConnectionValidation` */
  dataConnectionsDataConnectionValidation(
    params: DatabaseScope & { body: JsonObject }
  ): Promise<DataConnectionValidationListResult> {
    return this.request<DataConnectionValidationListResult>(
      "POST",
      `${DATABASE_PATH}/dataConnectionValidation`,
      this.scopePath(params),
      params.body,
      params
    );
  }

  /** `GET .../databases/{databaseName}/dataConnections` */
  dataConnectionsListByDatabase(params: DatabaseScope): Promise<DataConnectionListResult> {
    return this.request<DataConnectionListResult>(
      "GET",
      DATA_CONNECTIONS_PATH,
      this.scopePath(params),
      undefined,
      params
    );
  }

  /** `DELETE .../dataConnections/{dataConnectionName}` */
  dataConnectionsDelete(params: DataConnectionScope): Promise<void> {
    return this.request<void>("DELETE", DATA_CONNECTION_PATH, this.scopePath(params), undefined, params);
  }

  /** `GET .../dataConnections/{dataConnectionName}` */
  dataConnectionsGet(params: DataConnectionScope): Promise<DataConnection> {
    return this.request<DataConnection>("GET", DATA_CONNECTION_PATH, this.scopePath(params), undefined, params);
  }

  /** `PATCH .../dataConnections/{dataConnectionName}` */
  dataConnectionsUpdate(params: DataConnectionScope & { body: DataConnection }): Promise<DataConnection> {
    return this.request<DataConnection>(
      "PATCH",
      DATA_CONNECTION_PATH,
      this.scopePath(params),
      params.body,
      params
    );
  }

  /** `PUT .../dataConnections/{dataConnectionName}` */
  dataConnectionsCreateOrUpdate(params: DataConnectionScope & { body: DataConnection }): Promise<DataConnection> {
    return this.request<DataConnection>("PUT", DATA_CONNECTION_PATH, this.scopePath(params), params.body, params);
  }

  /** `POST .../databases/{databaseName}/listPrincipals` */
  databasesListPrincipals(params: DatabaseScope): Promise<DatabasePrincipalList> {
    return this.request<DatabasePrincipalList>(
      "POST",
      `${DATABASE_PATH}/listPrincipals`,
      this.scopePath(params),
      undefined,
      params
    );
  }

  /** `GET .../databases/{databaseName}/principalAssignments` */
  databasePrincipalAssignmentsList(params: DatabaseScope): Promise<DatabasePrincipalAssignmentListResult> {
    return this.request<DatabasePrincipalAssignmentListResult>(
      "GET",
      DB_PRINCIPAL_ASSIGNMENTS_PATH,
      this.scopePath(params),
      undefined,
      params
    );
  }

  /** `DELETE .../principalAssignments/{principalAssignmentName}` */
  databasePrincipalAssignmentsDelete(params: DatabasePrincipalAssignmentScope): Promise<void> {
    return this.request<void>("DELETE", DB_PRINCIPAL_ASSIGNMENT_PATH, this.scopePath(params), undefined, params);
  }

  /** `GET .../principalAssignments/{principalAssignmentName}` */
  databasePrincipalAssignmentsGet(params: DatabasePrincipalAssignmentScope): Promise<DatabasePrincipalAssignment> {
    return this.request<DatabasePrincipalAssignment>(
      "GET",
      DB_PRINCIPAL_ASSIGNMENT_PATH,
      this.scopePath(params),
      undefined,
      params
    );
  }

  /** `PUT .../principalAssignments/{principalAssignmentName}` */
  databasePrincipalAssignmentsCreateOrUpdate(
    params: DatabasePrincipalAssignmentScope & { body: DatabasePrincipalAssignment }
  ): Promise<DatabasePrincipalAssignment> {
    return this.request<DatabasePrincipalAssignment>(
      "PUT",
      DB_PRINCIPAL_ASSIGNMENT_PATH,
      this.scopePath(params),
      params.body,
      params
    );
  }

  /** `POST .../databases/{databaseName}/removePrincipals` */
  databasesRemovePrincipals(params: DatabaseScope & { body: DatabasePrincipalList }): Promise<DatabasePrincipalList> {
    return this.request<DatabasePrincipalList>(
      "POST",
      `${DATABASE_PATH}/removePrincipals`,
      this.scopePath(params),
      params.body,
      params
    );
  }

  /** `POST .../clusters/{clusterName}/detachFollowerDatabases` */
  clustersDetachFollowerDatabases(params: ClusterScope & { body: FollowerDatabaseDefinition }): Promise<void> {
    return this.request<void>(
      "POST",
      `${CLUSTER_PATH}/detachFollowerDatabases`,
      this.scopePath(params),
      params.body,
      params
    );
  }

  /** `POST .../clusters/{clusterName}/diagnoseVirtualNetwork` */
  clustersDiagnoseVirtualNetwork(params: ClusterScope): Promise<DiagnoseVirtualNetworkResult> {
    return this.request<DiagnoseVirtualNetworkResult>(
      "POST",
      `${CLUSTER_PATH}/diagnoseVirtualNetwork`,
      this.scopePath(params),
      undefined,
      params
    );
  }

  /** `POST .../clusters/{clusterName}/listFollowerDatabases` */
  clustersListFollowerDatabases(params: ClusterScope): Promise<FollowerDatabaseListResult> {
    return this.request<FollowerDatabaseListResult>(
      "POST",
      `${CLUSTER_PATH}/listFollowerDatabases`,
      this.scopePath(params),
      undefined,
      params
    );
  }

  /** `GET .../clusters/{clusterName}/principalAssignments` */
  clusterPrincipalAssignmentsList(params: ClusterScope): Promise<ClusterPrincipalAssignmentListResult> {
    return this.request<ClusterPrincipalAssignmentListResult>(
      "GET",
      CLUSTER_PRINCIPAL_ASSIGNMENTS_PATH,
      this.scopePath(params),
      undefined,
      params
    );
  }

  /** `DELETE .../principalAssignments/{principalAssignmentName}` */
  clusterPrincipalAssignmentsDelete(params: ClusterPrincipalAssignmentScope): Promise<void> {
    return this.request<void>("DELETE", CLUSTER_PRINCIPAL_ASSIGNMENT_PATH, this.scopePath(params), undefined, params);
  }

  /** `GET .../principalAssignments/{principalAssignmentName}` */
  clusterPrincipalAssignmentsGet(params: ClusterPrincipalAssignmentScope): Promise<ClusterPrincipalAssignment> {
    return this.request<ClusterPrincipalAssignment>(
      "GET",
      CLUSTER_PRINCIPAL_ASSIGNMENT_PATH,
      this.scopePath(params),
      undefined,
      params
    );
  }

  /** `PUT .../principalAssignments/{principalAssignmentName}` */
  clusterPrincipalAssignmentsCreateOrUpdate(
    params: ClusterPrincipalAssignmentScope & { body: ClusterPrincipalAssignment }
  ): Promise<ClusterPrincipalAssignment> {
    return this.request<ClusterPrincipalAssignment>(
      "PUT",
      CLUSTER_PRINCIPAL_ASSIGNMENT_PATH,
      this.scopePath(params),
      params.body,
      params
    );
  }

  /** `GET .../clusters/{clusterName}/skus` */
  clustersListSkusByResource(params: ClusterScope): Promise<ListResourceSkusResult> {
    return this.request<ListResourceSkusResult>(
      "GET",
      `${CLUSTER_PATH}/skus`,
      this.scopePath(params),
      undefined,
      params
    );
  }

  /** `POST .../clusters/{clusterName}/start` */
  clustersStart(params: ClusterScope): Promise<void> {
    return this.request<void>("POST", `${CLUSTER_PATH}/start`, this.scopePath(params), undefined, params);
  }

  /** `POST .../clusters/{clusterName}/stop` */
  clustersStop(params: ClusterScope): Promise<void> {
    return this.request<void>("POST", `${CLUSTER_PATH}/stop`, this.scopePath(params), undefined, params);
  }

  private scopePath(
    params: Partial<ClusterScope> & Partial<AttachedDatabaseConfigurationScope> & Partial<DataConnectionScope> &
      Partial<DatabasePrincipalAssignmentScope>
  ): Record<string, string | number | boolean> {
    const out: Record<string, string | number | boolean> = {};
    if (params.subscriptionId !== undefined) out["subscriptionId"] = params.subscriptionId;
    if (params.resourceGroupName !== undefined) out["resourceGroupName"] = params.resourceGroupName;
    if (params.clusterName !== undefined) out["clusterName"] = params.clusterName;
    if (params.attachedDatabaseConfigurationName !== undefined) {
      out["attachedDatabaseConfigurationName"] = params.attachedDatabaseConfigurationName;
    }
    if (params.databaseName !== undefined) out["databaseName"] = params.databaseName;
    if (params.dataConnectionName !== undefined) out["dataConnectionName"] = params.dataConnectionName;
    if (params.principalAssignmentName !== undefined) {
      out["principalAssignmentName"] = params.principalAssignmentName;
    }
    return out;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string | number | boolean>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams);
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
        const auth = this.getAuthHeader ? await this.getAuthHeader() : this.authToken;
        if (auth) {
          headers.set("Authorization", sanitizeHeaderValue(auth));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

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
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
