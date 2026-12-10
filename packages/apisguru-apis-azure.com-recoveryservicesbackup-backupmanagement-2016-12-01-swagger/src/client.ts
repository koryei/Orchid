/**
 * Zero-dependency TypeScript SDK for the Azure Recovery Services Backup
 * management API (`apisguru-apis-azure.com-recoveryservicesbackup-backupmanagement-2016-12-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the backup management OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupEngines",
    operationId: "BackupEngines_List",
  },
  {
    method: "GET",
    path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupEngines/{backupEngineName}",
    operationId: "BackupEngines_Get",
  },
  {
    method: "GET",
    path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupFabrics/{fabricName}/operationResults/{operationId}",
    operationId: "ProtectionContainerRefreshOperationResults_Get",
  },
  {
    method: "GET",
    path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupFabrics/{fabricName}/protectionContainers/{containerName}",
    operationId: "ProtectionContainers_Get",
  },
  {
    method: "GET",
    path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupFabrics/{fabricName}/protectionContainers/{containerName}/operationResults/{operationId}",
    operationId: "ProtectionContainerOperationResults_Get",
  },
  {
    method: "DELETE",
    path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupFabrics/{fabricName}/protectionContainers/{containerName}/protectedItems/{protectedItemName}",
    operationId: "ProtectedItems_Delete",
  },
  {
    method: "GET",
    path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupFabrics/{fabricName}/protectionContainers/{containerName}/protectedItems/{protectedItemName}",
    operationId: "ProtectedItems_Get",
  },
  {
    method: "PUT",
    path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupFabrics/{fabricName}/protectionContainers/{containerName}/protectedItems/{protectedItemName}",
    operationId: "ProtectedItems_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupFabrics/{fabricName}/protectionContainers/{containerName}/protectedItems/{protectedItemName}/backup",
    operationId: "Backups_Trigger",
  },
  {
    method: "GET",
    path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupFabrics/{fabricName}/protectionContainers/{containerName}/protectedItems/{protectedItemName}/operationResults/{operationId}",
    operationId: "ProtectedItemOperationResults_Get",
  },
  {
    method: "GET",
    path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupFabrics/{fabricName}/protectionContainers/{containerName}/protectedItems/{protectedItemName}/operationsStatus/{operationId}",
    operationId: "ProtectedItemOperationStatuses_Get",
  },
  {
    method: "GET",
    path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupFabrics/{fabricName}/protectionContainers/{containerName}/protectedItems/{protectedItemName}/recoveryPoints",
    operationId: "RecoveryPoints_List",
  },
  {
    method: "GET",
    path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupFabrics/{fabricName}/protectionContainers/{containerName}/protectedItems/{protectedItemName}/recoveryPoints/{recoveryPointId}",
    operationId: "RecoveryPoints_Get",
  },
  {
    method: "POST",
    path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupFabrics/{fabricName}/protectionContainers/{containerName}/protectedItems/{protectedItemName}/recoveryPoints/{recoveryPointId}/provisionInstantItemRecovery",
    operationId: "ItemLevelRecoveryConnections_Provision",
  },
  {
    method: "POST",
    path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupFabrics/{fabricName}/protectionContainers/{containerName}/protectedItems/{protectedItemName}/recoveryPoints/{recoveryPointId}/restore",
    operationId: "Restores_Trigger",
  },
  {
    method: "POST",
    path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupFabrics/{fabricName}/protectionContainers/{containerName}/protectedItems/{protectedItemName}/recoveryPoints/{recoveryPointId}/revokeInstantItemRecovery",
    operationId: "ItemLevelRecoveryConnections_Revoke",
  },
  {
    method: "POST",
    path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupFabrics/{fabricName}/refreshContainers",
    operationId: "ProtectionContainers_Refresh",
  },
  {
    method: "GET",
    path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupJobs/operationResults/{operationId}",
    operationId: "ExportJobsOperationResults_Get",
  },
  {
    method: "POST",
    path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupJobs/{jobName}/cancel",
    operationId: "JobCancellations_Trigger",
  },
  {
    method: "GET",
    path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupJobs/{jobName}/operationResults/{operationId}",
    operationId: "JobOperationResults_Get",
  },
  {
    method: "POST",
    path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupJobsExport",
    operationId: "Jobs_Export",
  },
  {
    method: "GET",
    path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupOperationResults/{operationId}",
    operationId: "BackupOperationResults_Get",
  },
  {
    method: "GET",
    path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupOperations/{operationId}",
    operationId: "BackupOperationStatuses_Get",
  },
  {
    method: "GET",
    path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupPolicies",
    operationId: "BackupPolicies_List",
  },
  {
    method: "DELETE",
    path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupPolicies/{policyName}",
    operationId: "ProtectionPolicies_Delete",
  },
  {
    method: "GET",
    path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupPolicies/{policyName}",
    operationId: "ProtectionPolicies_Get",
  },
  {
    method: "PUT",
    path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupPolicies/{policyName}",
    operationId: "ProtectionPolicies_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupPolicies/{policyName}/operationResults/{operationId}",
    operationId: "ProtectionPolicyOperationResults_Get",
  },
  {
    method: "GET",
    path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupPolicies/{policyName}/operations/{operationId}",
    operationId: "ProtectionPolicyOperationStatuses_Get",
  },
  {
    method: "GET",
    path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupProtectableItems",
    operationId: "BackupProtectableItems_List",
  },
  {
    method: "GET",
    path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupProtectedItems",
    operationId: "BackupProtectedItems_List",
  },
  {
    method: "GET",
    path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupProtectionContainers",
    operationId: "BackupProtectionContainers_List",
  },
  {
    method: "POST",
    path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupSecurityPIN",
    operationId: "SecurityPINs_Get",
  },
  {
    method: "GET",
    path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupUsageSummaries",
    operationId: "BackupUsageSummaries_List",
  },
  {
    method: "GET",
    path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupconfig/vaultconfig",
    operationId: "BackupResourceVaultConfigs_Get",
  },
  {
    method: "PATCH",
    path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupconfig/vaultconfig",
    operationId: "BackupResourceVaultConfigs_Update",
  },
  {
    method: "GET",
    path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupstorageconfig/vaultstorageconfig",
    operationId: "BackupResourceStorageConfigs_Get",
  },
  {
    method: "PATCH",
    path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupstorageconfig/vaultstorageconfig",
    operationId: "BackupResourceStorageConfigs_Update",
  },
];

/** Prefix shared by every operation path of the document. */
const SUBSCRIPTION_PREFIX = "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}";

const VAULT_SUFFIX = "/providers/Microsoft.RecoveryServices/vaults/{vaultName}";

const FABRIC_CONTAINER = "/backupFabrics/{fabricName}/protectionContainers/{containerName}";

const PROTECTED_ITEM = `${FABRIC_CONTAINER}/protectedItems/{protectedItemName}`;

const RECOVERY_POINT = `${PROTECTED_ITEM}/recoveryPoints/{recoveryPointId}`;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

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

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  const filled = template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
  });
  return filled.replace(/\/{2,}/g, "/");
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
 * Typed client for the Azure Recovery Services Backup management API.
 *
 * @example
 * const client = new BackupManagementClient({ token: process.env.AZURE_TOKEN });
 * const engines = await client.backupEnginesList({ subscriptionId, resourceGroupName, vaultName });
 */
export class BackupManagementClient {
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

  private vaultPath(params: VaultParams): string {
    return fillPath(SUBSCRIPTION_PREFIX, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
    }).concat(fillPath(VAULT_SUFFIX, { vaultName: params.vaultName }));
  }

  private fabricPath(params: FabricParams): string {
    return this.vaultPath(params).concat(fillPath("/backupFabrics/{fabricName}", { fabricName: params.fabricName }));
  }

  private containerPath(params: ContainerParams): string {
    return this.vaultPath(params).concat(
      fillPath(FABRIC_CONTAINER, {
        fabricName: params.fabricName,
        containerName: params.containerName,
      })
    );
  }

  private itemPath(params: ProtectedItemParams): string {
    return this.vaultPath(params).concat(
      fillPath(PROTECTED_ITEM, {
        fabricName: params.fabricName,
        containerName: params.containerName,
        protectedItemName: params.protectedItemName,
      })
    );
  }

  private recoveryPointPath(params: RecoveryPointParams): string {
    return this.vaultPath(params).concat(
      fillPath(RECOVERY_POINT, {
        fabricName: params.fabricName,
        containerName: params.containerName,
        protectedItemName: params.protectedItemName,
        recoveryPointId: params.recoveryPointId,
      })
    );
  }

  private operationPath(params: OperationParams, suffix: string): string {
    return this.vaultPath(params).concat(fillPath(suffix, { operationId: params.operationId }));
  }

  /** `GET .../backupEngines` - list backup management servers registered to a vault. */
  async backupEnginesList(
    params: VaultParams & FilterOptions,
    options: RequestOptions = {}
  ): Promise<ResourceListOf<ResourceOf<BackupEngineBase>>> {
    return this.send("GET", this.vaultPath(params).concat("/backupEngines"), {
      query: { "$filter": params.filter, "$skipToken": params.skipToken },
      signal: options.signal,
    });
  }

  /** `GET .../backupEngines/{backupEngineName}` - get a registered backup management server. */
  async backupEnginesGet(
    params: VaultParams & FilterOptions & { backupEngineName: string },
    options: RequestOptions = {}
  ): Promise<ResourceOf<BackupEngineBase>> {
    const path = this.vaultPath(params).concat(
      fillPath("/backupEngines/{backupEngineName}", { backupEngineName: params.backupEngineName })
    );
    return this.send("GET", path, {
      query: { "$filter": params.filter, "$skipToken": params.skipToken },
      signal: options.signal,
    });
  }

  /** `GET .../backupFabrics/{fabricName}/operationResults/{operationId}` - refresh operation result. */
  async protectionContainerRefreshOperationResultsGet(
    params: FabricParams & { operationId: string },
    options: RequestOptions = {}
  ): Promise<AcceptedResult> {
    const path = this.fabricPath(params).concat(
      fillPath("/operationResults/{operationId}", { operationId: params.operationId })
    );
    return this.sendAccepted("GET", path, { signal: options.signal });
  }

  /** `GET .../protectionContainers/{containerName}` - container details. */
  async protectionContainersGet(
    params: ContainerParams,
    options: RequestOptions = {}
  ): Promise<ResourceOf<ProtectionContainer>> {
    return this.send("GET", this.containerPath(params), { signal: options.signal });
  }

  /** `GET .../protectionContainers/{containerName}/operationResults/{operationId}`. */
  async protectionContainerOperationResultsGet(
    params: ContainerParams & { operationId: string },
    options: RequestOptions = {}
  ): Promise<ResourceOf<ProtectionContainer>> {
    const path = this.containerPath(params).concat(
      fillPath("/operationResults/{operationId}", { operationId: params.operationId })
    );
    return this.send("GET", path, { signal: options.signal });
  }

  /** `DELETE .../protectedItems/{protectedItemName}` - disable backup of an item. */
  async protectedItemsDelete(params: ProtectedItemParams, options: RequestOptions = {}): Promise<AcceptedResult> {
    return this.sendAccepted("DELETE", this.itemPath(params), { signal: options.signal });
  }

  /** `GET .../protectedItems/{protectedItemName}` - backed up item details. */
  async protectedItemsGet(
    params: ProtectedItemParams & FilterOptions,
    options: RequestOptions = {}
  ): Promise<ResourceOf<ProtectedItem>> {
    return this.send("GET", this.itemPath(params), {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `PUT .../protectedItems/{protectedItemName}` - enable backup or modify the policy. */
  async protectedItemsCreateOrUpdate(
    params: ProtectedItemParams,
    body: ResourceOf<ProtectedItem>,
    options: RequestOptions = {}
  ): Promise<AcceptedResult> {
    return this.sendAccepted("PUT", this.itemPath(params), { body, signal: options.signal });
  }

  /** `POST .../protectedItems/{protectedItemName}/backup` - trigger a backup. */
  async backupsTrigger(
    params: ProtectedItemParams,
    body: ResourceOf<BackupRequest>,
    options: RequestOptions = {}
  ): Promise<AcceptedResult> {
    const path = this.itemPath(params).concat("/backup");
    return this.sendAccepted("POST", path, { body, signal: options.signal });
  }

  /** `GET .../protectedItems/{protectedItemName}/operationResults/{operationId}`. */
  async protectedItemOperationResultsGet(
    params: ProtectedItemParams & { operationId: string },
    options: RequestOptions = {}
  ): Promise<ResourceOf<ProtectedItem>> {
    const path = this.itemPath(params).concat(
      fillPath("/operationResults/{operationId}", { operationId: params.operationId })
    );
    return this.send("GET", path, { signal: options.signal });
  }

  /** `GET .../protectedItems/{protectedItemName}/operationsStatus/{operationId}`. */
  async protectedItemOperationStatusesGet(
    params: ProtectedItemParams & { operationId: string },
    options: RequestOptions = {}
  ): Promise<OperationStatus> {
    const path = this.itemPath(params).concat(
      fillPath("/operationsStatus/{operationId}", { operationId: params.operationId })
    );
    return this.send("GET", path, { signal: options.signal });
  }

  /** `GET .../protectedItems/{protectedItemName}/recoveryPoints` - list backup copies. */
  async recoveryPointsList(
    params: ProtectedItemParams & FilterOptions,
    options: RequestOptions = {}
  ): Promise<ResourceListOf<ResourceOf<RecoveryPoint>>> {
    const path = this.itemPath(params).concat("/recoveryPoints");
    return this.send("GET", path, {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `GET .../recoveryPoints/{recoveryPointId}` - details of one backup copy. */
  async recoveryPointsGet(
    params: RecoveryPointParams,
    options: RequestOptions = {}
  ): Promise<ResourceOf<RecoveryPoint>> {
    return this.send("GET", this.recoveryPointPath(params), { signal: options.signal });
  }

  /** `POST .../recoveryPoints/{recoveryPointId}/provisionInstantItemRecovery`. */
  async itemLevelRecoveryConnectionsProvision(
    params: RecoveryPointParams,
    body: ResourceOf<IlrRequest>,
    options: RequestOptions = {}
  ): Promise<AcceptedResult> {
    const path = this.recoveryPointPath(params).concat("/provisionInstantItemRecovery");
    return this.sendAccepted("POST", path, { body, signal: options.signal });
  }

  /** `POST .../recoveryPoints/{recoveryPointId}/restore` - restore backed up data. */
  async restoresTrigger(
    params: RecoveryPointParams,
    body: ResourceOf<RestoreRequest>,
    options: RequestOptions = {}
  ): Promise<AcceptedResult> {
    const path = this.recoveryPointPath(params).concat("/restore");
    return this.sendAccepted("POST", path, { body, signal: options.signal });
  }

  /** `POST .../recoveryPoints/{recoveryPointId}/revokeInstantItemRecovery`. */
  async itemLevelRecoveryConnectionsRevoke(
    params: RecoveryPointParams,
    options: RequestOptions = {}
  ): Promise<AcceptedResult> {
    const path = this.recoveryPointPath(params).concat("/revokeInstantItemRecovery");
    return this.sendAccepted("POST", path, { signal: options.signal });
  }

  /** `POST .../backupFabrics/{fabricName}/refreshContainers` - discover containers. */
  async protectionContainersRefresh(params: FabricParams, options: RequestOptions = {}): Promise<AcceptedResult> {
    const path = this.fabricPath(params).concat("/refreshContainers");
    return this.sendAccepted("POST", path, { signal: options.signal });
  }

  /** `GET .../backupJobs/operationResults/{operationId}` - export jobs operation result. */
  async exportJobsOperationResultsGet(
    params: OperationParams,
    options: RequestOptions = {}
  ): Promise<ResourceOf<OperationResultInfoBase>> {
    return this.send("GET", this.operationPath(params, "/backupJobs/operationResults/{operationId}"), {
      signal: options.signal,
    });
  }

  /** `POST .../backupJobs/{jobName}/cancel` - cancel a job. */
  async jobCancellationsTrigger(
    params: VaultParams & { jobName: string },
    options: RequestOptions = {}
  ): Promise<AcceptedResult> {
    const path = this.vaultPath(params).concat(fillPath("/backupJobs/{jobName}/cancel", { jobName: params.jobName }));
    return this.sendAccepted("POST", path, { signal: options.signal });
  }

  /** `GET .../backupJobs/{jobName}/operationResults/{operationId}` - job operation result. */
  async jobOperationResultsGet(
    params: VaultParams & { jobName: string; operationId: string },
    options: RequestOptions = {}
  ): Promise<AcceptedResult> {
    const path = this.vaultPath(params).concat(
      fillPath("/backupJobs/{jobName}/operationResults/{operationId}", {
        jobName: params.jobName,
        operationId: params.operationId,
      })
    );
    return this.sendAccepted("GET", path, { signal: options.signal });
  }

  /** `POST .../backupJobsExport` - trigger export of jobs. */
  async jobsExport(params: VaultParams & FilterOptions, options: RequestOptions = {}): Promise<AcceptedResult> {
    const path = this.vaultPath(params).concat("/backupJobsExport");
    return this.sendAccepted("POST", path, {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `GET .../backupOperationResults/{operationId}` - status of a delete operation. */
  async backupOperationResultsGet(
    params: OperationParams,
    options: RequestOptions = {}
  ): Promise<AcceptedResult> {
    return this.sendAccepted("GET", this.operationPath(params, "/backupOperationResults/{operationId}"), {
      signal: options.signal,
    });
  }

  /** `GET .../backupOperations/{operationId}` - status of an async operation. */
  async backupOperationStatusesGet(params: OperationParams, options: RequestOptions = {}): Promise<OperationStatus> {
    return this.send("GET", this.operationPath(params, "/backupOperations/{operationId}"), {
      signal: options.signal,
    });
  }

  /** `GET .../backupPolicies` - list backup policies of the vault. */
  async backupPoliciesList(
    params: VaultParams & FilterOptions,
    options: RequestOptions = {}
  ): Promise<ResourceListOf<ResourceOf<ProtectionPolicy>>> {
    return this.send("GET", this.vaultPath(params).concat("/backupPolicies"), {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `DELETE .../backupPolicies/{policyName}` - delete a backup policy. */
  async protectionPoliciesDelete(
    params: VaultParams & { policyName: string },
    options: RequestOptions = {}
  ): Promise<AcceptedResult> {
    const path = this.vaultPath(params).concat(fillPath("/backupPolicies/{policyName}", { policyName: params.policyName }));
    return this.sendAccepted("DELETE", path, { signal: options.signal });
  }

  /** `GET .../backupPolicies/{policyName}` - details of one backup policy. */
  async protectionPoliciesGet(
    params: VaultParams & { policyName: string },
    options: RequestOptions = {}
  ): Promise<ResourceOf<ProtectionPolicy>> {
    const path = this.vaultPath(params).concat(fillPath("/backupPolicies/{policyName}", { policyName: params.policyName }));
    return this.send("GET", path, { signal: options.signal });
  }

  /** `PUT .../backupPolicies/{policyName}` - create or modify a backup policy. */
  async protectionPoliciesCreateOrUpdate(
    params: VaultParams & { policyName: string },
    body: ResourceOf<ProtectionPolicy>,
    options: RequestOptions = {}
  ): Promise<ResourceOf<ProtectionPolicy>> {
    const path = this.vaultPath(params).concat(fillPath("/backupPolicies/{policyName}", { policyName: params.policyName }));
    const result = await this.sendRaw("PUT", path, { body, signal: options.signal });
    if (result.data === undefined) {
      return { properties: undefined };
    }
    return result.data as ResourceOf<ProtectionPolicy>;
  }

  /** `GET .../backupPolicies/{policyName}/operationResults/{operationId}`. */
  async protectionPolicyOperationResultsGet(
    params: VaultParams & { policyName: string; operationId: string },
    options: RequestOptions = {}
  ): Promise<ResourceOf<ProtectionPolicy>> {
    const path = this.vaultPath(params).concat(
      fillPath("/backupPolicies/{policyName}/operationResults/{operationId}", {
        policyName: params.policyName,
        operationId: params.operationId,
      })
    );
    return this.send("GET", path, { signal: options.signal });
  }

  /** `GET .../backupPolicies/{policyName}/operations/{operationId}`. */
  async protectionPolicyOperationStatusesGet(
    params: VaultParams & { policyName: string; operationId: string },
    options: RequestOptions = {}
  ): Promise<OperationStatus> {
    const path = this.vaultPath(params).concat(
      fillPath("/backupPolicies/{policyName}/operations/{operationId}", {
        policyName: params.policyName,
        operationId: params.operationId,
      })
    );
    return this.send("GET", path, { signal: options.signal });
  }

  /** `GET .../backupProtectableItems` - pageable list of protectable objects. */
  async backupProtectableItemsList(
    params: VaultParams & FilterOptions,
    options: RequestOptions = {}
  ): Promise<ResourceListOf<Resource>> {
    return this.send("GET", this.vaultPath(params).concat("/backupProtectableItems"), {
      query: { "$filter": params.filter, "$skipToken": params.skipToken },
      signal: options.signal,
    });
  }

  /** `GET .../backupProtectedItems` - pageable list of all backed up items. */
  async backupProtectedItemsList(
    params: VaultParams & FilterOptions,
    options: RequestOptions = {}
  ): Promise<ResourceListOf<ResourceOf<ProtectedItem>>> {
    return this.send("GET", this.vaultPath(params).concat("/backupProtectedItems"), {
      query: { "$filter": params.filter, "$skipToken": params.skipToken },
      signal: options.signal,
    });
  }

  /** `GET .../backupProtectionContainers` - containers registered to the vault. */
  async backupProtectionContainersList(
    params: VaultParams & FilterOptions,
    options: RequestOptions = {}
  ): Promise<ResourceListOf<ResourceOf<ProtectionContainer>>> {
    return this.send("GET", this.vaultPath(params).concat("/backupProtectionContainers"), {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `POST .../backupSecurityPIN` - get the vault security PIN. */
  async securityPINsGet(params: VaultParams, options: RequestOptions = {}): Promise<TokenInformation> {
    return this.send("POST", this.vaultPath(params).concat("/backupSecurityPIN"), { signal: options.signal });
  }

  /** `GET .../backupUsageSummaries` - backup management usage summaries. */
  async backupUsageSummariesList(
    params: VaultParams & FilterOptions,
    options: RequestOptions = {}
  ): Promise<BackupManagementUsageList> {
    return this.send("GET", this.vaultPath(params).concat("/backupUsageSummaries"), {
      query: { "$filter": params.filter, "$skipToken": params.skipToken },
      signal: options.signal,
    });
  }

  /** `GET .../backupconfig/vaultconfig` - vault config. */
  async backupResourceVaultConfigsGet(
    params: VaultParams,
    options: RequestOptions = {}
  ): Promise<ResourceOf<BackupResourceVaultConfig>> {
    return this.send("GET", this.vaultPath(params).concat("/backupconfig/vaultconfig"), { signal: options.signal });
  }

  /** `PATCH .../backupconfig/vaultconfig` - update vault security config. */
  async backupResourceVaultConfigsUpdate(
    params: VaultParams,
    body: ResourceOf<BackupResourceVaultConfig>,
    options: RequestOptions = {}
  ): Promise<ResourceOf<BackupResourceVaultConfig>> {
    return this.send("PATCH", this.vaultPath(params).concat("/backupconfig/vaultconfig"), {
      body,
      signal: options.signal,
    });
  }

  /** `GET .../backupstorageconfig/vaultstorageconfig` - storage config. */
  async backupResourceStorageConfigsGet(
    params: VaultParams,
    options: RequestOptions = {}
  ): Promise<ResourceOf<BackupResourceConfig>> {
    return this.send("GET", this.vaultPath(params).concat("/backupstorageconfig/vaultstorageconfig"), {
      signal: options.signal,
    });
  }

  /** `PATCH .../backupstorageconfig/vaultstorageconfig` - update storage model type. */
  async backupResourceStorageConfigsUpdate(
    params: VaultParams,
    options: RequestOptions = {}
  ): Promise<AcceptedResult> {
    return this.sendAccepted("PATCH", this.vaultPath(params).concat("/backupstorageconfig/vaultstorageconfig"), {
      signal: options.signal,
    });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendAccepted(method: string, path: string, options: SendOptions): Promise<AcceptedResult> {
    const result = await this.sendRaw(method, path, options);
    const location = result.headers.get("Location");
    const retryAfter = result.headers.get("Retry-After");
    return {
      status: result.status,
      ...(location === null ? {} : { location }),
      ...(retryAfter === null ? {} : { retryAfter }),
    };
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

/** Convenience factory mirroring `new BackupManagementClient(options)`. */
export function createClient(options: ClientOptions = {}): BackupManagementClient {
  return new BackupManagementClient(options);
}
