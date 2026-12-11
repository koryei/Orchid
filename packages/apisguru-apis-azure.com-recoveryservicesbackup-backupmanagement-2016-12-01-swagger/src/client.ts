/**
 * Zero-dependency TypeScript SDK for the Azure Recovery Services Backup
 * management API (`apisguru-apis-azure.com-recoveryservicesbackup-backupmanagement-2016-12-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import {
  bounded,
  redact,
  safeError,
  safeHeaderName,
  safeHeaderValue,
  safeKey,
  safePayload,
  safeSegment,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Vault scope shared by every operation of the document. */
const V =
  "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}";

/** Container scope. */
const C = `${V}/backupFabrics/{fabricName}/protectionContainers/{containerName}`;

/** Protected item scope. */
const I = `${C}/protectedItems/{protectedItemName}`;

/** Recovery point scope. */
const R = `${I}/recoveryPoints/{recoveryPointId}`;

/** Operation result scope. */
const O = "/operationResults/{operationId}";

/** Route table: `[method, path template, operationId]` for every OpenAPI operation. */
const ROUTES: readonly (readonly [string, string, string])[] = [
  ["GET", `${V}/backupEngines`, "BackupEngines_List"],
  ["GET", `${V}/backupEngines/{backupEngineName}`, "BackupEngines_Get"],
  ["GET", `${V}/backupFabrics/{fabricName}${O}`, "ProtectionContainerRefreshOperationResults_Get"],
  ["GET", C, "ProtectionContainers_Get"],
  ["GET", `${C}${O}`, "ProtectionContainerOperationResults_Get"],
  ["DELETE", I, "ProtectedItems_Delete"],
  ["GET", I, "ProtectedItems_Get"],
  ["PUT", I, "ProtectedItems_CreateOrUpdate"],
  ["POST", `${I}/backup`, "Backups_Trigger"],
  ["GET", `${I}${O}`, "ProtectedItemOperationResults_Get"],
  ["GET", `${I}/operationsStatus/{operationId}`, "ProtectedItemOperationStatuses_Get"],
  ["GET", `${I}/recoveryPoints`, "RecoveryPoints_List"],
  ["GET", R, "RecoveryPoints_Get"],
  ["POST", `${R}/provisionInstantItemRecovery`, "ItemLevelRecoveryConnections_Provision"],
  ["POST", `${R}/restore`, "Restores_Trigger"],
  ["POST", `${R}/revokeInstantItemRecovery`, "ItemLevelRecoveryConnections_Revoke"],
  ["POST", `${V}/backupFabrics/{fabricName}/refreshContainers`, "ProtectionContainers_Refresh"],
  ["GET", `${V}/backupJobs${O}`, "ExportJobsOperationResults_Get"],
  ["POST", `${V}/backupJobs/{jobName}/cancel`, "JobCancellations_Trigger"],
  ["GET", `${V}/backupJobs/{jobName}${O}`, "JobOperationResults_Get"],
  ["POST", `${V}/backupJobsExport`, "Jobs_Export"],
  ["GET", `${V}/backupOperationResults/{operationId}`, "BackupOperationResults_Get"],
  ["GET", `${V}/backupOperations/{operationId}`, "BackupOperationStatuses_Get"],
  ["GET", `${V}/backupPolicies`, "BackupPolicies_List"],
  ["DELETE", `${V}/backupPolicies/{policyName}`, "ProtectionPolicies_Delete"],
  ["GET", `${V}/backupPolicies/{policyName}`, "ProtectionPolicies_Get"],
  ["PUT", `${V}/backupPolicies/{policyName}`, "ProtectionPolicies_CreateOrUpdate"],
  ["GET", `${V}/backupPolicies/{policyName}${O}`, "ProtectionPolicyOperationResults_Get"],
  ["GET", `${V}/backupPolicies/{policyName}/operations/{operationId}`, "ProtectionPolicyOperationStatuses_Get"],
  ["GET", `${V}/backupProtectableItems`, "BackupProtectableItems_List"],
  ["GET", `${V}/backupProtectedItems`, "BackupProtectedItems_List"],
  ["GET", `${V}/backupProtectionContainers`, "BackupProtectionContainers_List"],
  ["POST", `${V}/backupSecurityPIN`, "SecurityPINs_Get"],
  ["GET", `${V}/backupUsageSummaries`, "BackupUsageSummaries_List"],
  ["GET", `${V}/backupconfig/vaultconfig`, "BackupResourceVaultConfigs_Get"],
  ["PATCH", `${V}/backupconfig/vaultconfig`, "BackupResourceVaultConfigs_Update"],
  ["GET", `${V}/backupstorageconfig/vaultstorageconfig`, "BackupResourceStorageConfigs_Get"],
  ["PATCH", `${V}/backupstorageconfig/vaultstorageconfig`, "BackupResourceStorageConfigs_Update"],
];

/** 100% of the operations defined in the backup management OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query-string bag. */
type Query = Record<string, QueryValue>;

/** ARM resource envelope shared by every backup resource. */
export interface Resource {
  readonly eTag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Base for all lists of resources. */
export interface ResourceList {
  readonly nextLink?: string;
}

/** Generic ARM payload with an untyped `properties` bag. */
export interface ResourceOf<Props> extends Resource {
  readonly properties?: Props;
}

/** Generic pageable ARM list payload. */
export interface ResourceListOf<Item> extends ResourceList {
  readonly value?: readonly Item[];
}

/** Base backup engine. */
export interface BackupEngineBase {
  readonly azureBackupAgentVersion?: string;
  readonly backupEngineId?: string;
  readonly backupEngineState?: string;
  readonly backupEngineType?: string;
  readonly backupManagementType?: string;
  readonly canReRegister?: boolean;
  readonly dpmVersion?: string;
  readonly extendedInfo?: BackupEngineExtendedInfo;
  readonly friendlyName?: string;
  readonly healthStatus?: string;
  readonly isAzureBackupAgentUpgradeAvailable?: boolean;
  readonly isDPMUpgradeAvailable?: boolean;
  readonly registrationStatus?: string;
}

/** Additional information on a backup engine. */
export interface BackupEngineExtendedInfo {
  readonly availableDiskSpace?: number;
  readonly azureProtectedInstances?: number;
  readonly databaseName?: string;
  readonly diskCount?: number;
  readonly protectedItemsCount?: number;
  readonly protectedServersCount?: number;
  readonly refreshedAt?: string;
  readonly usedDiskSpace?: number;
}

/** Base class for containers holding backup items. */
export interface ProtectionContainer {
  readonly backupManagementType?: string;
  readonly containerType?: string;
  readonly friendlyName?: string;
  readonly healthStatus?: string;
  readonly protectableObjectType?: string;
  readonly registrationStatus?: string;
}

/** Base class for backup items. */
export interface ProtectedItem {
  readonly backupManagementType?: string;
  readonly containerName?: string;
  readonly lastRecoveryPoint?: string;
  readonly policyId?: string;
  readonly protectedItemType?: string;
  readonly sourceResourceId?: string;
  readonly workloadType?: string;
}

/** Base class for backup copies. */
export interface RecoveryPoint {
  readonly objectType?: string;
}

/** Base class for backup requests. */
export interface BackupRequest {
  readonly objectType?: string;
}

/** Parameters to restore files/folders. */
export interface IlrRequest {
  readonly objectType?: string;
}

/** Base class for restore requests. */
export interface RestoreRequest {
  readonly objectType?: string;
}

/** Base class for backup policies. */
export interface ProtectionPolicy {
  readonly backupManagementType?: string;
  readonly protectedItemsCount?: number;
}

/** Base class for vault config. */
export interface BackupResourceVaultConfig {
  readonly enhancedSecurityState?: string;
  readonly storageType?: string;
  readonly storageTypeState?: string;
}

/** Resource storage details. */
export interface BackupResourceConfig {
  readonly storageType?: string;
  readonly storageTypeState?: string;
}

/** Operation status payload. */
export interface OperationStatus {
  readonly endTime?: string;
  readonly error?: OperationStatusError;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: OperationStatusExtendedInfo;
  readonly startTime?: string;
  readonly status?: string;
}

/** Error information associated with an operation status call. */
export interface OperationStatusError {
  readonly code?: string;
  readonly message?: string;
}

/** Base class for additional operation status information. */
export interface OperationStatusExtendedInfo {
  readonly objectType?: string;
}

/** Base class for operation result info. */
export interface OperationResultInfoBase {
  readonly objectType?: string;
}

/** Token information, including the vault security PIN. */
export interface TokenInformation {
  readonly expiryTimeInUtcTicks?: number;
  readonly securityPIN?: string;
  readonly token?: string;
}

/** Backup management usage of a vault. */
export interface BackupManagementUsage {
  readonly currentValue?: number;
  readonly limit?: number;
  readonly name?: NameInfo;
  readonly nextResetTime?: string;
  readonly quotaPeriod?: string;
  readonly unit?: string;
}

/** The name of a usage entry. */
export interface NameInfo {
  readonly localizedValue?: string;
  readonly value?: string;
}

/** Backup management usage for a vault. */
export interface BackupManagementUsageList {
  readonly value?: readonly BackupManagementUsage[];
}

/** OData filter options accepted by the paged list operations. */
export interface FilterOptions {
  readonly filter?: string;
  readonly skipToken?: string;
}

/** Path parameters shared by every operation of this API. */
export interface VaultParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly vaultName: string;
}

/** Path parameters identifying a fabric. */
export interface FabricParams extends VaultParams {
  readonly fabricName: string;
}

/** Path parameters identifying a container. */
export interface ContainerParams extends FabricParams {
  readonly containerName: string;
}

/** Path parameters identifying a protected item. */
export interface ProtectedItemParams extends ContainerParams {
  readonly protectedItemName: string;
}

/** Path parameters identifying a recovery point. */
export interface RecoveryPointParams extends ProtectedItemParams {
  readonly recoveryPointId: string;
}

/** Path parameters identifying an asynchronous operation. */
export interface OperationParams extends VaultParams {
  readonly operationId: string;
}

/** Constructor options for {@link BackupManagementClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2016-12-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /**
   * OAuth refresh callback invoked at most once per 401 storm. Concurrent
   * requests awaiting a refresh share a single in-flight promise so the
   * refresh endpoint is never raced.
   */
  refreshToken?: () => Promise<string>;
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

/** Options for operations returning no body. */
export interface AcceptedResult {
  readonly status: number;
  readonly location?: string;
  readonly retryAfter?: string;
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
const DEFAULT_API_VERSION = "2016-12-01";
const RETRYABLE: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Query;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Parse a base URL, rejecting non-HTTP protocols and embedded credentials. */
function parseBase(baseUrl: string): URL {
  const parsed = new URL(baseUrl);
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${parsed.protocol}`);
  }
  if (parsed.username.length > 0 || parsed.password.length > 0) {
    throw new Error("Base URL must not embed credentials");
  }
  return parsed;
}

/** Substitute and encode every `{param}` of a path template. */
function fill(template: string, params: object): string {
  const values: Record<string, string> = {};
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string") {
      values[key] = value;
    }
  }
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = values[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(safeSegment(key, value));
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

/** `$filter` only. */
const fq = (params: FilterOptions): Query => ({ "$filter": params.filter });

/** `$filter` plus `$skipToken`. */
const lq = (params: FilterOptions): Query => ({ "$filter": params.filter, "$skipToken": params.skipToken });

/**
 * Typed client for the Azure Recovery Services Backup management API.
 *
 * @example
 * const client = new BackupManagementClient({ token: process.env.AZURE_TOKEN });
 * const engines = await client.backupEnginesList({ subscriptionId, resourceGroupName, vaultName });
 */
export class BackupManagementClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private token: string | undefined;
  private readonly refreshToken: (() => Promise<string>) | undefined;
  private refreshing: Promise<string> | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly origin: string;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    const base = parseBase(options.baseUrl ?? DEFAULT_BASE_URL);
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.origin = base.origin;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token === undefined ? undefined : safeHeaderValue(options.token);
    this.refreshToken = options.refreshToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Query): URL {
    if (!path.startsWith("/") || path.includes("//") || path.includes("..") || path.includes("\\")) {
      throw new Error("Invalid endpoint path");
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${path}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.username.length > 0 || url.password.length > 0) {
      throw new Error("URL must not embed credentials");
    }
    if (url.origin !== this.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(safeKey(key), bounded(key, String(value)));
      }
    }
    return url;
  }

  /** `GET .../backupEngines` - list backup management servers registered to a vault. */
  async backupEnginesList(
    params: VaultParams & FilterOptions,
    options: RequestOptions = {}
  ): Promise<ResourceListOf<ResourceOf<BackupEngineBase>>> {
    return this.json("GET", `${V}/backupEngines`, params, options, lq(params));
  }

  /** `GET .../backupEngines/{backupEngineName}` - get a registered backup management server. */
  async backupEnginesGet(
    params: VaultParams & FilterOptions & { backupEngineName: string },
    options: RequestOptions = {}
  ): Promise<ResourceOf<BackupEngineBase>> {
    return this.json("GET", `${V}/backupEngines/{backupEngineName}`, params, options, lq(params));
  }

  /** `GET .../backupFabrics/{fabricName}/operationResults/{operationId}` - refresh operation result. */
  async protectionContainerRefreshOperationResultsGet(
    params: FabricParams & { operationId: string },
    options: RequestOptions = {}
  ): Promise<AcceptedResult> {
    return this.accepted("GET", `${V}/backupFabrics/{fabricName}${O}`, params, options);
  }

  /** `GET .../protectionContainers/{containerName}` - container details. */
  async protectionContainersGet(
    params: ContainerParams,
    options: RequestOptions = {}
  ): Promise<ResourceOf<ProtectionContainer>> {
    return this.json("GET", C, params, options);
  }

  /** `GET .../protectionContainers/{containerName}/operationResults/{operationId}`. */
  async protectionContainerOperationResultsGet(
    params: ContainerParams & { operationId: string },
    options: RequestOptions = {}
  ): Promise<ResourceOf<ProtectionContainer>> {
    return this.json("GET", `${C}${O}`, params, options);
  }

  /** `DELETE .../protectedItems/{protectedItemName}` - disable backup of an item. */
  async protectedItemsDelete(params: ProtectedItemParams, options: RequestOptions = {}): Promise<AcceptedResult> {
    return this.accepted("DELETE", I, params, options);
  }

  /** `GET .../protectedItems/{protectedItemName}` - backed up item details. */
  async protectedItemsGet(
    params: ProtectedItemParams & FilterOptions,
    options: RequestOptions = {}
  ): Promise<ResourceOf<ProtectedItem>> {
    return this.json("GET", I, params, options, fq(params));
  }

  /** `PUT .../protectedItems/{protectedItemName}` - enable backup or modify the policy. */
  async protectedItemsCreateOrUpdate(
    params: ProtectedItemParams,
    body: ResourceOf<ProtectedItem>,
    options: RequestOptions = {}
  ): Promise<AcceptedResult> {
    return this.accepted("PUT", I, params, options, undefined, body);
  }

  /** `POST .../protectedItems/{protectedItemName}/backup` - trigger a backup. */
  async backupsTrigger(
    params: ProtectedItemParams,
    body: ResourceOf<BackupRequest>,
    options: RequestOptions = {}
  ): Promise<AcceptedResult> {
    return this.accepted("POST", `${I}/backup`, params, options, undefined, body);
  }

  /** `GET .../protectedItems/{protectedItemName}/operationResults/{operationId}`. */
  async protectedItemOperationResultsGet(
    params: ProtectedItemParams & { operationId: string },
    options: RequestOptions = {}
  ): Promise<ResourceOf<ProtectedItem>> {
    return this.json("GET", `${I}${O}`, params, options);
  }

  /** `GET .../protectedItems/{protectedItemName}/operationsStatus/{operationId}`. */
  async protectedItemOperationStatusesGet(
    params: ProtectedItemParams & { operationId: string },
    options: RequestOptions = {}
  ): Promise<OperationStatus> {
    return this.json("GET", `${I}/operationsStatus/{operationId}`, params, options);
  }

  /** `GET .../protectedItems/{protectedItemName}/recoveryPoints` - list backup copies. */
  async recoveryPointsList(
    params: ProtectedItemParams & FilterOptions,
    options: RequestOptions = {}
  ): Promise<ResourceListOf<ResourceOf<RecoveryPoint>>> {
    return this.json("GET", `${I}/recoveryPoints`, params, options, fq(params));
  }

  /** `GET .../recoveryPoints/{recoveryPointId}` - details of one backup copy. */
  async recoveryPointsGet(
    params: RecoveryPointParams,
    options: RequestOptions = {}
  ): Promise<ResourceOf<RecoveryPoint>> {
    return this.json("GET", R, params, options);
  }

  /** `POST .../recoveryPoints/{recoveryPointId}/provisionInstantItemRecovery`. */
  async itemLevelRecoveryConnectionsProvision(
    params: RecoveryPointParams,
    body: ResourceOf<IlrRequest>,
    options: RequestOptions = {}
  ): Promise<AcceptedResult> {
    return this.accepted("POST", `${R}/provisionInstantItemRecovery`, params, options, undefined, body);
  }

  /** `POST .../recoveryPoints/{recoveryPointId}/restore` - restore backed up data. */
  async restoresTrigger(
    params: RecoveryPointParams,
    body: ResourceOf<RestoreRequest>,
    options: RequestOptions = {}
  ): Promise<AcceptedResult> {
    return this.accepted("POST", `${R}/restore`, params, options, undefined, body);
  }

  /** `POST .../recoveryPoints/{recoveryPointId}/revokeInstantItemRecovery`. */
  async itemLevelRecoveryConnectionsRevoke(
    params: RecoveryPointParams,
    options: RequestOptions = {}
  ): Promise<AcceptedResult> {
    return this.accepted("POST", `${R}/revokeInstantItemRecovery`, params, options);
  }

  /** `POST .../backupFabrics/{fabricName}/refreshContainers` - discover containers. */
  async protectionContainersRefresh(params: FabricParams, options: RequestOptions = {}): Promise<AcceptedResult> {
    return this.accepted("POST", `${V}/backupFabrics/{fabricName}/refreshContainers`, params, options);
  }

  /** `GET .../backupJobs/operationResults/{operationId}` - export jobs operation result. */
  async exportJobsOperationResultsGet(
    params: OperationParams,
    options: RequestOptions = {}
  ): Promise<ResourceOf<OperationResultInfoBase>> {
    return this.json("GET", `${V}/backupJobs${O}`, params, options);
  }

  /** `POST .../backupJobs/{jobName}/cancel` - cancel a job. */
  async jobCancellationsTrigger(
    params: VaultParams & { jobName: string },
    options: RequestOptions = {}
  ): Promise<AcceptedResult> {
    return this.accepted("POST", `${V}/backupJobs/{jobName}/cancel`, params, options);
  }

  /** `GET .../backupJobs/{jobName}/operationResults/{operationId}` - job operation result. */
  async jobOperationResultsGet(
    params: VaultParams & { jobName: string; operationId: string },
    options: RequestOptions = {}
  ): Promise<AcceptedResult> {
    return this.accepted("GET", `${V}/backupJobs/{jobName}${O}`, params, options);
  }

  /** `POST .../backupJobsExport` - trigger export of jobs. */
  async jobsExport(params: VaultParams & FilterOptions, options: RequestOptions = {}): Promise<AcceptedResult> {
    return this.accepted("POST", `${V}/backupJobsExport`, params, options, fq(params));
  }

  /** `GET .../backupOperationResults/{operationId}` - status of a delete operation. */
  async backupOperationResultsGet(
    params: OperationParams,
    options: RequestOptions = {}
  ): Promise<AcceptedResult> {
    return this.accepted("GET", `${V}/backupOperationResults/{operationId}`, params, options);
  }

  /** `GET .../backupOperations/{operationId}` - status of an async operation. */
  async backupOperationStatusesGet(params: OperationParams, options: RequestOptions = {}): Promise<OperationStatus> {
    return this.json("GET", `${V}/backupOperations/{operationId}`, params, options);
  }

  /** `GET .../backupPolicies` - list backup policies of the vault. */
  async backupPoliciesList(
    params: VaultParams & FilterOptions,
    options: RequestOptions = {}
  ): Promise<ResourceListOf<ResourceOf<ProtectionPolicy>>> {
    return this.json("GET", `${V}/backupPolicies`, params, options, fq(params));
  }

  /** `DELETE .../backupPolicies/{policyName}` - delete a backup policy. */
  async protectionPoliciesDelete(
    params: VaultParams & { policyName: string },
    options: RequestOptions = {}
  ): Promise<AcceptedResult> {
    return this.accepted("DELETE", `${V}/backupPolicies/{policyName}`, params, options);
  }

  /** `GET .../backupPolicies/{policyName}` - details of one backup policy. */
  async protectionPoliciesGet(
    params: VaultParams & { policyName: string },
    options: RequestOptions = {}
  ): Promise<ResourceOf<ProtectionPolicy>> {
    return this.json("GET", `${V}/backupPolicies/{policyName}`, params, options);
  }

  /** `PUT .../backupPolicies/{policyName}` - create or modify a backup policy. */
  async protectionPoliciesCreateOrUpdate(
    params: VaultParams & { policyName: string },
    body: ResourceOf<ProtectionPolicy>,
    options: RequestOptions = {}
  ): Promise<ResourceOf<ProtectionPolicy>> {
    const data = await this.json<ResourceOf<ProtectionPolicy> | undefined>(
      "PUT",
      `${V}/backupPolicies/{policyName}`,
      params,
      options,
      undefined,
      body
    );
    return data ?? { properties: undefined };
  }

  /** `GET .../backupPolicies/{policyName}/operationResults/{operationId}`. */
  async protectionPolicyOperationResultsGet(
    params: VaultParams & { policyName: string; operationId: string },
    options: RequestOptions = {}
  ): Promise<ResourceOf<ProtectionPolicy>> {
    return this.json("GET", `${V}/backupPolicies/{policyName}${O}`, params, options);
  }

  /** `GET .../backupPolicies/{policyName}/operations/{operationId}`. */
  async protectionPolicyOperationStatusesGet(
    params: VaultParams & { policyName: string; operationId: string },
    options: RequestOptions = {}
  ): Promise<OperationStatus> {
    return this.json("GET", `${V}/backupPolicies/{policyName}/operations/{operationId}`, params, options);
  }

  /** `GET .../backupProtectableItems` - pageable list of protectable objects. */
  async backupProtectableItemsList(
    params: VaultParams & FilterOptions,
    options: RequestOptions = {}
  ): Promise<ResourceListOf<Resource>> {
    return this.json("GET", `${V}/backupProtectableItems`, params, options, lq(params));
  }

  /** `GET .../backupProtectedItems` - pageable list of all backed up items. */
  async backupProtectedItemsList(
    params: VaultParams & FilterOptions,
    options: RequestOptions = {}
  ): Promise<ResourceListOf<ResourceOf<ProtectedItem>>> {
    return this.json("GET", `${V}/backupProtectedItems`, params, options, lq(params));
  }

  /** `GET .../backupProtectionContainers` - containers registered to the vault. */
  async backupProtectionContainersList(
    params: VaultParams & FilterOptions,
    options: RequestOptions = {}
  ): Promise<ResourceListOf<ResourceOf<ProtectionContainer>>> {
    return this.json("GET", `${V}/backupProtectionContainers`, params, options, fq(params));
  }

  /** `POST .../backupSecurityPIN` - get the vault security PIN. */
  async securityPINsGet(params: VaultParams, options: RequestOptions = {}): Promise<TokenInformation> {
    return this.json("POST", `${V}/backupSecurityPIN`, params, options);
  }

  /** `GET .../backupUsageSummaries` - backup management usage summaries. */
  async backupUsageSummariesList(
    params: VaultParams & FilterOptions,
    options: RequestOptions = {}
  ): Promise<BackupManagementUsageList> {
    return this.json("GET", `${V}/backupUsageSummaries`, params, options, lq(params));
  }

  /** `GET .../backupconfig/vaultconfig` - vault config. */
  async backupResourceVaultConfigsGet(
    params: VaultParams,
    options: RequestOptions = {}
  ): Promise<ResourceOf<BackupResourceVaultConfig>> {
    return this.json("GET", `${V}/backupconfig/vaultconfig`, params, options);
  }

  /** `PATCH .../backupconfig/vaultconfig` - update vault security config. */
  async backupResourceVaultConfigsUpdate(
    params: VaultParams,
    body: ResourceOf<BackupResourceVaultConfig>,
    options: RequestOptions = {}
  ): Promise<ResourceOf<BackupResourceVaultConfig>> {
    return this.json("PATCH", `${V}/backupconfig/vaultconfig`, params, options, undefined, body);
  }

  /** `GET .../backupstorageconfig/vaultstorageconfig` - storage config. */
  async backupResourceStorageConfigsGet(
    params: VaultParams,
    options: RequestOptions = {}
  ): Promise<ResourceOf<BackupResourceConfig>> {
    return this.json("GET", `${V}/backupstorageconfig/vaultstorageconfig`, params, options);
  }

  /** `PATCH .../backupstorageconfig/vaultstorageconfig` - update storage model type. */
  async backupResourceStorageConfigsUpdate(
    params: VaultParams,
    options: RequestOptions = {}
  ): Promise<AcceptedResult> {
    return this.accepted("PATCH", `${V}/backupstorageconfig/vaultstorageconfig`, params, options);
  }

  /** Dispatch one operation and decode its JSON body. */
  private async json<T>(
    method: string,
    template: string,
    params: object,
    options: RequestOptions,
    query?: Query,
    body?: unknown
  ): Promise<T> {
    const result = await this.send(method, fill(template, params), { query, body, signal: options.signal });
    return result.data as T;
  }

  /** Dispatch one operation and project its response headers. */
  private async accepted(
    method: string,
    template: string,
    params: object,
    options: RequestOptions,
    query?: Query,
    body?: unknown
  ): Promise<AcceptedResult> {
    const result = await this.send(method, fill(template, params), { query, body, signal: options.signal });
    const location = result.headers.get("Location");
    const retryAfter = result.headers.get("Retry-After");
    return {
      status: result.status,
      ...(location === null ? {} : { location }),
      ...(retryAfter === null ? {} : { retryAfter }),
    };
  }

  /**
   * Refresh the bearer token at most once per 401 storm.
   *
   * Callers that observed the same stale token await the same in-flight
   * promise, so a burst of concurrent 401s performs exactly one refresh.
   */
  private async refresh(failedToken: string | undefined): Promise<void> {
    if (this.token !== failedToken) {
      return;
    }
    const refresh = this.refreshToken;
    if (refresh === undefined) {
      return;
    }
    if (this.refreshing === undefined) {
      this.refreshing = (async (): Promise<string> => {
        const next = await refresh();
        this.token = safeHeaderValue(next);
        return this.token;
      })();
    }
    try {
      await this.refreshing;
    } finally {
      this.refreshing = undefined;
    }
  }

  /** Transport with timeout, abort forwarding, retry/backoff and 401 refresh. */
  private async send(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    if (options.body !== undefined) {
      safePayload(options.body);
    }
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
    let refreshed = false;

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      const token = this.token;
      try {
        const headers = new Headers({ Accept: "application/json" });
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(safeHeaderName(key), safeHeaderValue(value));
        }
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${safeHeaderValue(token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const data = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data };
        }
        if (response.status === 401 && !refreshed && this.refreshToken !== undefined && attempt < this.maxRetries) {
          refreshed = true;
          await this.refresh(token);
          continue;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(redact(`HTTP ${response.status} for ${method} ${path}`, token), response.status, data);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw safeError(error, token);
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new BackupManagementClient(options)`. */
export function createClient(options: ClientOptions = {}): BackupManagementClient {
  return new BackupManagementClient(options);
}
