/**
 * Zero-dependency TypeScript SDK for the Azure Recovery Services Backup API
 * (`apisguru-apis-azure.com-recoveryservicesbackup-2016-06-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const V =
  "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}";
const F = `${V}/backupFabrics/{fabricName}`;
const C = `${F}/protectionContainers/{containerName}`;
const I = `${C}/protectedItems/{protectedItemName}`;
const R = `${I}/recoveryPoints/{recoveryPointId}`;
const Y = `${V}/backupPolicies/{policyName}`;
const J = `${V}/backupJobs/{jobName}`;

function ep(method: string, base: string, operationId: string, suffix = ""): EndpointSpec {
  return { method, path: base + suffix, operationId };
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  ep("GET", V, "BackupEngines_Get", "/backupEngines"),
  ep("GET", F, "ProtectionContainerRefreshOperationResults_Get", "/operationResults/{operationId}"),
  ep("GET", C, "ProtectionContainers_Get"),
  ep("GET", C, "ProtectionContainerOperationResults_Get", "/operationResults/{operationId}"),
  ep("DELETE", I, "ProtectedItems_Delete"),
  ep("GET", I, "ProtectedItems_Get"),
  ep("PUT", I, "ProtectedItems_CreateOrUpdate"),
  ep("POST", I, "Backups_Trigger", "/backup"),
  ep("GET", I, "ProtectedItemOperationResults_Get", "/operationResults/{operationId}"),
  ep("GET", I, "ProtectedItemOperationStatuses_Get", "/operationsStatus/{operationId}"),
  ep("GET", I, "RecoveryPoints_List", "/recoveryPoints"),
  ep("GET", R, "RecoveryPoints_Get"),
  ep("POST", R, "ItemLevelRecoveryConnections_Provision", "/provisionInstantItemRecovery"),
  ep("POST", R, "Restores_Trigger", "/restore"),
  ep("POST", R, "ItemLevelRecoveryConnections_Revoke", "/revokeInstantItemRecovery"),
  ep("POST", F, "ProtectionContainers_Refresh", "/refreshContainers"),
  ep("GET", V, "Jobs_List", "/backupJobs"),
  ep("GET", V, "ExportJobsOperationResults_Get", "/backupJobs/operationResults/{operationId}"),
  ep("GET", J, "JobDetails_Get"),
  ep("POST", J, "JobCancellations_Trigger", "/cancel"),
  ep("GET", J, "JobOperationResults_Get", "/operationResults/{operationId}"),
  ep("POST", V, "Jobs_Export", "/backupJobsExport"),
  ep("GET", V, "BackupOperationResults_Get", "/backupOperationResults/{operationId}"),
  ep("GET", V, "BackupOperationStatuses_Get", "/backupOperations/{operationId}"),
  ep("GET", V, "ProtectionPolicies_List", "/backupPolicies"),
  ep("DELETE", Y, "ProtectionPolicies_Delete"),
  ep("GET", Y, "ProtectionPolicies_Get"),
  ep("PUT", Y, "ProtectionPolicies_CreateOrUpdate"),
  ep("GET", Y, "ProtectionPolicyOperationResults_Get", "/operationResults/{operationId}"),
  ep("GET", Y, "ProtectionPolicyOperationStatuses_Get", "/operations/{operationId}"),
  ep("GET", V, "ProtectableItems_List", "/backupProtectableItems"),
  ep("GET", V, "ProtectedItems_List", "/backupProtectedItems"),
  ep("GET", V, "ProtectionContainers_List", "/backupProtectionContainers"),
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

const HOST = "https://management.azure.com";
const VERSION = "2016-06-01";
const RETRY: ReadonlySet<number> = new Set([429, 502, 503, 504]);

const sleep = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

function header(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function segment(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    if (ok) throw new ApiError("Malformed JSON response", status, text);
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
 * const client = new OrchidClient({ accessToken, subscriptionId });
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
    this.baseUrl = options.baseUrl ?? HOST;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    template: string,
    params: Record<string, PathValue | undefined> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const path = template.replace(/\{([^}]+)\}/g, (_m, key: string) => {
      const value = key === "subscriptionId" && params[key] === undefined ? this.subscriptionId : params[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return segment(value);
    });
    const prefix = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${prefix}${path.startsWith("/") ? path : `/${path}`}`);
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
  backupEnginesGet(p: VaultScope & ListQuery, o: RequestOptions = {}): Promise<BackupEngineBaseResourceList> {
    return this.req(0, p, listQuery(p), undefined, o);
  }

  /** `GET .../backupFabrics/{fabricName}/operationResults/{operationId}` — refresh operation result. */
  protectionContainerRefreshOperationResultsGet(p: FabricScope & OperationScope, o: RequestOptions = {}): Promise<void> {
    return this.req(1, p, undefined, undefined, o);
  }

  /** `GET .../protectionContainers/{containerName}` — details of one registered container. */
  protectionContainersGet(p: ContainerScope, o: RequestOptions = {}): Promise<ProtectionContainerResource> {
    return this.req(2, p, undefined, undefined, o);
  }

  /** `GET .../protectionContainers/{containerName}/operationResults/{operationId}` — container operation result. */
  protectionContainerOperationResultsGet(
    p: ContainerScope & OperationScope,
    o: RequestOptions = {}
  ): Promise<ProtectionContainerResource> {
    return this.req(3, p, undefined, undefined, o);
  }

  /** `DELETE .../protectedItems/{protectedItemName}` — disable backup for one item. */
  protectedItemsDelete(p: ItemScope, o: RequestOptions = {}): Promise<void> {
    return this.req(4, p, undefined, undefined, o);
  }

  /** `GET .../protectedItems/{protectedItemName}` — details of one backup item. */
  protectedItemsGet(p: ItemScope & { readonly expand?: string }, o: RequestOptions = {}): Promise<ProtectedItemResource> {
    return this.req(5, p, { "$filter": p.expand }, undefined, o);
  }

  /** `PUT .../protectedItems/{protectedItemName}` — enable or update an item's backup. */
  protectedItemsCreateOrUpdate(p: ItemScope, body: ProtectedItemResource, o: RequestOptions = {}): Promise<void> {
    return this.req(6, p, undefined, body, o);
  }

  /** `POST .../protectedItems/{protectedItemName}/backup` — trigger a backup job. */
  backupsTrigger(p: ItemScope, body: BackupRequestResource, o: RequestOptions = {}): Promise<void> {
    return this.req(7, p, undefined, body, o);
  }

  /** `GET .../protectedItems/{protectedItemName}/operationResults/{operationId}` — item operation result. */
  protectedItemOperationResultsGet(
    p: ItemScope & OperationScope,
    o: RequestOptions = {}
  ): Promise<ProtectedItemResource> {
    return this.req(8, p, undefined, undefined, o);
  }

  /** `GET .../protectedItems/{protectedItemName}/operationsStatus/{operationId}` — item operation status. */
  protectedItemOperationStatusesGet(p: ItemScope & OperationScope, o: RequestOptions = {}): Promise<OperationStatus> {
    return this.req(9, p, undefined, undefined, o);
  }

  /** `GET .../protectedItems/{protectedItemName}/recoveryPoints` — list recovery points. */
  recoveryPointsList(p: ItemScope & ListQuery, o: RequestOptions = {}): Promise<RecoveryPointResourceList> {
    return this.req(10, p, listQuery(p), undefined, o);
  }

  /** `GET .../recoveryPoints/{recoveryPointId}` — one recovery point. */
  recoveryPointsGet(p: RecoveryPointScope, o: RequestOptions = {}): Promise<RecoveryPointResource> {
    return this.req(11, p, undefined, undefined, o);
  }

  /** `POST .../recoveryPoints/{recoveryPointId}/provisionInstantItemRecovery` — provision iSCSI script. */
  itemLevelRecoveryConnectionsProvision(
    p: RecoveryPointScope,
    body: ILRRequestResource,
    o: RequestOptions = {}
  ): Promise<void> {
    return this.req(12, p, undefined, body, o);
  }

  /** `POST .../recoveryPoints/{recoveryPointId}/restore` — restore backup data. */
  restoresTrigger(p: RecoveryPointScope, body: RestoreRequestResource, o: RequestOptions = {}): Promise<void> {
    return this.req(13, p, undefined, body, o);
  }

  /** `POST .../recoveryPoints/{recoveryPointId}/revokeInstantItemRecovery` — revoke the iSCSI connection. */
  itemLevelRecoveryConnectionsRevoke(p: RecoveryPointScope, o: RequestOptions = {}): Promise<void> {
    return this.req(14, p, undefined, undefined, o);
  }

  /** `POST .../backupFabrics/{fabricName}/refreshContainers` — discover protectable containers. */
  protectionContainersRefresh(p: FabricScope, o: RequestOptions = {}): Promise<void> {
    return this.req(15, p, undefined, undefined, o);
  }

  /** `GET .../backupJobs` — pageable list of jobs. */
  jobsList(p: VaultScope & ListQuery, o: RequestOptions = {}): Promise<JobResourceList> {
    return this.req(16, p, listQuery(p), undefined, o);
  }

  /** `GET .../backupJobs/operationResults/{operationId}` — export job result. */
  exportJobsOperationResultsGet(
    p: VaultScope & OperationScope,
    o: RequestOptions = {}
  ): Promise<OperationResultInfoBaseResource> {
    return this.req(17, p, undefined, undefined, o);
  }

  /** `GET .../backupJobs/{jobName}` — extended job information. */
  jobDetailsGet(p: JobScope, o: RequestOptions = {}): Promise<JobResource> {
    return this.req(18, p, undefined, undefined, o);
  }

  /** `POST .../backupJobs/{jobName}/cancel` — cancel a running job. */
  jobCancellationsTrigger(p: JobScope, o: RequestOptions = {}): Promise<void> {
    return this.req(19, p, undefined, undefined, o);
  }

  /** `GET .../backupJobs/{jobName}/operationResults/{operationId}` — job operation result. */
  jobOperationResultsGet(p: JobScope & OperationScope, o: RequestOptions = {}): Promise<void> {
    return this.req(20, p, undefined, undefined, o);
  }

  /** `POST .../backupJobsExport` — export jobs to a SAS URL. */
  jobsExport(p: VaultScope & ListQuery, o: RequestOptions = {}): Promise<void> {
    return this.req(21, p, listQuery(p), undefined, o);
  }

  /** `GET .../backupOperationResults/{operationId}` — status of a delete operation. */
  backupOperationResultsGet(p: VaultScope & OperationScope, o: RequestOptions = {}): Promise<void> {
    return this.req(22, p, undefined, undefined, o);
  }

  /** `GET .../backupOperations/{operationId}` — status of an asynchronous operation. */
  backupOperationStatusesGet(p: VaultScope & OperationScope, o: RequestOptions = {}): Promise<OperationStatus> {
    return this.req(23, p, undefined, undefined, o);
  }

  /** `GET .../backupPolicies` — list backup policies of the vault. */
  protectionPoliciesList(p: VaultScope & ListQuery, o: RequestOptions = {}): Promise<ProtectionPolicyResourceList> {
    return this.req(24, p, listQuery(p), undefined, o);
  }

  /** `DELETE .../backupPolicies/{policyName}` — delete one backup policy. */
  protectionPoliciesDelete(p: PolicyScope, o: RequestOptions = {}): Promise<void> {
    return this.req(25, p, undefined, undefined, o);
  }

  /** `GET .../backupPolicies/{policyName}` — details of one backup policy. */
  protectionPoliciesGet(p: PolicyScope, o: RequestOptions = {}): Promise<ProtectionPolicyResource> {
    return this.req(26, p, undefined, undefined, o);
  }

  /** `PUT .../backupPolicies/{policyName}` — create or modify a backup policy. */
  protectionPoliciesCreateOrUpdate(
    p: PolicyScope,
    body: ProtectionPolicyResource,
    o: RequestOptions = {}
  ): Promise<ProtectionPolicyResource> {
    return this.req(27, p, undefined, body, o);
  }

  /** `GET .../backupPolicies/{policyName}/operationResults/{operationId}` — policy operation result. */
  protectionPolicyOperationResultsGet(
    p: PolicyScope & OperationScope,
    o: RequestOptions = {}
  ): Promise<ProtectionPolicyResource> {
    return this.req(28, p, undefined, undefined, o);
  }

  /** `GET .../backupPolicies/{policyName}/operations/{operationId}` — policy operation status. */
  protectionPolicyOperationStatusesGet(p: PolicyScope & OperationScope, o: RequestOptions = {}): Promise<OperationStatus> {
    return this.req(29, p, undefined, undefined, o);
  }

  /** `GET .../backupProtectableItems` — pageable list of protectable items. */
  protectableItemsList(p: VaultScope & ListQuery, o: RequestOptions = {}): Promise<WorkloadProtectableItemResourceList> {
    return this.req(30, p, listQuery(p), undefined, o);
  }

  /** `GET .../backupProtectedItems` — pageable list of protected items. */
  protectedItemsList(p: VaultScope & ListQuery, o: RequestOptions = {}): Promise<ProtectedItemResourceList> {
    return this.req(31, p, listQuery(p), undefined, o);
  }

  /** `GET .../backupProtectionContainers` — containers registered to the vault. */
  protectionContainersList(p: VaultScope & ListQuery, o: RequestOptions = {}): Promise<ProtectionContainerResourceList> {
    return this.req(32, p, listQuery(p), undefined, o);
  }

  private async resolveToken(): Promise<string | undefined> {
    return typeof this.accessToken === "function" ? await this.accessToken() : this.accessToken;
  }

  private async req<T>(
    index: number,
    params: object,
    query: Record<string, QueryValue> | undefined,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const endpoint = SDK_ENDPOINTS[index]!;
    const url = this.buildUrl(endpoint.path, params as Record<string, PathValue | undefined>, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    const payload = body === undefined ? undefined : JSON.stringify(body);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers: Record<string, string> = { Accept: "application/json" };
        for (const [key, value] of Object.entries(this.headers)) {
          headers[key] = header(value);
        }
        if (payload !== undefined) {
          headers["Content-Type"] = "application/json";
        }
        const token = await this.resolveToken();
        if (token) {
          headers.Authorization = header(`Bearer ${token}`);
        }

        const response = await this.fetchFn(url, {
          method: endpoint.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text(), response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (!RETRY.has(response.status) || attempt >= this.maxRetries) {
          throw new ApiError(`HTTP ${response.status} for ${endpoint.method} ${endpoint.path}`, response.status, parsed);
        }
        const retryAfter = Number(response.headers.get("Retry-After") ?? 0);
        await sleep(retryAfter > 0 ? Math.min(retryAfter * 1e3, 2e3) : this.baseDelayMs * (attempt + 1));
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
