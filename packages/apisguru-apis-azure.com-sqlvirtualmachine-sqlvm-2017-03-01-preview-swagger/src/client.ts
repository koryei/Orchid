/**
 * Zero-dependency TypeScript SDK for the Azure SQL Virtual Machine management
 * API (`2017-03-01-preview`), built from a compact endpoint table.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

import {
  assertSafePath,
  assertSafeValue,
  baseUrlGuard,
  baseUrlOrigin,
  bearerToken,
  encodeSegment,
  headerToken,
  queryText,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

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
  /** API root, defaults to the management endpoint. */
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

/** Typed surface of {@link OrchidClient}, one method per OpenAPI operation. */
export interface OrchidApi {
  operationsList(params?: OperationsListParams, options?: RequestOptions): Promise<OperationListResult>;
  sqlVirtualMachineGroupsList(
    params: SubscriptionParams,
    options?: RequestOptions
  ): Promise<SqlVirtualMachineGroupListResult>;
  sqlVirtualMachinesList(params: SubscriptionParams, options?: RequestOptions): Promise<SqlVirtualMachineListResult>;
  sqlVirtualMachineGroupsListByResourceGroup(
    params: ResourceGroupParams,
    options?: RequestOptions
  ): Promise<SqlVirtualMachineGroupListResult>;
  sqlVirtualMachineGroupsGet(params: SqlVmGroupParams, options?: RequestOptions): Promise<SqlVirtualMachineGroup>;
  sqlVirtualMachineGroupsCreateOrUpdate(
    params: SqlVmGroupParams,
    body: SqlVirtualMachineGroup,
    options?: RequestOptions
  ): Promise<SqlVirtualMachineGroup>;
  sqlVirtualMachineGroupsUpdate(
    params: SqlVmGroupParams,
    body: SqlVirtualMachineGroupUpdate,
    options?: RequestOptions
  ): Promise<SqlVirtualMachineGroup>;
  sqlVirtualMachineGroupsDelete(params: SqlVmGroupParams, options?: RequestOptions): Promise<undefined>;
  availabilityGroupListenersListByGroup(
    params: SqlVmGroupParams,
    options?: RequestOptions
  ): Promise<AvailabilityGroupListenerListResult>;
  availabilityGroupListenersGet(
    params: AvailabilityGroupListenerParams,
    options?: RequestOptions
  ): Promise<AvailabilityGroupListener>;
  availabilityGroupListenersCreateOrUpdate(
    params: AvailabilityGroupListenerParams,
    body: AvailabilityGroupListener,
    options?: RequestOptions
  ): Promise<AvailabilityGroupListener>;
  availabilityGroupListenersDelete(
    params: AvailabilityGroupListenerParams,
    options?: RequestOptions
  ): Promise<undefined>;
  sqlVirtualMachinesListBySqlVmGroup(
    params: SqlVmGroupParams,
    options?: RequestOptions
  ): Promise<SqlVirtualMachineListResult>;
  sqlVirtualMachinesListByResourceGroup(
    params: ResourceGroupParams,
    options?: RequestOptions
  ): Promise<SqlVirtualMachineListResult>;
  sqlVirtualMachinesGet(params: SqlVirtualMachineParams, options?: RequestOptions): Promise<SqlVirtualMachine>;
  sqlVirtualMachinesCreateOrUpdate(
    params: SqlVirtualMachineParams,
    body: SqlVirtualMachine,
    options?: RequestOptions
  ): Promise<SqlVirtualMachine>;
  sqlVirtualMachinesUpdate(
    params: SqlVirtualMachineParams,
    body: SqlVirtualMachineUpdate,
    options?: RequestOptions
  ): Promise<SqlVirtualMachine>;
  sqlVirtualMachinesDelete(params: SqlVirtualMachineParams, options?: RequestOptions): Promise<undefined>;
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

type Row = readonly [method: string, path: string, operationId: string];

const OPS = "/providers/Microsoft.SqlVirtualMachine/operations";
const SUB = "/subscriptions/{subscriptionId}/providers/Microsoft.SqlVirtualMachine";
const RG = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SqlVirtualMachine";
const GROUP = `${RG}/sqlVirtualMachineGroups/{sqlVirtualMachineGroupName}`;
const LISTENER = `${GROUP}/availabilityGroupListeners/{availabilityGroupListenerName}`;
const VM = `${RG}/sqlVirtualMachines/{sqlVirtualMachineName}`;

/** Every operation of the OpenAPI document, one compact row each. */
const ROWS: readonly Row[] = [
  ["GET", OPS, "Operations_List"],
  ["GET", `${SUB}/sqlVirtualMachineGroups`, "SqlVirtualMachineGroups_List"],
  ["GET", `${SUB}/sqlVirtualMachines`, "SqlVirtualMachines_List"],
  ["GET", `${RG}/sqlVirtualMachineGroups`, "SqlVirtualMachineGroups_ListByResourceGroup"],
  ["DELETE", GROUP, "SqlVirtualMachineGroups_Delete"],
  ["GET", GROUP, "SqlVirtualMachineGroups_Get"],
  ["PATCH", GROUP, "SqlVirtualMachineGroups_Update"],
  ["PUT", GROUP, "SqlVirtualMachineGroups_CreateOrUpdate"],
  ["GET", `${GROUP}/availabilityGroupListeners`, "AvailabilityGroupListeners_ListByGroup"],
  ["DELETE", LISTENER, "AvailabilityGroupListeners_Delete"],
  ["GET", LISTENER, "AvailabilityGroupListeners_Get"],
  ["PUT", LISTENER, "AvailabilityGroupListeners_CreateOrUpdate"],
  ["GET", `${GROUP}/sqlVirtualMachines`, "SqlVirtualMachines_ListBySqlVmGroup"],
  ["GET", `${RG}/sqlVirtualMachines`, "SqlVirtualMachines_ListByResourceGroup"],
  ["DELETE", VM, "SqlVirtualMachines_Delete"],
  ["GET", VM, "SqlVirtualMachines_Get"],
  ["PATCH", VM, "SqlVirtualMachines_Update"],
  ["PUT", VM, "SqlVirtualMachines_CreateOrUpdate"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

const BASE_URL = "https://management.azure.com";
const API_VERSION = "2017-03-01-preview";
const MAX_BODY_LENGTH = 1_000_000;

function fillPath(path: string, params: Record<string, unknown>): string {
  return path.replace(/\{(\w+)\}/g, (_match, key: string) => encodeSegment(params[key], key));
}

function wait(ms: number): Promise<void> {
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

function methodName(operationId: string): string {
  const parts = operationId.split("_");
  const head = parts[0] ?? "";
  return head.charAt(0).toLowerCase() + head.slice(1) + (parts[1] ?? "");
}

/**
 * Typed client for the Azure SQL Virtual Machine management API.
 *
 * One method per OpenAPI operation is bound from the endpoint table above.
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
    const baseUrl = options.baseUrl ?? BASE_URL;
    baseUrlGuard(baseUrl);
    this.baseUrl = baseUrl;
    this.apiVersion = options.apiVersion ?? API_VERSION;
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
    const origin = baseUrlOrigin(base).origin;
    const url = new URL(`${base}${assertSafePath(path)}`);
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, queryText(value, key));
      }
    }
    return url;
  }

  /** Execute one table row: interpolate path parameters, retry, parse. */
  async send(
    method: string,
    path: string,
    params: Record<string, unknown> = {},
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<unknown> {
    const apiVersion = typeof params.apiVersion === "string" ? params.apiVersion : this.apiVersion;
    const query: Record<string, QueryValue> = { "api-version": apiVersion };
    const expand = params.expand;
    if (typeof expand === "string" || typeof expand === "number" || typeof expand === "boolean") {
      query.$expand = expand;
    }
    const url = this.buildUrl(fillPath(path, params), query);

    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, headerToken(key, value));
    }
    headers.set("Accept", "application/json");
    if (this.accessToken !== undefined) {
      headers.set("Authorization", `Bearer ${bearerToken(this.accessToken)}`);
    }
    let payload: string | undefined;
    if (body !== undefined) {
      assertSafeValue(body, "request body");
      payload = JSON.stringify(body);
      if (payload === undefined) {
        throw new Error("Request body is not serializable");
      }
      if (payload.length > MAX_BODY_LENGTH) {
        throw new Error("Request body too large");
      }
      headers.set("Content-Type", "application/json");
    }

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const caller = options.signal;
      const signal = caller === undefined ? controller.signal : AbortSignal.any([controller.signal, caller]);
      try {
        const init: RequestInit = { method, headers, signal };
        if (payload !== undefined) {
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed;
        }
        const status = response.status;
        const retryable = status === 429 || (status > 501 && status < 505);
        if (retryable && attempt < this.maxRetries) {
          await wait(this.delay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${status} for ${method} ${path}`, status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await wait(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
      }
    }
  }

  private delay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** One typed method per OpenAPI operation, bound from {@link ROWS}. */
export interface OrchidClient extends OrchidApi {}

type Bound = (this: OrchidClient, first?: unknown, second?: unknown, third?: unknown) => Promise<unknown>;

const METHODS: Record<string, Bound> = {};

for (const [method, path, operationId] of ROWS) {
  const writes = method === "PUT" || method === "PATCH";
  METHODS[methodName(operationId)] = function bound(
    this: OrchidClient,
    first?: unknown,
    second?: unknown,
    third?: unknown
  ): Promise<unknown> {
    return this.send(
      method,
      path,
      (first ?? {}) as Record<string, unknown>,
      writes ? second : undefined,
      (writes ? third : second) as RequestOptions | undefined
    );
  };
}

Object.assign(OrchidClient.prototype, METHODS);

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
