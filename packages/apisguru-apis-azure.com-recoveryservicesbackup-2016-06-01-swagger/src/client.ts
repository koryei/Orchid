/**
 * Zero-dependency TypeScript SDK for the Azure Recovery Services Backup API
 * (`apisguru-apis-azure.com-recoveryservicesbackup-2016-06-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const VAULT =
  "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}";
const FABRIC = `${VAULT}/backupFabrics/{fabricName}`;
const CONTAINER = `${FABRIC}/protectionContainers/{containerName}`;
const ITEM = `${CONTAINER}/protectedItems/{protectedItemName}`;
const POINT = `${ITEM}/recoveryPoints/{recoveryPointId}`;
const POLICY = `${VAULT}/backupPolicies/{policyName}`;
const JOB = `${VAULT}/backupJobs/{jobName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `${VAULT}/backupEngines`, operationId: "BackupEngines_Get" },
  {
    method: "GET",
    path: `${FABRIC}/operationResults/{operationId}`,
    operationId: "ProtectionContainerRefreshOperationResults_Get",
  },
  {
    method: "GET",
    path: `${FABRIC}/protectionContainers/{containerName}`,
    operationId: "ProtectionContainers_Get",
  },
  {
    method: "GET",
    path: `${CONTAINER}/operationResults/{operationId}`,
    operationId: "ProtectionContainerOperationResults_Get",
  },
  { method: "DELETE", path: ITEM, operationId: "ProtectedItems_Delete" },
  { method: "GET", path: ITEM, operationId: "ProtectedItems_Get" },
  { method: "PUT", path: ITEM, operationId: "ProtectedItems_CreateOrUpdate" },
  { method: "POST", path: `${ITEM}/backup`, operationId: "Backups_Trigger" },
  { method: "GET", path: `${ITEM}/operationResults/{operationId}`, operationId: "ProtectedItemOperationResults_Get" },
  { method: "GET", path: `${ITEM}/operationsStatus/{operationId}`, operationId: "ProtectedItemOperationStatuses_Get" },
  { method: "GET", path: `${ITEM}/recoveryPoints`, operationId: "RecoveryPoints_List" },
  { method: "GET", path: POINT, operationId: "RecoveryPoints_Get" },
  { method: "POST", path: `${POINT}/provisionInstantItemRecovery`, operationId: "ItemLevelRecoveryConnections_Provision" },
  { method: "POST", path: `${POINT}/restore`, operationId: "Restores_Trigger" },
  { method: "POST", path: `${POINT}/revokeInstantItemRecovery`, operationId: "ItemLevelRecoveryConnections_Revoke" },
  { method: "POST", path: `${FABRIC}/refreshContainers`, operationId: "ProtectionContainers_Refresh" },
  { method: "GET", path: `${VAULT}/backupJobs`, operationId: "Jobs_List" },
  { method: "GET", path: `${VAULT}/backupJobs/operationResults/{operationId}`, operationId: "ExportJobsOperationResults_Get" },
  { method: "GET", path: JOB, operationId: "JobDetails_Get" },
  { method: "POST", path: `${JOB}/cancel`, operationId: "JobCancellations_Trigger" },
  { method: "GET", path: `${JOB}/operationResults/{operationId}`, operationId: "JobOperationResults_Get" },
  { method: "POST", path: `${VAULT}/backupJobsExport`, operationId: "Jobs_Export" },
  { method: "GET", path: `${VAULT}/backupOperationResults/{operationId}`, operationId: "BackupOperationResults_Get" },
  { method: "GET", path: `${VAULT}/backupOperations/{operationId}`, operationId: "BackupOperationStatuses_Get" },
  { method: "GET", path: `${VAULT}/backupPolicies`, operationId: "ProtectionPolicies_List" },
  { method: "DELETE", path: POLICY, operationId: "ProtectionPolicies_Delete" },
  { method: "GET", path: POLICY, operationId: "ProtectionPolicies_Get" },
  { method: "PUT", path: POLICY, operationId: "ProtectionPolicies_CreateOrUpdate" },
  {
    method: "GET",
    path: `${POLICY}/operationResults/{operationId}`,
    operationId: "ProtectionPolicyOperationResults_Get",
  },
  { method: "GET", path: `${POLICY}/operations/{operationId}`, operationId: "ProtectionPolicyOperationStatuses_Get" },
  { method: "GET", path: `${VAULT}/backupProtectableItems`, operationId: "ProtectableItems_List" },
  { method: "GET", path: `${VAULT}/backupProtectedItems`, operationId: "ProtectedItems_List" },
  { method: "GET", path: `${VAULT}/backupProtectionContainers`, operationId: "ProtectionContainers_List" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Backup management type of a vault entity. */
export type BackupManagementType = "Invalid" | "AzureIaasVM" | "MAB" | "DPM" | "AzureBackupServer" | "AzureSql";

/** Workload type of a backup item. */
export type DataSourceType =
  | "Invalid"
  | "VM"
  | "FileFolder"
  | "AzureSqlDb"
  | "SQLDB"
  | "Exchange"
  | "Sharepoint"
  | "DPMUnknown";

/** Base for all ARM resources. */
export interface Resource {
  readonly eTag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Base for all ARM resource lists. */
export interface ResourceList<T = Resource> {
  readonly nextLink?: string;
  readonly value?: readonly T[];
}

/** An ARM envelope wrapping a typed `properties` payload. */
export interface ArmResource<T> extends Resource {
  readonly properties?: T;
}

/** Base backup engine. */
export interface BackupEngineBase {
  readonly backupEngineId?: string;
  readonly backupEngineType?: string;
  readonly backupManagementType?: BackupManagementType;
  readonly canReRegister?: boolean;
  readonly friendlyName?: string;
  readonly healthStatus?: string;
  readonly registrationStatus?: string;
}

/** Base class for backup items. */
export interface ProtectedItem {
  readonly backupManagementType?: BackupManagementType;
  readonly lastRecoveryPoint?: string;
  readonly policyId?: string;
  readonly protectedItemType?: string;
  readonly sourceResourceId?: string;
  readonly workloadType?: DataSourceType;
}

/** Base class for backup copies. */
export interface RecoveryPoint {
  readonly objectType?: string;
}

/** Base class for backup policies. */
export interface ProtectionPolicy {
  readonly backupManagementType?: string;
  readonly protectedItemsCount?: number;
}

/** Base class for containers holding backup items. */
export interface ProtectionContainer {
  readonly backupManagementType?: BackupManagementType;
  readonly containerType?: string;
  readonly friendlyName?: string;
  readonly healthStatus?: string;
  readonly protectableObjectType?: string;
  readonly registrationStatus?: string;
}

/** Workload-agnostic job properties. */
export interface Job {
  readonly activityId?: string;
  readonly backupManagementType?: BackupManagementType;
  readonly endTime?: string;
  readonly entityFriendlyName?: string;
  readonly jobType?: string;
  readonly operation?: string;
  readonly startTime?: string;
  readonly status?: string;
}

/** Base class for protectable items. */
export interface WorkloadProtectableItem {
  readonly backupManagementType?: string;
  readonly friendlyName?: string;
  readonly protectableItemType?: string;
  readonly protectionState?: "Invalid" | "NotProtected" | "Protecting" | "Protected";
}

/** Base class for a backup request. */
export interface BackupRequest {
  readonly objectType?: string;
}

/** Base class for a restore request. */
export interface RestoreRequest {
  readonly objectType?: string;
}

/** Base class for an item level recovery request. */
export interface ILRRequest {
  readonly objectType?: string;
}

/** Error information associated with an operation status call. */
export interface OperationStatusError {
  readonly code?: string;
  readonly message?: string;
}

/** Operation status of an asynchronous request. */
export interface OperationStatus {
  readonly endTime?: string;
  readonly error?: OperationStatusError;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: OperationStatusExtendedInfo;
  readonly startTime?: string;
  readonly status?: "Invalid" | "InProgress" | "Succeeded" | "Failed" | "Canceled";
}

/** Base class for additional operation status information. */
export interface OperationStatusExtendedInfo {
  readonly objectType?: string;
}

/** Base class for operation result information. */
export interface OperationResultInfoBase {
  readonly objectType?: string;
}

/** Base class for operation result responses. */
export interface OperationWorkerResponse {
  readonly Headers?: Record<string, readonly string[]>;
  readonly statusCode?: string;
}

export type BackupEngineBaseResource = ArmResource<BackupEngineBase>;
export type BackupEngineBaseResourceList = ResourceList<BackupEngineBaseResource>;
export type ProtectedItemResource = ArmResource<ProtectedItem>;
export type ProtectedItemResourceList = ResourceList<ProtectedItemResource>;
export type RecoveryPointResource = ArmResource<RecoveryPoint>;
export type RecoveryPointResourceList = ResourceList<RecoveryPointResource>;
export type ProtectionPolicyResource = ArmResource<ProtectionPolicy>;
export type ProtectionPolicyResourceList = ResourceList<ProtectionPolicyResource>;
export type ProtectionContainerResource = ArmResource<ProtectionContainer>;
export type ProtectionContainerResourceList = ResourceList<ProtectionContainerResource>;
export type JobResource = ArmResource<Job>;
export type JobResourceList = ResourceList<JobResource>;
export type WorkloadProtectableItemResource = ArmResource<WorkloadProtectableItem>;
export type WorkloadProtectableItemResourceList = ResourceList<WorkloadProtectableItemResource>;
export type BackupRequestResource = ArmResource<BackupRequest>;
export type RestoreRequestResource = ArmResource<RestoreRequest>;
export type ILRRequestResource = ArmResource<ILRRequest>;
export type OperationResultInfoBaseResource = ArmResource<OperationResultInfoBase> & OperationWorkerResponse;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Subscription identifier used when a call omits it. */
  subscriptionId?: string;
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

/** Scope of every vault-level operation. */
export interface VaultScope {
  readonly subscriptionId?: string;
  readonly resourceGroupName: string;
  readonly vaultName: string;
}

/** Scope including a backup fabric. */
export interface FabricScope extends VaultScope {
  readonly fabricName: string;
}

/** Scope including a protection container. */
export interface ContainerScope extends FabricScope {
  readonly containerName: string;
}

/** Scope including a protected item. */
export interface ItemScope extends ContainerScope {
  readonly protectedItemName: string;
}

/** Scope including a recovery point. */
export interface RecoveryPointScope extends ItemScope {
  readonly recoveryPointId: string;
}

/** Scope including a backup policy. */
export interface PolicyScope extends VaultScope {
  readonly policyName: string;
}

/** Scope including a job. */
export interface JobScope extends VaultScope {
  readonly jobName: string;
}

/** Scope including an operation identifier. */
export interface OperationScope {
  readonly operationId: string;
}

/** OData filter and pagination query parameters. */
export interface ListQuery {
  readonly filter?: string;
  readonly skipToken?: string;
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
const DEFAULT_API_VERSION = "2016-06-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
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

function listQuery(params: ListQuery): Record<string, QueryValue> {
  return { "$filter": params.filter, "$skipToken": params.skipToken };
}

/**
 * Typed client for the Azure Recovery Services Backup API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN, subscriptionId });
 * const engines = await client.backupEnginesGet({ resourceGroupName, vaultName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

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
    pathParams: Record<string, PathValue | undefined> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../backupEngines` — backup management servers registered to a vault. */
  async backupEnginesGet(params: VaultScope & ListQuery, options: RequestOptions = {}): Promise<BackupEngineBaseResourceList> {
    return this.send<BackupEngineBaseResourceList>(
      "GET",
      `${VAULT}/backupEngines`,
      params,
      listQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../backupFabrics/{fabricName}/operationResults/{operationId}` — refresh operation result. */
  async protectionContainerRefreshOperationResultsGet(
    params: FabricScope & OperationScope,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send<unknown>(
      "GET",
      `${FABRIC}/operationResults/{operationId}`,
      params,
      undefined,
      undefined,
      options
    );
  }

  /** `GET .../protectionContainers/{containerName}` — details of one registered container. */
  async protectionContainersGet(params: ContainerScope, options: RequestOptions = {}): Promise<ProtectionContainerResource> {
    return this.send<ProtectionContainerResource>("GET", CONTAINER, params, undefined, undefined, options);
  }

  /** `GET .../protectionContainers/{containerName}/operationResults/{operationId}` — container operation result. */
  async protectionContainerOperationResultsGet(
    params: ContainerScope & OperationScope,
    options: RequestOptions = {}
  ): Promise<ProtectionContainerResource> {
    return this.send<ProtectionContainerResource>(
      "GET",
      `${CONTAINER}/operationResults/{operationId}`,
      params,
      undefined,
      undefined,
      options
    );
  }

  /** `DELETE .../protectedItems/{protectedItemName}` — disable backup for one item. */
  async protectedItemsDelete(params: ItemScope, options: RequestOptions = {}): Promise<void> {
    await this.send<unknown>("DELETE", ITEM, params, undefined, undefined, options);
  }

  /** `GET .../protectedItems/{protectedItemName}` — details of one backup item. */
  async protectedItemsGet(
    params: ItemScope & { readonly expand?: string },
    options: RequestOptions = {}
  ): Promise<ProtectedItemResource> {
    return this.send<ProtectedItemResource>(
      "GET",
      ITEM,
      params,
      { "$filter": params.expand },
      undefined,
      options
    );
  }

  /** `PUT .../protectedItems/{protectedItemName}` — enable or update an item's backup. */
  async protectedItemsCreateOrUpdate(
    params: ItemScope,
    body: ProtectedItemResource,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send<unknown>("PUT", ITEM, params, undefined, body, options);
  }

  /** `POST .../protectedItems/{protectedItemName}/backup` — trigger a backup job. */
  async backupsTrigger(params: ItemScope, body: BackupRequestResource, options: RequestOptions = {}): Promise<void> {
    await this.send<unknown>("POST", `${ITEM}/backup`, params, undefined, body, options);
  }

  /** `GET .../protectedItems/{protectedItemName}/operationResults/{operationId}` — item operation result. */
  async protectedItemOperationResultsGet(
    params: ItemScope & OperationScope,
    options: RequestOptions = {}
  ): Promise<ProtectedItemResource> {
    return this.send<ProtectedItemResource>(
      "GET",
      `${ITEM}/operationResults/{operationId}`,
      params,
      undefined,
      undefined,
      options
    );
  }

  /** `GET .../protectedItems/{protectedItemName}/operationsStatus/{operationId}` — item operation status. */
  async protectedItemOperationStatusesGet(
    params: ItemScope & OperationScope,
    options: RequestOptions = {}
  ): Promise<OperationStatus> {
    return this.send<OperationStatus>(
      "GET",
      `${ITEM}/operationsStatus/{operationId}`,
      params,
      undefined,
      undefined,
      options
    );
  }

  /** `GET .../protectedItems/{protectedItemName}/recoveryPoints` — list recovery points. */
  async recoveryPointsList(
    params: ItemScope & ListQuery,
    options: RequestOptions = {}
  ): Promise<RecoveryPointResourceList> {
    return this.send<RecoveryPointResourceList>(
      "GET",
      `${ITEM}/recoveryPoints`,
      params,
      listQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../recoveryPoints/{recoveryPointId}` — one recovery point. */
  async recoveryPointsGet(params: RecoveryPointScope, options: RequestOptions = {}): Promise<RecoveryPointResource> {
    return this.send<RecoveryPointResource>("GET", POINT, params, undefined, undefined, options);
  }

  /** `POST .../recoveryPoints/{recoveryPointId}/provisionInstantItemRecovery` — provision iSCSI script. */
  async itemLevelRecoveryConnectionsProvision(
    params: RecoveryPointScope,
    body: ILRRequestResource,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send<unknown>("POST", `${POINT}/provisionInstantItemRecovery`, params, undefined, body, options);
  }

  /** `POST .../recoveryPoints/{recoveryPointId}/restore` — restore backup data. */
  async restoresTrigger(
    params: RecoveryPointScope,
    body: RestoreRequestResource,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send<unknown>("POST", `${POINT}/restore`, params, undefined, body, options);
  }

  /** `POST .../recoveryPoints/{recoveryPointId}/revokeInstantItemRecovery` — revoke the iSCSI connection. */
  async itemLevelRecoveryConnectionsRevoke(params: RecoveryPointScope, options: RequestOptions = {}): Promise<void> {
    await this.send<unknown>("POST", `${POINT}/revokeInstantItemRecovery`, params, undefined, undefined, options);
  }

  /** `POST .../backupFabrics/{fabricName}/refreshContainers` — discover protectable containers. */
  async protectionContainersRefresh(params: FabricScope, options: RequestOptions = {}): Promise<void> {
    await this.send<unknown>("POST", `${FABRIC}/refreshContainers`, params, undefined, undefined, options);
  }

  /** `GET .../backupJobs` — pageable list of jobs. */
  async jobsList(params: VaultScope & ListQuery, options: RequestOptions = {}): Promise<JobResourceList> {
    return this.send<JobResourceList>("GET", `${VAULT}/backupJobs`, params, listQuery(params), undefined, options);
  }

  /** `GET .../backupJobs/operationResults/{operationId}` — export job result. */
  async exportJobsOperationResultsGet(
    params: VaultScope & OperationScope,
    options: RequestOptions = {}
  ): Promise<OperationResultInfoBaseResource> {
    return this.send<OperationResultInfoBaseResource>(
      "GET",
      `${VAULT}/backupJobs/operationResults/{operationId}`,
      params,
      undefined,
      undefined,
      options
    );
  }

  /** `GET .../backupJobs/{jobName}` — extended job information. */
  async jobDetailsGet(params: JobScope, options: RequestOptions = {}): Promise<JobResource> {
    return this.send<JobResource>("GET", JOB, params, undefined, undefined, options);
  }

  /** `POST .../backupJobs/{jobName}/cancel` — cancel a running job. */
  async jobCancellationsTrigger(params: JobScope, options: RequestOptions = {}): Promise<void> {
    await this.send<unknown>("POST", `${JOB}/cancel`, params, undefined, undefined, options);
  }

  /** `GET .../backupJobs/{jobName}/operationResults/{operationId}` — job operation result. */
  async jobOperationResultsGet(params: JobScope & OperationScope, options: RequestOptions = {}): Promise<void> {
    await this.send<unknown>("GET", `${JOB}/operationResults/{operationId}`, params, undefined, undefined, options);
  }

  /** `POST .../backupJobsExport` — export jobs to a SAS URL. */
  async jobsExport(params: VaultScope & ListQuery, options: RequestOptions = {}): Promise<void> {
    await this.send<unknown>("POST", `${VAULT}/backupJobsExport`, params, listQuery(params), undefined, options);
  }

  /** `GET .../backupOperationResults/{operationId}` — status of a delete operation. */
  async backupOperationResultsGet(params: VaultScope & OperationScope, options: RequestOptions = {}): Promise<void> {
    await this.send<unknown>("GET", `${VAULT}/backupOperationResults/{operationId}`, params, undefined, undefined, options);
  }

  /** `GET .../backupOperations/{operationId}` — status of an asynchronous operation. */
  async backupOperationStatusesGet(
    params: VaultScope & OperationScope,
    options: RequestOptions = {}
  ): Promise<OperationStatus> {
    return this.send<OperationStatus>(
      "GET",
      `${VAULT}/backupOperations/{operationId}`,
      params,
      undefined,
      undefined,
      options
    );
  }

  /** `GET .../backupPolicies` — list backup policies of the vault. */
  async protectionPoliciesList(
    params: VaultScope & ListQuery,
    options: RequestOptions = {}
  ): Promise<ProtectionPolicyResourceList> {
    return this.send<ProtectionPolicyResourceList>(
      "GET",
      `${VAULT}/backupPolicies`,
      params,
      listQuery(params),
      undefined,
      options
    );
  }

  /** `DELETE .../backupPolicies/{policyName}` — delete one backup policy. */
  async protectionPoliciesDelete(params: PolicyScope, options: RequestOptions = {}): Promise<void> {
    await this.send<unknown>("DELETE", POLICY, params, undefined, undefined, options);
  }

  /** `GET .../backupPolicies/{policyName}` — details of one backup policy. */
  async protectionPoliciesGet(params: PolicyScope, options: RequestOptions = {}): Promise<ProtectionPolicyResource> {
    return this.send<ProtectionPolicyResource>("GET", POLICY, params, undefined, undefined, options);
  }

  /** `PUT .../backupPolicies/{policyName}` — create or modify a backup policy. */
  async protectionPoliciesCreateOrUpdate(
    params: PolicyScope,
    body: ProtectionPolicyResource,
    options: RequestOptions = {}
  ): Promise<ProtectionPolicyResource> {
    return this.send<ProtectionPolicyResource>("PUT", POLICY, params, undefined, body, options);
  }

  /** `GET .../backupPolicies/{policyName}/operationResults/{operationId}` — policy operation result. */
  async protectionPolicyOperationResultsGet(
    params: PolicyScope & OperationScope,
    options: RequestOptions = {}
  ): Promise<ProtectionPolicyResource> {
    return this.send<ProtectionPolicyResource>(
      "GET",
      `${POLICY}/operationResults/{operationId}`,
      params,
      undefined,
      undefined,
      options
    );
  }

  /** `GET .../backupPolicies/{policyName}/operations/{operationId}` — policy operation status. */
  async protectionPolicyOperationStatusesGet(
    params: PolicyScope & OperationScope,
    options: RequestOptions = {}
  ): Promise<OperationStatus> {
    return this.send<OperationStatus>(
      "GET",
      `${POLICY}/operations/{operationId}`,
      params,
      undefined,
      undefined,
      options
    );
  }

  /** `GET .../backupProtectableItems` — pageable list of protectable items. */
  async protectableItemsList(
    params: VaultScope & ListQuery,
    options: RequestOptions = {}
  ): Promise<WorkloadProtectableItemResourceList> {
    return this.send<WorkloadProtectableItemResourceList>(
      "GET",
      `${VAULT}/backupProtectableItems`,
      params,
      listQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../backupProtectedItems` — pageable list of protected items. */
  async protectedItemsList(
    params: VaultScope & ListQuery,
    options: RequestOptions = {}
  ): Promise<ProtectedItemResourceList> {
    return this.send<ProtectedItemResourceList>(
      "GET",
      `${VAULT}/backupProtectedItems`,
      params,
      listQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../backupProtectionContainers` — containers registered to the vault. */
  async protectionContainersList(
    params: VaultScope & ListQuery,
    options: RequestOptions = {}
  ): Promise<ProtectionContainerResourceList> {
    return this.send<ProtectionContainerResourceList>(
      "GET",
      `${VAULT}/backupProtectionContainers`,
      params,
      listQuery(params),
      undefined,
      options
    );
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async send<T>(
    method: string,
    pathTemplate: string,
    pathParams: object,
    query: Record<string, QueryValue> | undefined,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams as Record<string, PathValue | undefined>, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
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
