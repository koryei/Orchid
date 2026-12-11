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

const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const PROVIDER = `${RG}/providers/Microsoft.Kusto/clusters`;
const CLUSTER = `${PROVIDER}/{clusterName}`;
const DATABASES = `${CLUSTER}/databases`;
const DATABASE = `${DATABASES}/{databaseName}`;
const DATA_CONNECTIONS = `${DATABASE}/dataConnections`;
const DATA_CONNECTION = `${DATA_CONNECTIONS}/{dataConnectionName}`;
const DB_ASSIGNMENTS = `${DATABASE}/principalAssignments`;
const DB_ASSIGNMENT = `${DB_ASSIGNMENTS}/{principalAssignmentName}`;
const CLUSTER_ASSIGNMENTS = `${CLUSTER}/principalAssignments`;
const CLUSTER_ASSIGNMENT = `${CLUSTER_ASSIGNMENTS}/{principalAssignmentName}`;
const ATTACHED_CONFIGS = `${CLUSTER}/attachedDatabaseConfigurations`;
const ATTACHED_CONFIG = `${ATTACHED_CONFIGS}/{attachedDatabaseConfigurationName}`;
const OPERATIONS = "/providers/Microsoft.Kusto/operations";
const SUB_CLUSTERS = `${SUB}/providers/Microsoft.Kusto/clusters`;
const SUB_SKUS = `${SUB}/providers/Microsoft.Kusto/skus`;
const SUB_LOCATION_CHECK = `${SUB}/providers/Microsoft.Kusto/locations/{location}/checkNameAvailability`;

/** Compact route table: `[method, path template, operationId]`. */
type Route = readonly [method: string, path: string, operationId: string];

const ROUTES: readonly Route[] = [
  ["GET", OPERATIONS, "Operations_List"],
  ["GET", SUB_CLUSTERS, "Clusters_List"],
  ["POST", SUB_LOCATION_CHECK, "Clusters_CheckNameAvailability"],
  ["GET", SUB_SKUS, "Clusters_ListSkus"],
  ["GET", PROVIDER, "Clusters_ListByResourceGroup"],
  ["DELETE", CLUSTER, "Clusters_Delete"],
  ["GET", CLUSTER, "Clusters_Get"],
  ["PATCH", CLUSTER, "Clusters_Update"],
  ["PUT", CLUSTER, "Clusters_CreateOrUpdate"],
  ["GET", ATTACHED_CONFIGS, "AttachedDatabaseConfigurations_ListByCluster"],
  ["DELETE", ATTACHED_CONFIG, "AttachedDatabaseConfigurations_Delete"],
  ["GET", ATTACHED_CONFIG, "AttachedDatabaseConfigurations_Get"],
  ["PUT", ATTACHED_CONFIG, "AttachedDatabaseConfigurations_CreateOrUpdate"],
  ["POST", `${CLUSTER}/checkNameAvailability`, "Databases_CheckNameAvailability"],
  ["POST", `${CLUSTER}/checkPrincipalAssignmentNameAvailability`, "ClusterPrincipalAssignments_CheckNameAvailability"],
  ["GET", DATABASES, "Databases_ListByCluster"],
  ["DELETE", DATABASE, "Databases_Delete"],
  ["GET", DATABASE, "Databases_Get"],
  ["PATCH", DATABASE, "Databases_Update"],
  ["PUT", DATABASE, "Databases_CreateOrUpdate"],
  ["POST", `${DATABASE}/addPrincipals`, "Databases_AddPrincipals"],
  ["POST", `${DATABASE}/checkNameAvailability`, "DataConnections_CheckNameAvailability"],
  ["POST", `${DATABASE}/checkPrincipalAssignmentNameAvailability`, "DatabasePrincipalAssignments_CheckNameAvailability"],
  ["POST", `${DATABASE}/dataConnectionValidation`, "DataConnections_dataConnectionValidation"],
  ["GET", DATA_CONNECTIONS, "DataConnections_ListByDatabase"],
  ["DELETE", DATA_CONNECTION, "DataConnections_Delete"],
  ["GET", DATA_CONNECTION, "DataConnections_Get"],
  ["PATCH", DATA_CONNECTION, "DataConnections_Update"],
  ["PUT", DATA_CONNECTION, "DataConnections_CreateOrUpdate"],
  ["POST", `${DATABASE}/listPrincipals`, "Databases_ListPrincipals"],
  ["GET", DB_ASSIGNMENTS, "DatabasePrincipalAssignments_List"],
  ["DELETE", DB_ASSIGNMENT, "DatabasePrincipalAssignments_Delete"],
  ["GET", DB_ASSIGNMENT, "DatabasePrincipalAssignments_Get"],
  ["PUT", DB_ASSIGNMENT, "DatabasePrincipalAssignments_CreateOrUpdate"],
  ["POST", `${DATABASE}/removePrincipals`, "Databases_RemovePrincipals"],
  ["POST", `${CLUSTER}/detachFollowerDatabases`, "Clusters_DetachFollowerDatabases"],
  ["POST", `${CLUSTER}/diagnoseVirtualNetwork`, "Clusters_DiagnoseVirtualNetwork"],
  ["POST", `${CLUSTER}/listFollowerDatabases`, "Clusters_ListFollowerDatabases"],
  ["GET", CLUSTER_ASSIGNMENTS, "ClusterPrincipalAssignments_List"],
  ["DELETE", CLUSTER_ASSIGNMENT, "ClusterPrincipalAssignments_Delete"],
  ["GET", CLUSTER_ASSIGNMENT, "ClusterPrincipalAssignments_Get"],
  ["PUT", CLUSTER_ASSIGNMENT, "ClusterPrincipalAssignments_CreateOrUpdate"],
  ["GET", `${CLUSTER}/skus`, "Clusters_ListSkusByResource"],
  ["POST", `${CLUSTER}/start`, "Clusters_Start"],
  ["POST", `${CLUSTER}/stop`, "Clusters_Stop"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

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

function headerValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function pathParam(value: string | number | boolean): string {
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

function isRetryable(status: number): boolean {
  return status === 429 || status === 502 || status === 503 || status === 504;
}

function abortError(): Error {
  return new Error("The operation was aborted.");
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
  buildUrl(template: string, params: object = {}): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const entries = params as Record<string, string | number | boolean | undefined>;
    const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = entries[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return pathParam(value);
    });
    const prefix = base.origin + base.pathname.replace(/\/+$/, "");
    const url = new URL(prefix + (resolved.startsWith("/") ? resolved : `/${resolved}`));
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    return url;
  }

  /** `GET /providers/Microsoft.Kusto/operations` */
  operationsList(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.call("GET", OPERATIONS, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Kusto/clusters` */
  clustersList(params: SubscriptionScope): Promise<ClusterListResult> {
    return this.call("GET", SUB_CLUSTERS, params);
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Kusto/locations/{location}/checkNameAvailability` */
  clustersCheckNameAvailability(
    params: SubscriptionScope & { location: string; body: JsonObject }
  ): Promise<CheckNameResult> {
    return this.call("POST", SUB_LOCATION_CHECK, params, params.body);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Kusto/skus` */
  clustersListSkus(params: SubscriptionScope): Promise<SkuDescriptionList> {
    return this.call("GET", SUB_SKUS, params);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters` */
  clustersListByResourceGroup(params: ResourceGroupScope): Promise<ClusterListResult> {
    return this.call("GET", PROVIDER, params);
  }

  /** `DELETE .../clusters/{clusterName}` */
  clustersDelete(params: ClusterScope): Promise<void> {
    return this.call("DELETE", CLUSTER, params);
  }

  /** `GET .../clusters/{clusterName}` */
  clustersGet(params: ClusterScope): Promise<Cluster> {
    return this.call("GET", CLUSTER, params);
  }

  /** `PATCH .../clusters/{clusterName}` */
  clustersUpdate(params: ClusterScope & { body: ClusterUpdate }): Promise<Cluster> {
    return this.call("PATCH", CLUSTER, params, params.body);
  }

  /** `PUT .../clusters/{clusterName}` */
  clustersCreateOrUpdate(params: ClusterScope & { body: Cluster }): Promise<Cluster> {
    return this.call("PUT", CLUSTER, params, params.body);
  }

  /** `GET .../clusters/{clusterName}/attachedDatabaseConfigurations` */
  attachedDatabaseConfigurationsListByCluster(params: ClusterScope): Promise<AttachedDatabaseConfigurationListResult> {
    return this.call("GET", ATTACHED_CONFIGS, params);
  }

  /** `DELETE .../attachedDatabaseConfigurations/{attachedDatabaseConfigurationName}` */
  attachedDatabaseConfigurationsDelete(params: AttachedDatabaseConfigurationScope): Promise<void> {
    return this.call("DELETE", ATTACHED_CONFIG, params);
  }

  /** `GET .../attachedDatabaseConfigurations/{attachedDatabaseConfigurationName}` */
  attachedDatabaseConfigurationsGet(params: AttachedDatabaseConfigurationScope): Promise<AttachedDatabaseConfiguration> {
    return this.call("GET", ATTACHED_CONFIG, params);
  }

  /** `PUT .../attachedDatabaseConfigurations/{attachedDatabaseConfigurationName}` */
  attachedDatabaseConfigurationsCreateOrUpdate(
    params: AttachedDatabaseConfigurationScope & { body: AttachedDatabaseConfiguration }
  ): Promise<AttachedDatabaseConfiguration> {
    return this.call("PUT", ATTACHED_CONFIG, params, params.body);
  }

  /** `POST .../clusters/{clusterName}/checkNameAvailability` */
  databasesCheckNameAvailability(params: ClusterScope & { body: JsonObject }): Promise<CheckNameResult> {
    return this.call("POST", `${CLUSTER}/checkNameAvailability`, params, params.body);
  }

  /** `POST .../clusters/{clusterName}/checkPrincipalAssignmentNameAvailability` */
  clusterPrincipalAssignmentsCheckNameAvailability(
    params: ClusterScope & { body: JsonObject }
  ): Promise<CheckNameResult> {
    return this.call("POST", `${CLUSTER}/checkPrincipalAssignmentNameAvailability`, params, params.body);
  }

  /** `GET .../clusters/{clusterName}/databases` */
  databasesListByCluster(params: ClusterScope): Promise<DatabaseListResult> {
    return this.call("GET", DATABASES, params);
  }

  /** `DELETE .../databases/{databaseName}` */
  databasesDelete(params: DatabaseScope): Promise<void> {
    return this.call("DELETE", DATABASE, params);
  }

  /** `GET .../databases/{databaseName}` */
  databasesGet(params: DatabaseScope): Promise<Database> {
    return this.call("GET", DATABASE, params);
  }

  /** `PATCH .../databases/{databaseName}` */
  databasesUpdate(params: DatabaseScope & { body: Database }): Promise<Database> {
    return this.call("PATCH", DATABASE, params, params.body);
  }

  /** `PUT .../databases/{databaseName}` */
  databasesCreateOrUpdate(params: DatabaseScope & { body: Database }): Promise<Database> {
    return this.call("PUT", DATABASE, params, params.body);
  }

  /** `POST .../databases/{databaseName}/addPrincipals` */
  databasesAddPrincipals(params: DatabaseScope & { body: DatabasePrincipalList }): Promise<DatabasePrincipalList> {
    return this.call("POST", `${DATABASE}/addPrincipals`, params, params.body);
  }

  /** `POST .../databases/{databaseName}/checkNameAvailability` */
  dataConnectionsCheckNameAvailability(params: DatabaseScope & { body: JsonObject }): Promise<CheckNameResult> {
    return this.call("POST", `${DATABASE}/checkNameAvailability`, params, params.body);
  }

  /** `POST .../databases/{databaseName}/checkPrincipalAssignmentNameAvailability` */
  databasePrincipalAssignmentsCheckNameAvailability(
    params: DatabaseScope & { body: JsonObject }
  ): Promise<CheckNameResult> {
    return this.call("POST", `${DATABASE}/checkPrincipalAssignmentNameAvailability`, params, params.body);
  }

  /** `POST .../databases/{databaseName}/dataConnectionValidation` */
  dataConnectionsDataConnectionValidation(
    params: DatabaseScope & { body: JsonObject }
  ): Promise<DataConnectionValidationListResult> {
    return this.call("POST", `${DATABASE}/dataConnectionValidation`, params, params.body);
  }

  /** `GET .../databases/{databaseName}/dataConnections` */
  dataConnectionsListByDatabase(params: DatabaseScope): Promise<DataConnectionListResult> {
    return this.call("GET", DATA_CONNECTIONS, params);
  }

  /** `DELETE .../dataConnections/{dataConnectionName}` */
  dataConnectionsDelete(params: DataConnectionScope): Promise<void> {
    return this.call("DELETE", DATA_CONNECTION, params);
  }

  /** `GET .../dataConnections/{dataConnectionName}` */
  dataConnectionsGet(params: DataConnectionScope): Promise<DataConnection> {
    return this.call("GET", DATA_CONNECTION, params);
  }

  /** `PATCH .../dataConnections/{dataConnectionName}` */
  dataConnectionsUpdate(params: DataConnectionScope & { body: DataConnection }): Promise<DataConnection> {
    return this.call("PATCH", DATA_CONNECTION, params, params.body);
  }

  /** `PUT .../dataConnections/{dataConnectionName}` */
  dataConnectionsCreateOrUpdate(params: DataConnectionScope & { body: DataConnection }): Promise<DataConnection> {
    return this.call("PUT", DATA_CONNECTION, params, params.body);
  }

  /** `POST .../databases/{databaseName}/listPrincipals` */
  databasesListPrincipals(params: DatabaseScope): Promise<DatabasePrincipalList> {
    return this.call("POST", `${DATABASE}/listPrincipals`, params);
  }

  /** `GET .../databases/{databaseName}/principalAssignments` */
  databasePrincipalAssignmentsList(params: DatabaseScope): Promise<DatabasePrincipalAssignmentListResult> {
    return this.call("GET", DB_ASSIGNMENTS, params);
  }

  /** `DELETE .../principalAssignments/{principalAssignmentName}` */
  databasePrincipalAssignmentsDelete(params: DatabasePrincipalAssignmentScope): Promise<void> {
    return this.call("DELETE", DB_ASSIGNMENT, params);
  }

  /** `GET .../principalAssignments/{principalAssignmentName}` */
  databasePrincipalAssignmentsGet(params: DatabasePrincipalAssignmentScope): Promise<DatabasePrincipalAssignment> {
    return this.call("GET", DB_ASSIGNMENT, params);
  }

  /** `PUT .../principalAssignments/{principalAssignmentName}` */
  databasePrincipalAssignmentsCreateOrUpdate(
    params: DatabasePrincipalAssignmentScope & { body: DatabasePrincipalAssignment }
  ): Promise<DatabasePrincipalAssignment> {
    return this.call("PUT", DB_ASSIGNMENT, params, params.body);
  }

  /** `POST .../databases/{databaseName}/removePrincipals` */
  databasesRemovePrincipals(params: DatabaseScope & { body: DatabasePrincipalList }): Promise<DatabasePrincipalList> {
    return this.call("POST", `${DATABASE}/removePrincipals`, params, params.body);
  }

  /** `POST .../clusters/{clusterName}/detachFollowerDatabases` */
  clustersDetachFollowerDatabases(params: ClusterScope & { body: FollowerDatabaseDefinition }): Promise<void> {
    return this.call("POST", `${CLUSTER}/detachFollowerDatabases`, params, params.body);
  }

  /** `POST .../clusters/{clusterName}/diagnoseVirtualNetwork` */
  clustersDiagnoseVirtualNetwork(params: ClusterScope): Promise<DiagnoseVirtualNetworkResult> {
    return this.call("POST", `${CLUSTER}/diagnoseVirtualNetwork`, params);
  }

  /** `POST .../clusters/{clusterName}/listFollowerDatabases` */
  clustersListFollowerDatabases(params: ClusterScope): Promise<FollowerDatabaseListResult> {
    return this.call("POST", `${CLUSTER}/listFollowerDatabases`, params);
  }

  /** `GET .../clusters/{clusterName}/principalAssignments` */
  clusterPrincipalAssignmentsList(params: ClusterScope): Promise<ClusterPrincipalAssignmentListResult> {
    return this.call("GET", CLUSTER_ASSIGNMENTS, params);
  }

  /** `DELETE .../principalAssignments/{principalAssignmentName}` */
  clusterPrincipalAssignmentsDelete(params: ClusterPrincipalAssignmentScope): Promise<void> {
    return this.call("DELETE", CLUSTER_ASSIGNMENT, params);
  }

  /** `GET .../principalAssignments/{principalAssignmentName}` */
  clusterPrincipalAssignmentsGet(params: ClusterPrincipalAssignmentScope): Promise<ClusterPrincipalAssignment> {
    return this.call("GET", CLUSTER_ASSIGNMENT, params);
  }

  /** `PUT .../principalAssignments/{principalAssignmentName}` */
  clusterPrincipalAssignmentsCreateOrUpdate(
    params: ClusterPrincipalAssignmentScope & { body: ClusterPrincipalAssignment }
  ): Promise<ClusterPrincipalAssignment> {
    return this.call("PUT", CLUSTER_ASSIGNMENT, params, params.body);
  }

  /** `GET .../clusters/{clusterName}/skus` */
  clustersListSkusByResource(params: ClusterScope): Promise<ListResourceSkusResult> {
    return this.call("GET", `${CLUSTER}/skus`, params);
  }

  /** `POST .../clusters/{clusterName}/start` */
  clustersStart(params: ClusterScope): Promise<void> {
    return this.call("POST", `${CLUSTER}/start`, params);
  }

  /** `POST .../clusters/{clusterName}/stop` */
  clustersStop(params: ClusterScope): Promise<void> {
    return this.call("POST", `${CLUSTER}/stop`, params);
  }

  private call<T>(method: string, template: string, params: RequestOptions, body?: unknown): Promise<T> {
    return this.request<T>(method, template, params, body, params);
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: object,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(template, pathParams);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (options.signal?.aborted) {
        throw abortError();
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, headerValue(value));
        }
        headers.set("Accept", "application/json");
        const auth = this.getAuthHeader ? await this.getAuthHeader() : this.authToken;
        if (auth) {
          headers.set("Authorization", headerValue(auth));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        let parsed: unknown = text;
        if (text.length === 0) {
          parsed = undefined;
        } else {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError("Malformed JSON response", 200, text);
            }
          }
        }

        if (response.ok) {
          return parsed as T;
        }
        if (isRetryable(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * (attempt + 1);
          await sleep(delay);
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (options.signal?.aborted) {
          throw error;
        }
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
    throw new Error(`Request failed: ${method} ${template}`);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
