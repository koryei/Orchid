/**
 * Zero-dependency TypeScript SDK for the Azure Kusto Management API
 * (`Microsoft.Kusto` 2019-09-07, `KustoManagementClient`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}";
const CLUSTER_COLLECTION = `${SUBSCRIPTION_PATH}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters`;
const CLUSTER_PATH = `${CLUSTER_COLLECTION}/{clusterName}`;
const DATABASE_PATH = `${CLUSTER_PATH}/databases/{databaseName}`;
const DATA_CONNECTION_PATH = `${DATABASE_PATH}/dataConnections/{dataConnectionName}`;
const ATTACHED_DATABASE_CONFIGURATION_PATH = `${CLUSTER_PATH}/attachedDatabaseConfigurations/{attachedDatabaseConfigurationName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.Kusto/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: `${SUBSCRIPTION_PATH}/providers/Microsoft.Kusto/clusters`,
    operationId: "Clusters_List",
  },
  {
    method: "POST",
    path: `${SUBSCRIPTION_PATH}/providers/Microsoft.Kusto/locations/{location}/checkNameAvailability`,
    operationId: "Clusters_CheckNameAvailability",
  },
  {
    method: "GET",
    path: `${SUBSCRIPTION_PATH}/providers/Microsoft.Kusto/skus`,
    operationId: "Clusters_ListSkus",
  },
  {
    method: "GET",
    path: CLUSTER_COLLECTION,
    operationId: "Clusters_ListByResourceGroup",
  },
  { method: "DELETE", path: CLUSTER_PATH, operationId: "Clusters_Delete" },
  { method: "GET", path: CLUSTER_PATH, operationId: "Clusters_Get" },
  { method: "PATCH", path: CLUSTER_PATH, operationId: "Clusters_Update" },
  { method: "PUT", path: CLUSTER_PATH, operationId: "Clusters_CreateOrUpdate" },
  {
    method: "GET",
    path: `${CLUSTER_PATH}/attachedDatabaseConfigurations`,
    operationId: "AttachedDatabaseConfigurations_ListByCluster",
  },
  {
    method: "DELETE",
    path: ATTACHED_DATABASE_CONFIGURATION_PATH,
    operationId: "AttachedDatabaseConfigurations_Delete",
  },
  {
    method: "GET",
    path: ATTACHED_DATABASE_CONFIGURATION_PATH,
    operationId: "AttachedDatabaseConfigurations_Get",
  },
  {
    method: "PUT",
    path: ATTACHED_DATABASE_CONFIGURATION_PATH,
    operationId: "AttachedDatabaseConfigurations_CreateOrUpdate",
  },
  {
    method: "POST",
    path: `${CLUSTER_PATH}/checkNameAvailability`,
    operationId: "Databases_CheckNameAvailability",
  },
  { method: "GET", path: `${CLUSTER_PATH}/databases`, operationId: "Databases_ListByCluster" },
  { method: "DELETE", path: DATABASE_PATH, operationId: "Databases_Delete" },
  { method: "GET", path: DATABASE_PATH, operationId: "Databases_Get" },
  { method: "PATCH", path: DATABASE_PATH, operationId: "Databases_Update" },
  { method: "PUT", path: DATABASE_PATH, operationId: "Databases_CreateOrUpdate" },
  { method: "POST", path: `${DATABASE_PATH}/addPrincipals`, operationId: "Databases_AddPrincipals" },
  {
    method: "POST",
    path: `${DATABASE_PATH}/checkNameAvailability`,
    operationId: "DataConnections_CheckNameAvailability",
  },
  {
    method: "POST",
    path: `${DATABASE_PATH}/dataConnectionValidation`,
    operationId: "DataConnections_dataConnectionValidation",
  },
  {
    method: "GET",
    path: `${DATABASE_PATH}/dataConnections`,
    operationId: "DataConnections_ListByDatabase",
  },
  { method: "DELETE", path: DATA_CONNECTION_PATH, operationId: "DataConnections_Delete" },
  { method: "GET", path: DATA_CONNECTION_PATH, operationId: "DataConnections_Get" },
  { method: "PATCH", path: DATA_CONNECTION_PATH, operationId: "DataConnections_Update" },
  { method: "PUT", path: DATA_CONNECTION_PATH, operationId: "DataConnections_CreateOrUpdate" },
  { method: "POST", path: `${DATABASE_PATH}/listPrincipals`, operationId: "Databases_ListPrincipals" },
  { method: "POST", path: `${DATABASE_PATH}/removePrincipals`, operationId: "Databases_RemovePrincipals" },
  {
    method: "POST",
    path: `${CLUSTER_PATH}/detachFollowerDatabases`,
    operationId: "Clusters_DetachFollowerDatabases",
  },
  {
    method: "POST",
    path: `${CLUSTER_PATH}/listFollowerDatabases`,
    operationId: "Clusters_ListFollowerDatabases",
  },
  { method: "GET", path: `${CLUSTER_PATH}/skus`, operationId: "Clusters_ListSkusByResource" },
  { method: "POST", path: `${CLUSTER_PATH}/start`, operationId: "Clusters_Start" },
  { method: "POST", path: `${CLUSTER_PATH}/stop`, operationId: "Clusters_Stop" },
];

/** Provisioned state of a resource. */
export type ProvisioningState = "Running" | "Creating" | "Deleting" | "Succeeded" | "Failed" | "Moving";

/** Lifecycle state of a Kusto cluster. */
export type ClusterState =
  | "Creating"
  | "Unavailable"
  | "Running"
  | "Deleting"
  | "Deleted"
  | "Stopping"
  | "Stopped"
  | "Starting"
  | "Updating";

/** Pricing tier of an Azure SKU. */
export type AzureSkuTier = "Basic" | "Standard";

/** Known Azure SKU names accepted by the Kusto resource provider. */
export type AzureSkuName =
  | "Standard_DS13_v2+1TB_PS"
  | "Standard_DS13_v2+2TB_PS"
  | "Standard_DS14_v2+3TB_PS"
  | "Standard_DS14_v2+4TB_PS"
  | "Standard_D13_v2"
  | "Standard_D14_v2"
  | "Standard_L8s"
  | "Standard_L16s"
  | "Standard_D11_v2"
  | "Standard_D12_v2"
  | "Standard_L4s"
  | "Dev(No SLA)_Standard_D11_v2";

/** Default principals modification kind for attached databases. */
export type DefaultPrincipalsModificationKind = "Union" | "Replace" | "None";

/** Role granted to a database principal. */
export type DatabasePrincipalRole = "Admin" | "Ingestor" | "Monitor" | "User" | "UnrestrictedViewers" | "Viewer";

/** Kind of a database principal. */
export type DatabasePrincipalType = "App" | "Group" | "User";

/** Supported message data formats for ingestion. */
export type DataFormat =
  | "MULTIJSON"
  | "JSON"
  | "CSV"
  | "TSV"
  | "SCSV"
  | "SOHSV"
  | "PSV"
  | "TXT"
  | "RAW"
  | "SINGLEJSON"
  | "AVRO"
  | "TSVE";

/** Kind of a data connection endpoint. */
export type DataConnectionKind = "EventHub" | "EventGrid" | "IotHub";

/** Kind of a Kusto database. */
export type DatabaseKind = "ReadWrite" | "ReadOnlyFollowing";

/** Identity type attached to a cluster. */
export type IdentityType = "None" | "SystemAssigned";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Constructor options for {@link KustoClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Subscription id used to fill `{subscriptionId}` path parameters. */
  subscriptionId?: string;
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

/** An ARM tracked resource header. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** An ARM proxy resource header with a location. */
export interface ProxyResource extends Resource {
  readonly location?: string;
}

/** Azure SKU definition. */
export interface AzureSku {
  readonly name: AzureSkuName | string;
  readonly tier: AzureSkuTier;
  readonly capacity?: number;
}

/** Properties of a key vault key used for encryption. */
export interface KeyVaultProperties {
  readonly keyName: string;
  readonly keyVersion: string;
  readonly keyVaultUri: string;
}

/** Optimized autoscale definition. */
export interface OptimizedAutoscale {
  readonly version: number;
  readonly isEnabled: boolean;
  readonly minimum: number;
  readonly maximum: number;
}

/** Tenant id trusted by the cluster. */
export interface TrustedExternalTenant {
  readonly value?: string;
}

/** Virtual network definition. */
export interface VirtualNetworkConfiguration {
  readonly subnetId: string;
  readonly enginePublicIpId: string;
  readonly dataManagementPublicIpId: string;
}

/** Availability zones of a cluster. */
export type Zones = readonly string[];

/** Identity for the resource. */
export interface Identity {
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly type: IdentityType;
  readonly userAssignedIdentities?: Record<string, { readonly clientId?: string; readonly principalId?: string }>;
}

/** Kusto cluster properties. */
export interface ClusterProperties {
  readonly dataIngestionUri?: string;
  readonly enableDiskEncryption?: boolean;
  readonly enableStreamingIngest?: boolean;
  readonly keyVaultProperties?: KeyVaultProperties;
  readonly optimizedAutoscale?: OptimizedAutoscale;
  readonly provisioningState?: ProvisioningState;
  readonly state?: ClusterState;
  readonly trustedExternalTenants?: readonly TrustedExternalTenant[];
  readonly uri?: string;
  readonly virtualNetworkConfiguration?: VirtualNetworkConfiguration;
}

/** Class representing a Kusto cluster. */
export interface Cluster extends Resource {
  readonly location: string;
  readonly tags?: Record<string, string>;
  readonly sku: AzureSku;
  readonly identity?: Identity;
  readonly properties?: ClusterProperties;
  readonly zones?: Zones;
}

/** Class representing an update to a Kusto cluster. */
export interface ClusterUpdate extends Resource {
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly sku?: AzureSku;
  readonly identity?: Identity;
  readonly properties?: ClusterProperties;
}

/** The list Kusto clusters operation response. */
export interface ClusterListResult {
  readonly value?: readonly Cluster[];
}

/** Attached database configuration properties. */
export interface AttachedDatabaseConfigurationProperties {
  readonly attachedDatabaseNames?: readonly string[];
  readonly clusterResourceId: string;
  readonly databaseName: string;
  readonly defaultPrincipalsModificationKind: DefaultPrincipalsModificationKind;
  readonly provisioningState?: ProvisioningState;
}

/** Class representing an attached database configuration. */
export interface AttachedDatabaseConfiguration extends ProxyResource {
  readonly properties?: AttachedDatabaseConfigurationProperties;
}

/** The list attached database configurations operation response. */
export interface AttachedDatabaseConfigurationListResult {
  readonly value?: readonly AttachedDatabaseConfiguration[];
}

/** Database statistics. */
export interface DatabaseStatistics {
  readonly size?: number;
}

/** Properties of a read-write database. */
export interface ReadWriteDatabaseProperties {
  readonly hotCachePeriod?: string;
  readonly provisioningState?: ProvisioningState;
  readonly softDeletePeriod?: string;
  readonly statistics?: DatabaseStatistics;
}

/** Properties of a read-only following database. */
export interface ReadOnlyFollowingDatabaseProperties {
  readonly attachedDatabaseConfigurationName?: string;
  readonly hotCachePeriod?: string;
  readonly leaderClusterResourceId?: string;
  readonly principalsModificationKind?: DefaultPrincipalsModificationKind;
  readonly provisioningState?: ProvisioningState;
  readonly softDeletePeriod?: string;
  readonly statistics?: DatabaseStatistics;
}

/** Class representing a Kusto database. */
export interface Database extends ProxyResource {
  readonly kind?: DatabaseKind;
  readonly properties?: ReadWriteDatabaseProperties | ReadOnlyFollowingDatabaseProperties;
}

/** The list Kusto databases operation response. */
export interface DatabaseListResult {
  readonly value?: readonly Database[];
}

/** A database principal entity. */
export interface DatabasePrincipal {
  readonly appId?: string;
  readonly email?: string;
  readonly fqn?: string;
  readonly name: string;
  readonly role: DatabasePrincipalRole;
  readonly tenantName?: string;
  readonly type: DatabasePrincipalType;
}

/** Request payload for adding or removing database principals. */
export interface DatabasePrincipalListRequest {
  readonly value?: readonly DatabasePrincipal[];
}

/** Response payload for database principal operations. */
export interface DatabasePrincipalListResult {
  readonly value?: readonly DatabasePrincipal[];
}

/** Properties shared by every data connection. */
export interface DataConnectionProperties {
  readonly consumerGroup?: string;
  readonly dataFormat?: DataFormat;
  readonly eventHubResourceId?: string;
  readonly mappingRuleName?: string;
  readonly tableName?: string;
}

/** Event hub connection properties. */
export interface EventHubConnectionProperties extends DataConnectionProperties {
  readonly eventSystemProperties?: readonly string[];
}

/** Event grid connection properties. */
export interface EventGridConnectionProperties extends DataConnectionProperties {
  readonly storageAccountResourceId?: string;
}

/** Iot hub connection properties. */
export interface IotHubConnectionProperties extends DataConnectionProperties {
  readonly eventSystemProperties?: readonly string[];
  readonly iotHubResourceId?: string;
  readonly sharedAccessPolicyName?: string;
}

/** Class representing a data connection. */
export interface DataConnection extends ProxyResource {
  readonly kind: DataConnectionKind;
  readonly properties?: EventHubConnectionProperties | EventGridConnectionProperties | IotHubConnectionProperties;
}

/** The list Kusto data connections operation response. */
export interface DataConnectionListResult {
  readonly value?: readonly DataConnection[];
}

/** Data connection validation request. */
export interface DataConnectionValidation {
  readonly dataConnectionName?: string;
  readonly properties?: DataConnection;
}

/** Result of a data connection validation. */
export interface DataConnectionValidationResult {
  readonly errorMessage?: string;
}

/** The list Kusto data connection validation result. */
export interface DataConnectionValidationListResult {
  readonly value?: readonly DataConnectionValidationResult[];
}

/** Cluster name availability request body. */
export interface ClusterCheckNameRequest {
  readonly name: string;
  readonly type: "Microsoft.Kusto/clusters";
}

/** Database name availability request body. */
export interface CheckNameRequest {
  readonly name: string;
  readonly type: "Microsoft.Kusto/clusters/databases" | "Microsoft.Kusto/clusters/attachedDatabaseConfigurations";
}

/** Data connection name availability request body. */
export interface DataConnectionCheckNameRequest {
  readonly name: string;
  readonly type: "Microsoft.Kusto/clusters/databases/dataConnections";
}

/** The result returned from a check name availability request. */
export interface CheckNameResult {
  readonly message?: string;
  readonly name?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: "Invalid" | "AlreadyExists";
}

/** A follower database request. */
export interface FollowerDatabaseDefinition {
  readonly attachedDatabaseConfigurationName: string;
  readonly clusterResourceId: string;
  readonly databaseName?: string;
}

/** The list Kusto follower database operation response. */
export interface FollowerDatabaseListResult {
  readonly value?: readonly FollowerDatabaseDefinition[];
}

/** A REST API operation. */
export interface Operation {
  readonly display?: {
    readonly description?: string;
    readonly operation?: string;
    readonly provider?: string;
    readonly resource?: string;
  };
  readonly name?: string;
  readonly origin?: string;
  readonly properties?: Record<string, unknown>;
}

/** Result of the request to list REST API operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** Locations and zones information for a SKU. */
export interface SkuLocationInfoItem {
  readonly location: string;
  readonly zones?: readonly string[];
}

/** Kusto SKU description of a given resource type. */
export interface SkuDescription {
  readonly locationInfo?: readonly SkuLocationInfoItem[];
  readonly locations?: readonly string[];
  readonly name?: string;
  readonly resourceType?: string;
  readonly restrictions?: readonly Record<string, unknown>[];
  readonly tier?: string;
}

/** The list of SKU descriptions. */
export interface SkuDescriptionList {
  readonly value?: readonly SkuDescription[];
}

/** Azure capacity definition. */
export interface AzureCapacity {
  readonly default: number;
  readonly maximum: number;
  readonly minimum: number;
  readonly scaleType: "automatic" | "manual" | "none";
}

/** Azure resource SKU definition. */
export interface AzureResourceSku {
  readonly capacity?: AzureCapacity;
  readonly resourceType?: string;
  readonly sku?: AzureSku;
}

/** List of available SKUs for a Kusto cluster. */
export interface ListResourceSkusResult {
  readonly value?: readonly AzureResourceSku[];
}

/** An error response from Kusto. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly details?: readonly CloudErrorBody[];
  readonly message?: string;
  readonly target?: string;
}

/** An error response from Kusto. */
export interface CloudError {
  readonly error?: CloudErrorBody;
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
const DEFAULT_API_VERSION = "2019-09-07";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const MAX_DECODE_PASSES = 3;
const MAX_PAYLOAD_DEPTH = 32;
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "prototype", "constructor"]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Reject CRLF and control characters so headers cannot be split or injected. */
function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

/** Reject header names that are not RFC 7230 tokens. */
function sanitizeHeaderName(name: string): string {
  if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Decode percent-encoding repeatedly so double/triple encoded traversal is caught. */
function decodeRepeatedly(raw: string): string {
  let current = raw;
  for (let pass = 0; pass < MAX_DECODE_PASSES; pass += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return current;
    }
    if (next === current) {
      return current;
    }
    current = next;
  }
  return current;
}

/** Reject traversal, separators, encoded separators and control characters in path values. */
function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  const decoded = decodeRepeatedly(raw);
  for (const candidate of [raw, decoded]) {
    if (candidate.includes("..") || candidate.includes("/") || candidate.includes("\\")) {
      throw new Error("Unsafe path parameter");
    }
  }
  if (CONTROL_CHARS.test(decoded) || /%2f|%5c|%2e|%00/i.test(decoded)) {
    throw new Error("Unsafe path parameter");
  }
  return encodeURIComponent(raw);
}

/** Reject prototype-polluting keys and hostile nesting before a payload is serialized. */
function assertSafePayload(value: unknown, depth = 0): void {
  if (depth > MAX_PAYLOAD_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafePayload(item, depth + 1);
    }
    return;
  }
  const proto: unknown = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) {
    throw new Error("Unsupported payload object type");
  }
  for (const key of Object.keys(value)) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new Error("Prototype pollution key rejected");
    }
    assertSafePayload((value as Record<string, unknown>)[key], depth + 1);
  }
}

/** Remove a secret from any string that may end up in an error message or log. */
function redactSecret(text: string, secret: string | undefined): string {
  if (!secret || secret.length === 0) {
    return text;
  }
  return text.split(secret).join("[REDACTED]");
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
 * Typed client for the Azure Kusto Management API.
 *
 * @example
 * const client = new KustoClient({ accessToken, subscriptionId });
 * const clusters = await client.clustersList();
 */
export class KustoClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private inflightToken: Promise<string | undefined> | null = null;

  constructor(options: ClientOptions = {}) {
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
    if (base.username !== "" || base.password !== "") {
      throw new Error("Base URL must not contain credentials");
    }
    if (/[\\\s]/.test(this.baseUrl) || CONTROL_CHARS.test(this.baseUrl)) {
      throw new Error("Unsafe base URL");
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value =
        key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    if (/[?#\\]/.test(relative)) {
      throw new Error("Unsafe path template");
    }
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (!url.pathname.startsWith(basePath)) {
      throw new Error("URL path escaped base path (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error("Prototype pollution key rejected");
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.Kusto/operations` - list available operations. */
  async operationsList(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", "/providers/Microsoft.Kusto/operations", {}, undefined, options);
  }

  /** `GET .../Microsoft.Kusto/clusters` - list all clusters within a subscription. */
  async clustersList(options: RequestOptions = {}): Promise<ClusterListResult> {
    return this.request<ClusterListResult>(
      "GET",
      `${SUBSCRIPTION_PATH}/providers/Microsoft.Kusto/clusters`,
      {},
      undefined,
      options
    );
  }

  /** `POST .../locations/{location}/checkNameAvailability` - check cluster name availability. */
  async clustersCheckNameAvailability(
    location: string,
    body: ClusterCheckNameRequest,
    options: RequestOptions = {}
  ): Promise<CheckNameResult> {
    return this.request<CheckNameResult>(
      "POST",
      `${SUBSCRIPTION_PATH}/providers/Microsoft.Kusto/locations/{location}/checkNameAvailability`,
      { location },
      body,
      options
    );
  }

  /** `GET .../Microsoft.Kusto/skus` - list eligible SKUs for the resource provider. */
  async clustersListSkus(options: RequestOptions = {}): Promise<SkuDescriptionList> {
    return this.request<SkuDescriptionList>(
      "GET",
      `${SUBSCRIPTION_PATH}/providers/Microsoft.Kusto/skus`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../clusters` - list clusters in a resource group. */
  async clustersListByResourceGroup(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ClusterListResult> {
    return this.request<ClusterListResult>("GET", CLUSTER_COLLECTION, { resourceGroupName }, undefined, options);
  }

  /** `DELETE .../clusters/{clusterName}` - delete a cluster (long running). */
  async clustersDelete(resourceGroupName: string, clusterName: string, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", CLUSTER_PATH, { resourceGroupName, clusterName }, undefined, options);
  }

  /** `GET .../clusters/{clusterName}` - get a cluster. */
  async clustersGet(resourceGroupName: string, clusterName: string, options: RequestOptions = {}): Promise<Cluster> {
    return this.request<Cluster>("GET", CLUSTER_PATH, { resourceGroupName, clusterName }, undefined, options);
  }

  /** `PATCH .../clusters/{clusterName}` - update a cluster (long running). */
  async clustersUpdate(
    resourceGroupName: string,
    clusterName: string,
    body: ClusterUpdate,
    options: RequestOptions = {}
  ): Promise<Cluster> {
    return this.request<Cluster>("PATCH", CLUSTER_PATH, { resourceGroupName, clusterName }, body, options);
  }

  /** `PUT .../clusters/{clusterName}` - create or update a cluster (long running). */
  async clustersCreateOrUpdate(
    resourceGroupName: string,
    clusterName: string,
    body: Cluster,
    options: RequestOptions = {}
  ): Promise<Cluster> {
    return this.request<Cluster>("PUT", CLUSTER_PATH, { resourceGroupName, clusterName }, body, options);
  }

  /** `GET .../clusters/{clusterName}/attachedDatabaseConfigurations` - list attached configurations. */
  async attachedDatabaseConfigurationsListByCluster(
    resourceGroupName: string,
    clusterName: string,
    options: RequestOptions = {}
  ): Promise<AttachedDatabaseConfigurationListResult> {
    return this.request<AttachedDatabaseConfigurationListResult>(
      "GET",
      `${CLUSTER_PATH}/attachedDatabaseConfigurations`,
      { resourceGroupName, clusterName },
      undefined,
      options
    );
  }

  /** `DELETE .../attachedDatabaseConfigurations/{name}` - delete an attached configuration (long running). */
  async attachedDatabaseConfigurationsDelete(
    resourceGroupName: string,
    clusterName: string,
    attachedDatabaseConfigurationName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      ATTACHED_DATABASE_CONFIGURATION_PATH,
      { resourceGroupName, clusterName, attachedDatabaseConfigurationName },
      undefined,
      options
    );
  }

  /** `GET .../attachedDatabaseConfigurations/{name}` - get an attached configuration. */
  async attachedDatabaseConfigurationsGet(
    resourceGroupName: string,
    clusterName: string,
    attachedDatabaseConfigurationName: string,
    options: RequestOptions = {}
  ): Promise<AttachedDatabaseConfiguration> {
    return this.request<AttachedDatabaseConfiguration>(
      "GET",
      ATTACHED_DATABASE_CONFIGURATION_PATH,
      { resourceGroupName, clusterName, attachedDatabaseConfigurationName },
      undefined,
      options
    );
  }

  /** `PUT .../attachedDatabaseConfigurations/{name}` - create or update an attached configuration (long running). */
  async attachedDatabaseConfigurationsCreateOrUpdate(
    resourceGroupName: string,
    clusterName: string,
    attachedDatabaseConfigurationName: string,
    body: AttachedDatabaseConfiguration,
    options: RequestOptions = {}
  ): Promise<AttachedDatabaseConfiguration> {
    return this.request<AttachedDatabaseConfiguration>(
      "PUT",
      ATTACHED_DATABASE_CONFIGURATION_PATH,
      { resourceGroupName, clusterName, attachedDatabaseConfigurationName },
      body,
      options
    );
  }

  /** `POST .../clusters/{clusterName}/checkNameAvailability` - check database name availability. */
  async databasesCheckNameAvailability(
    resourceGroupName: string,
    clusterName: string,
    body: CheckNameRequest,
    options: RequestOptions = {}
  ): Promise<CheckNameResult> {
    return this.request<CheckNameResult>(
      "POST",
      `${CLUSTER_PATH}/checkNameAvailability`,
      { resourceGroupName, clusterName },
      body,
      options
    );
  }

  /** `GET .../clusters/{clusterName}/databases` - list databases of a cluster. */
  async databasesListByCluster(
    resourceGroupName: string,
    clusterName: string,
    options: RequestOptions = {}
  ): Promise<DatabaseListResult> {
    return this.request<DatabaseListResult>(
      "GET",
      `${CLUSTER_PATH}/databases`,
      { resourceGroupName, clusterName },
      undefined,
      options
    );
  }

  /** `DELETE .../databases/{databaseName}` - delete a database (long running). */
  async databasesDelete(
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      DATABASE_PATH,
      { resourceGroupName, clusterName, databaseName },
      undefined,
      options
    );
  }

  /** `GET .../databases/{databaseName}` - get a database. */
  async databasesGet(
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    options: RequestOptions = {}
  ): Promise<Database> {
    return this.request<Database>(
      "GET",
      DATABASE_PATH,
      { resourceGroupName, clusterName, databaseName },
      undefined,
      options
    );
  }

  /** `PATCH .../databases/{databaseName}` - update a database (long running). */
  async databasesUpdate(
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    body: Database,
    options: RequestOptions = {}
  ): Promise<Database> {
    return this.request<Database>(
      "PATCH",
      DATABASE_PATH,
      { resourceGroupName, clusterName, databaseName },
      body,
      options
    );
  }

  /** `PUT .../databases/{databaseName}` - create or update a database (long running). */
  async databasesCreateOrUpdate(
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    body: Database,
    options: RequestOptions = {}
  ): Promise<Database> {
    return this.request<Database>(
      "PUT",
      DATABASE_PATH,
      { resourceGroupName, clusterName, databaseName },
      body,
      options
    );
  }

  /** `POST .../databases/{databaseName}/addPrincipals` - add database principals. */
  async databasesAddPrincipals(
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    body: DatabasePrincipalListRequest,
    options: RequestOptions = {}
  ): Promise<DatabasePrincipalListResult> {
    return this.request<DatabasePrincipalListResult>(
      "POST",
      `${DATABASE_PATH}/addPrincipals`,
      { resourceGroupName, clusterName, databaseName },
      body,
      options
    );
  }

  /** `POST .../databases/{databaseName}/checkNameAvailability` - check data connection name availability. */
  async dataConnectionsCheckNameAvailability(
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    body: DataConnectionCheckNameRequest,
    options: RequestOptions = {}
  ): Promise<CheckNameResult> {
    return this.request<CheckNameResult>(
      "POST",
      `${DATABASE_PATH}/checkNameAvailability`,
      { resourceGroupName, clusterName, databaseName },
      body,
      options
    );
  }

  /** `POST .../databases/{databaseName}/dataConnectionValidation` - validate data connection parameters. */
  async dataConnectionsValidate(
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    body: DataConnectionValidation,
    options: RequestOptions = {}
  ): Promise<DataConnectionValidationListResult> {
    return this.request<DataConnectionValidationListResult>(
      "POST",
      `${DATABASE_PATH}/dataConnectionValidation`,
      { resourceGroupName, clusterName, databaseName },
      body,
      options
    );
  }

  /** `GET .../databases/{databaseName}/dataConnections` - list data connections. */
  async dataConnectionsListByDatabase(
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    options: RequestOptions = {}
  ): Promise<DataConnectionListResult> {
    return this.request<DataConnectionListResult>(
      "GET",
      `${DATABASE_PATH}/dataConnections`,
      { resourceGroupName, clusterName, databaseName },
      undefined,
      options
    );
  }

  /** `DELETE .../dataConnections/{dataConnectionName}` - delete a data connection (long running). */
  async dataConnectionsDelete(
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    dataConnectionName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      DATA_CONNECTION_PATH,
      { resourceGroupName, clusterName, databaseName, dataConnectionName },
      undefined,
      options
    );
  }

  /** `GET .../dataConnections/{dataConnectionName}` - get a data connection. */
  async dataConnectionsGet(
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    dataConnectionName: string,
    options: RequestOptions = {}
  ): Promise<DataConnection> {
    return this.request<DataConnection>(
      "GET",
      DATA_CONNECTION_PATH,
      { resourceGroupName, clusterName, databaseName, dataConnectionName },
      undefined,
      options
    );
  }

  /** `PATCH .../dataConnections/{dataConnectionName}` - update a data connection (long running). */
  async dataConnectionsUpdate(
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    dataConnectionName: string,
    body: DataConnection,
    options: RequestOptions = {}
  ): Promise<DataConnection> {
    return this.request<DataConnection>(
      "PATCH",
      DATA_CONNECTION_PATH,
      { resourceGroupName, clusterName, databaseName, dataConnectionName },
      body,
      options
    );
  }

  /** `PUT .../dataConnections/{dataConnectionName}` - create or update a data connection (long running). */
  async dataConnectionsCreateOrUpdate(
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    dataConnectionName: string,
    body: DataConnection,
    options: RequestOptions = {}
  ): Promise<DataConnection> {
    return this.request<DataConnection>(
      "PUT",
      DATA_CONNECTION_PATH,
      { resourceGroupName, clusterName, databaseName, dataConnectionName },
      body,
      options
    );
  }

  /** `POST .../databases/{databaseName}/listPrincipals` - list database principals. */
  async databasesListPrincipals(
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    options: RequestOptions = {}
  ): Promise<DatabasePrincipalListResult> {
    return this.request<DatabasePrincipalListResult>(
      "POST",
      `${DATABASE_PATH}/listPrincipals`,
      { resourceGroupName, clusterName, databaseName },
      undefined,
      options
    );
  }

  /** `POST .../databases/{databaseName}/removePrincipals` - remove database principals. */
  async databasesRemovePrincipals(
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    body: DatabasePrincipalListRequest,
    options: RequestOptions = {}
  ): Promise<DatabasePrincipalListResult> {
    return this.request<DatabasePrincipalListResult>(
      "POST",
      `${DATABASE_PATH}/removePrincipals`,
      { resourceGroupName, clusterName, databaseName },
      body,
      options
    );
  }

  /** `POST .../clusters/{clusterName}/detachFollowerDatabases` - detach follower databases (long running). */
  async clustersDetachFollowerDatabases(
    resourceGroupName: string,
    clusterName: string,
    body: FollowerDatabaseDefinition,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "POST",
      `${CLUSTER_PATH}/detachFollowerDatabases`,
      { resourceGroupName, clusterName },
      body,
      options
    );
  }

  /** `POST .../clusters/{clusterName}/listFollowerDatabases` - list follower databases. */
  async clustersListFollowerDatabases(
    resourceGroupName: string,
    clusterName: string,
    options: RequestOptions = {}
  ): Promise<FollowerDatabaseListResult> {
    return this.request<FollowerDatabaseListResult>(
      "POST",
      `${CLUSTER_PATH}/listFollowerDatabases`,
      { resourceGroupName, clusterName },
      undefined,
      options
    );
  }

  /** `GET .../clusters/{clusterName}/skus` - list SKUs available for a cluster. */
  async clustersListSkusByResource(
    resourceGroupName: string,
    clusterName: string,
    options: RequestOptions = {}
  ): Promise<ListResourceSkusResult> {
    return this.request<ListResourceSkusResult>(
      "GET",
      `${CLUSTER_PATH}/skus`,
      { resourceGroupName, clusterName },
      undefined,
      options
    );
  }

  /** `POST .../clusters/{clusterName}/start` - start a cluster (long running). */
  async clustersStart(resourceGroupName: string, clusterName: string, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("POST", `${CLUSTER_PATH}/start`, { resourceGroupName, clusterName }, undefined, options);
  }

  /** `POST .../clusters/{clusterName}/stop` - stop a cluster (long running). */
  async clustersStop(resourceGroupName: string, clusterName: string, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("POST", `${CLUSTER_PATH}/stop`, { resourceGroupName, clusterName }, undefined, options);
  }

  /** Resolve the bearer token at most once per concurrent refresh wave (no thundering herd). */
  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken !== "function") {
      return this.accessToken;
    }
    if (this.inflightToken === null) {
      const pending = Promise.resolve()
        .then(() => (this.accessToken as () => string | Promise<string>)())
        .then(
          (token) => {
            this.inflightToken = null;
            return token;
          },
          (error: unknown) => {
            this.inflightToken = null;
            throw error;
          }
        );
      this.inflightToken = pending;
    }
    return this.inflightToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    if (body !== undefined) {
      assertSafePayload(body);
    }
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      let token: string | undefined;
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        token = await this.resolveToken();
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
        throw new ApiError(
          redactSecret(`HTTP ${response.status} for ${method} ${pathTemplate}`, token),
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
        const message = error instanceof Error ? error.message : "Request failed";
        throw new Error(redactSecret(`${message} (${method} ${pathTemplate})`, token));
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

/** Convenience factory mirroring `new KustoClient(options)`. */
export function createClient(options: ClientOptions = {}): KustoClient {
  return new KustoClient(options);
}
