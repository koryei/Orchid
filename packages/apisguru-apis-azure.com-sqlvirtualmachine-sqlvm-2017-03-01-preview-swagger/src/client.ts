/**
 * Zero-dependency TypeScript SDK for the Azure SQL Virtual Machine management
 * API (`2017-03-01-preview`).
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
  { method: "GET", path: "/providers/Microsoft.SqlVirtualMachine/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachineGroups",
    operationId: "SqlVirtualMachineGroups_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachines",
    operationId: "SqlVirtualMachines_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachineGroups",
    operationId: "SqlVirtualMachineGroups_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachineGroups/{sqlVirtualMachineGroupName}",
    operationId: "SqlVirtualMachineGroups_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachineGroups/{sqlVirtualMachineGroupName}",
    operationId: "SqlVirtualMachineGroups_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachineGroups/{sqlVirtualMachineGroupName}",
    operationId: "SqlVirtualMachineGroups_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachineGroups/{sqlVirtualMachineGroupName}",
    operationId: "SqlVirtualMachineGroups_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachineGroups/{sqlVirtualMachineGroupName}/availabilityGroupListeners",
    operationId: "AvailabilityGroupListeners_ListByGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachineGroups/{sqlVirtualMachineGroupName}/availabilityGroupListeners/{availabilityGroupListenerName}",
    operationId: "AvailabilityGroupListeners_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachineGroups/{sqlVirtualMachineGroupName}/availabilityGroupListeners/{availabilityGroupListenerName}",
    operationId: "AvailabilityGroupListeners_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachineGroups/{sqlVirtualMachineGroupName}/availabilityGroupListeners/{availabilityGroupListenerName}",
    operationId: "AvailabilityGroupListeners_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachineGroups/{sqlVirtualMachineGroupName}/sqlVirtualMachines",
    operationId: "SqlVirtualMachines_ListBySqlVmGroup",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachines",
    operationId: "SqlVirtualMachines_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachines/{sqlVirtualMachineName}",
    operationId: "SqlVirtualMachines_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachines/{sqlVirtualMachineName}",
    operationId: "SqlVirtualMachines_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachines/{sqlVirtualMachineName}",
    operationId: "SqlVirtualMachines_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachines/{sqlVirtualMachineName}",
    operationId: "SqlVirtualMachines_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** ARM resource envelope shared by all resources of this API. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** ARM tracked top level resource. */
export interface TrackedResource extends Resource {
  readonly location: string;
  readonly tags?: Record<string, string>;
}

/** Azure Active Directory identity configuration for a resource. */
export interface ResourceIdentity {
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly type?: "SystemAssigned";
}

/** Display metadata associated with an operation. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** SQL REST API operation definition. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
  readonly origin?: "user" | "system";
  readonly properties?: Record<string, unknown>;
}

/** Result of the request to list SQL operations. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
  readonly nextLink?: string;
}

/** Active Directory account details to operate Windows Server Failover Cluster. */
export interface WsfcDomainProfile {
  readonly clusterBootstrapAccount?: string;
  readonly clusterOperatorAccount?: string;
  readonly domainFqdn?: string;
  readonly fileShareWitnessPath?: string;
  readonly ouPath?: string;
  readonly sqlServiceAccount?: string;
  readonly storageAccountPrimaryKey?: string;
  readonly storageAccountUrl?: string;
}

/** Domain credentials for setting up Windows Server Failover Cluster. */
export interface WsfcDomainCredentials {
  readonly clusterBootstrapAccountPassword?: string;
  readonly clusterOperatorAccountPassword?: string;
  readonly sqlServiceAccountPassword?: string;
}

/** The properties of a SQL virtual machine group. */
export interface SqlVirtualMachineGroupProperties {
  readonly clusterConfiguration?: "Domainful";
  readonly clusterManagerType?: "WSFC";
  readonly provisioningState?: string;
  readonly scaleType?: "HA";
  readonly sqlImageOffer?: string;
  readonly sqlImageSku?: "Developer" | "Enterprise";
  readonly wsfcDomainProfile?: WsfcDomainProfile;
}

/** A SQL virtual machine group. */
export interface SqlVirtualMachineGroup extends TrackedResource {
  readonly properties?: SqlVirtualMachineGroupProperties;
}

/** An update to a SQL virtual machine group. */
export interface SqlVirtualMachineGroupUpdate {
  readonly tags?: Record<string, string>;
}

/** A list of SQL virtual machine groups. */
export interface SqlVirtualMachineGroupListResult {
  readonly value?: readonly SqlVirtualMachineGroup[];
  readonly nextLink?: string;
}

/** A private IP address bound to the availability group listener. */
export interface PrivateIPAddress {
  readonly ipAddress?: string;
  readonly subnetResourceId?: string;
}

/** A load balancer configuration for an availability group listener. */
export interface LoadBalancerConfiguration {
  readonly loadBalancerResourceId?: string;
  readonly privateIpAddress?: PrivateIPAddress;
  readonly probePort?: number;
  readonly publicIpAddressResourceId?: string;
  readonly sqlVirtualMachineInstances?: readonly string[];
}

/** The properties of an availability group listener. */
export interface AvailabilityGroupListenerProperties {
  readonly availabilityGroupName?: string;
  readonly createDefaultAvailabilityGroupIfNotExist?: boolean;
  readonly loadBalancerConfigurations?: readonly LoadBalancerConfiguration[];
  readonly port?: number;
  readonly provisioningState?: string;
}

/** A SQL Server availability group listener. */
export interface AvailabilityGroupListener extends Resource {
  readonly properties?: AvailabilityGroupListenerProperties;
}

/** A list of availability group listeners. */
export interface AvailabilityGroupListenerListResult {
  readonly value?: readonly AvailabilityGroupListener[];
  readonly nextLink?: string;
}

/** Configure backups for databases in your SQL virtual machine. */
export interface AutoBackupSettings {
  readonly backupScheduleType?: "Manual" | "Automated";
  readonly backupSystemDbs?: boolean;
  readonly enable?: boolean;
  readonly enableEncryption?: boolean;
  readonly fullBackupFrequency?: "Daily" | "Weekly";
  readonly fullBackupStartTime?: number;
  readonly fullBackupWindowHours?: number;
  readonly logBackupFrequency?: number;
  readonly password?: string;
  readonly retentionPeriod?: number;
  readonly storageAccessKey?: string;
  readonly storageAccountUrl?: string;
}

/** Set a patching window during which Windows and SQL patches will be applied. */
export interface AutoPatchingSettings {
  readonly dayOfWeek?: "Monday" | "Tuesday" | "Wednesday" | "Thursday" | "Friday" | "Saturday" | "Sunday";
  readonly enable?: boolean;
  readonly maintenanceWindowDuration?: number;
  readonly maintenanceWindowStartingHour?: number;
}

/** Configure your SQL virtual machine to connect to the Azure Key Vault service. */
export interface KeyVaultCredentialSettings {
  readonly azureKeyVaultUrl?: string;
  readonly credentialName?: string;
  readonly enable?: boolean;
  readonly servicePrincipalName?: string;
  readonly servicePrincipalSecret?: string;
}

/** Set disk storage settings for SQL Server. */
export interface SqlStorageSettings {
  readonly defaultFilePath?: string;
  readonly luns?: readonly number[];
}

/** Set the access level and network port settings for SQL Server. */
export interface SqlConnectivityUpdateSettings {
  readonly connectivityType?: "LOCAL" | "PRIVATE" | "PUBLIC";
  readonly port?: number;
  readonly sqlAuthUpdatePassword?: string;
  readonly sqlAuthUpdateUserName?: string;
}

/** Set disk storage settings used when updating SQL Server storage. */
export interface SqlStorageUpdateSettings {
  readonly diskConfigurationType?: "NEW" | "EXTEND" | "ADD";
  readonly diskCount?: number;
  readonly startingDeviceId?: number;
}

/** Set workload type to optimize storage for SQL Server. */
export interface SqlWorkloadTypeUpdateSettings {
  readonly sqlWorkloadType?: "GENERAL" | "OLTP" | "DW";
}

/** Additional SQL Server feature settings. */
export interface AdditionalFeaturesServerConfigurations {
  readonly isRServicesEnabled?: boolean;
}

/** Set the connectivity, storage and workload settings. */
export interface ServerConfigurationsManagementSettings {
  readonly additionalFeaturesServerConfigurations?: AdditionalFeaturesServerConfigurations;
  readonly sqlConnectivityUpdateSettings?: SqlConnectivityUpdateSettings;
  readonly sqlStorageUpdateSettings?: SqlStorageUpdateSettings;
  readonly sqlWorkloadTypeUpdateSettings?: SqlWorkloadTypeUpdateSettings;
}

/** Storage configurations for SQL Data, Log and TempDb. */
export interface StorageConfigurationSettings {
  readonly diskConfigurationType?: "NEW" | "EXTEND" | "ADD";
  readonly sqlDataSettings?: SqlStorageSettings;
  readonly sqlLogSettings?: SqlStorageSettings;
  readonly sqlTempDbSettings?: SqlStorageSettings;
  readonly storageWorkloadType?: "GENERAL" | "OLTP" | "DW";
}

/** The SQL virtual machine properties. */
export interface SqlVirtualMachineProperties {
  readonly autoBackupSettings?: AutoBackupSettings;
  readonly autoPatchingSettings?: AutoPatchingSettings;
  readonly keyVaultCredentialSettings?: KeyVaultCredentialSettings;
  readonly provisioningState?: string;
  readonly serverConfigurationsManagementSettings?: ServerConfigurationsManagementSettings;
  readonly sqlImageOffer?: string;
  readonly sqlImageSku?: "Developer" | "Express" | "Standard" | "Enterprise" | "Web";
  readonly sqlManagement?: "Full" | "LightWeight" | "NoAgent";
  readonly sqlServerLicenseType?: "PAYG" | "AHUB" | "DR";
  readonly sqlVirtualMachineGroupResourceId?: string;
  readonly storageConfigurationSettings?: StorageConfigurationSettings;
  readonly virtualMachineResourceId?: string;
  readonly wsfcDomainCredentials?: WsfcDomainCredentials;
}

/** A SQL virtual machine. */
export interface SqlVirtualMachine extends TrackedResource {
  readonly identity?: ResourceIdentity;
  readonly properties?: SqlVirtualMachineProperties;
}

/** An update to a SQL virtual machine. */
export interface SqlVirtualMachineUpdate {
  readonly tags?: Record<string, string>;
}

/** A list of SQL virtual machines. */
export interface SqlVirtualMachineListResult {
  readonly value?: readonly SqlVirtualMachine[];
  readonly nextLink?: string;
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
  signal?: AbortSignal;
}

/** Options accepted by `Operations_List`. */
export interface OperationsListParams {
  apiVersion?: string;
}

/** Options accepted by subscription-wide list operations. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by resource-group scoped operations. */
export interface ResourceGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Options accepted by the SQL virtual machine group operations. */
export interface SqlVmGroupParams extends ResourceGroupParams {
  sqlVirtualMachineGroupName: string;
}

/** Options accepted by the availability group listener operations. */
export interface AvailabilityGroupListenerParams extends SqlVmGroupParams {
  availabilityGroupListenerName: string;
}

/** Options accepted by the SQL virtual machine operations. */
export interface SqlVirtualMachineParams extends ResourceGroupParams {
  sqlVirtualMachineName: string;
  /** `$expand` query parameter: the child resources to include in the response. */
  expand?: string;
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
const DEFAULT_API_VERSION = "2017-03-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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
 * Typed client for the Azure SQL Virtual Machine management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const groups = await client.sqlVirtualMachineGroupsList({ subscriptionId: sub });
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

  /** `GET /providers/Microsoft.SqlVirtualMachine/operations` — list available operations. */
  async operationsList(params: OperationsListParams = {}, options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.SqlVirtualMachine/operations",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/.../sqlVirtualMachineGroups` — list groups in a subscription. */
  async sqlVirtualMachineGroupsList(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<SqlVirtualMachineGroupListResult> {
    return this.request<SqlVirtualMachineGroupListResult>(
      "GET",
      `${this.subscriptionPath(params)}/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachineGroups`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/.../sqlVirtualMachines` — list SQL VMs in a subscription. */
  async sqlVirtualMachinesList(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<SqlVirtualMachineListResult> {
    return this.request<SqlVirtualMachineListResult>(
      "GET",
      `${this.subscriptionPath(params)}/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachines`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/.../sqlVirtualMachineGroups` — list groups in a group. */
  async sqlVirtualMachineGroupsListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<SqlVirtualMachineGroupListResult> {
    return this.request<SqlVirtualMachineGroupListResult>(
      "GET",
      `${this.groupCollectionPath(params)}/sqlVirtualMachineGroups`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../sqlVirtualMachineGroups/{sqlVirtualMachineGroupName}` — get a SQL virtual machine group. */
  async sqlVirtualMachineGroupsGet(
    params: SqlVmGroupParams,
    options: RequestOptions = {}
  ): Promise<SqlVirtualMachineGroup> {
    return this.request<SqlVirtualMachineGroup>(
      "GET",
      this.sqlVmGroupPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../sqlVirtualMachineGroups/{sqlVirtualMachineGroupName}` — create or update a group. */
  async sqlVirtualMachineGroupsCreateOrUpdate(
    params: SqlVmGroupParams,
    body: SqlVirtualMachineGroup,
    options: RequestOptions = {}
  ): Promise<SqlVirtualMachineGroup> {
    return this.request<SqlVirtualMachineGroup>(
      "PUT",
      this.sqlVmGroupPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PATCH .../sqlVirtualMachineGroups/{sqlVirtualMachineGroupName}` — update group tags. */
  async sqlVirtualMachineGroupsUpdate(
    params: SqlVmGroupParams,
    body: SqlVirtualMachineGroupUpdate,
    options: RequestOptions = {}
  ): Promise<SqlVirtualMachineGroup> {
    return this.request<SqlVirtualMachineGroup>(
      "PATCH",
      this.sqlVmGroupPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../sqlVirtualMachineGroups/{sqlVirtualMachineGroupName}` — delete a group. */
  async sqlVirtualMachineGroupsDelete(
    params: SqlVmGroupParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.sqlVmGroupPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../sqlVirtualMachineGroups/{name}/availabilityGroupListeners` — list listeners in a group. */
  async availabilityGroupListenersListByGroup(
    params: SqlVmGroupParams,
    options: RequestOptions = {}
  ): Promise<AvailabilityGroupListenerListResult> {
    return this.request<AvailabilityGroupListenerListResult>(
      "GET",
      `${this.sqlVmGroupPath(params)}/availabilityGroupListeners`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../availabilityGroupListeners/{availabilityGroupListenerName}` — get a listener. */
  async availabilityGroupListenersGet(
    params: AvailabilityGroupListenerParams,
    options: RequestOptions = {}
  ): Promise<AvailabilityGroupListener> {
    return this.request<AvailabilityGroupListener>(
      "GET",
      this.listenerPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../availabilityGroupListeners/{availabilityGroupListenerName}` — create or update a listener. */
  async availabilityGroupListenersCreateOrUpdate(
    params: AvailabilityGroupListenerParams,
    body: AvailabilityGroupListener,
    options: RequestOptions = {}
  ): Promise<AvailabilityGroupListener> {
    return this.request<AvailabilityGroupListener>(
      "PUT",
      this.listenerPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../availabilityGroupListeners/{availabilityGroupListenerName}` — delete a listener. */
  async availabilityGroupListenersDelete(
    params: AvailabilityGroupListenerParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.listenerPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../sqlVirtualMachineGroups/{name}/sqlVirtualMachines` — list SQL VMs of a group. */
  async sqlVirtualMachinesListBySqlVmGroup(
    params: SqlVmGroupParams,
    options: RequestOptions = {}
  ): Promise<SqlVirtualMachineListResult> {
    return this.request<SqlVirtualMachineListResult>(
      "GET",
      `${this.sqlVmGroupPath(params)}/sqlVirtualMachines`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/.../sqlVirtualMachines` — list SQL VMs in a group. */
  async sqlVirtualMachinesListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<SqlVirtualMachineListResult> {
    return this.request<SqlVirtualMachineListResult>(
      "GET",
      `${this.groupCollectionPath(params)}/sqlVirtualMachines`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../sqlVirtualMachines/{sqlVirtualMachineName}` — get a SQL virtual machine. */
  async sqlVirtualMachinesGet(
    params: SqlVirtualMachineParams,
    options: RequestOptions = {}
  ): Promise<SqlVirtualMachine> {
    return this.request<SqlVirtualMachine>(
      "GET",
      this.sqlVmPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion, $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PUT .../sqlVirtualMachines/{sqlVirtualMachineName}` — create or update a SQL virtual machine. */
  async sqlVirtualMachinesCreateOrUpdate(
    params: SqlVirtualMachineParams,
    body: SqlVirtualMachine,
    options: RequestOptions = {}
  ): Promise<SqlVirtualMachine> {
    return this.request<SqlVirtualMachine>(
      "PUT",
      this.sqlVmPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PATCH .../sqlVirtualMachines/{sqlVirtualMachineName}` — update a SQL virtual machine. */
  async sqlVirtualMachinesUpdate(
    params: SqlVirtualMachineParams,
    body: SqlVirtualMachineUpdate,
    options: RequestOptions = {}
  ): Promise<SqlVirtualMachine> {
    return this.request<SqlVirtualMachine>(
      "PATCH",
      this.sqlVmPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../sqlVirtualMachines/{sqlVirtualMachineName}` — delete a SQL virtual machine. */
  async sqlVirtualMachinesDelete(
    params: SqlVirtualMachineParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.sqlVmPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private subscriptionPath(params: SubscriptionParams): string {
    return `/subscriptions/${segment(params.subscriptionId, "subscriptionId")}`;
  }

  private groupCollectionPath(params: ResourceGroupParams): string {
    return (
      `${this.subscriptionPath(params)}/resourceGroups/` +
      `${segment(params.resourceGroupName, "resourceGroupName")}/providers/Microsoft.SqlVirtualMachine`
    );
  }

  private sqlVmGroupPath(params: SqlVmGroupParams): string {
    return (
      `${this.groupCollectionPath(params)}/sqlVirtualMachineGroups/` +
      segment(params.sqlVirtualMachineGroupName, "sqlVirtualMachineGroupName")
    );
  }

  private listenerPath(params: AvailabilityGroupListenerParams): string {
    return `${this.sqlVmGroupPath(params)}/availabilityGroupListeners/${segment(
      params.availabilityGroupListenerName,
      "availabilityGroupListenerName"
    )}`;
  }

  private sqlVmPath(params: SqlVirtualMachineParams): string {
    return (
      `${this.groupCollectionPath(params)}/sqlVirtualMachines/` +
      segment(params.sqlVirtualMachineName, "sqlVirtualMachineName")
    );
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
