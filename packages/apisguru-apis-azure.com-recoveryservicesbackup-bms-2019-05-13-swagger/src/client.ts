/**
 * Zero-dependency TypeScript SDK for the Azure Recovery Services Backup
 * (BMS) REST API, version 2019-05-13.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Resource {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  eTag?: string;
  tags?: Record<string, string>;
}

export interface ResourceList {
  nextLink?: string;
}

export interface ProtectedItem {
  protectedItemType?: string;
  backupManagementType?: string;
  workloadType?: string;
  containerName?: string;
  sourceResourceId?: string;
  policyId?: string;
  lastRecoveryPoint?: string;
  backupSetName?: string;
  createMode?: string;
  deferredDeleteTimeInUTC?: string;
  deferredDeleteTimeRemaining?: string;
  isScheduledForDeferredDelete?: boolean;
  isDeferredDeleteScheduleUpcoming?: boolean;
  isRehydrate?: boolean;
  friendlyName?: string;
  protectionState?: string;
  protectionStatus?: string;
  healthStatus?: string;
  virtualMachineId?: string;
  protectedItemDataId?: string;
}

export interface ProtectedItemResource extends Resource {
  properties?: ProtectedItem;
}

export interface ProtectedItemResourceList extends ResourceList {
  value?: ProtectedItemResource[];
}

export interface RecoveryPoint {
  objectType?: string;
  recoveryPointTime?: string;
  recoveryPointType?: string;
  recoveryPointAdditionalInfo?: string;
  isSourceVMEncrypted?: boolean;
  isManagedVirtualMachine?: boolean;
  virtualMachineSize?: string;
  originalStorageAccountOption?: boolean;
  isInstantIlrSessionActive?: boolean;
  sourceVMStorageType?: string;
  osType?: string;
  recoveryPointTierDetails?: RecoveryPointTierInformation[];
}

export interface RecoveryPointTierInformation {
  type?: string;
  status?: string;
}

export interface RecoveryPointResource extends Resource {
  properties?: RecoveryPoint;
}

export interface RecoveryPointResourceList extends ResourceList {
  value?: RecoveryPointResource[];
}

export interface Job {
  jobType?: string;
  entityFriendlyName?: string;
  backupManagementType?: string;
  operation?: string;
  status?: string;
  startTime?: string;
  endTime?: string;
  activityId?: string;
  duration?: string;
  virtualMachineVersion?: string;
  workloadType?: string;
}

export interface JobResource extends Resource {
  properties?: Job;
}

export interface JobResourceList extends ResourceList {
  value?: JobResource[];
}

export interface ProtectionPolicy {
  backupManagementType?: string;
  protectedItemsCount?: number;
  timeZone?: string;
  workLoadType?: string;
  retentionPolicy?: Record<string, unknown>;
  schedulePolicy?: Record<string, unknown>;
  subProtectionPolicy?: Record<string, unknown>[];
}

export interface ProtectionPolicyResource extends Resource {
  properties?: ProtectionPolicy;
}

export interface ProtectionPolicyResourceList extends ResourceList {
  value?: ProtectionPolicyResource[];
}

export interface BackupResourceVaultConfig {
  storageModelType?: string;
  storageType?: string;
  storageTypeState?: string;
  enhancedSecurityState?: string;
  softDeleteFeatureState?: string;
}

export interface BackupResourceVaultConfigResource extends Resource {
  properties?: BackupResourceVaultConfig;
}

export interface RestoreRequest {
  objectType?: string;
  recoveryType?: string;
  sourceResourceId?: string;
  storageAccountId?: string;
  targetVirtualMachineId?: string;
  targetResourceGroupId?: string;
  virtualNetworkId?: string;
  subnetId?: string;
  region?: string;
  recoveryPointId?: string;
}

export interface RestoreRequestResource extends Resource {
  properties?: RestoreRequest;
}

export interface ValidateOperationRequest {
  objectType?: string;
  restoreRequest?: RestoreRequest;
}

export interface ErrorDetail {
  code?: string;
  message?: string;
  recommendations?: string[];
}

export interface ValidateOperationResponse {
  validationResults?: ErrorDetail[];
}

export interface ValidateOperationsResponse {
  validateOperationResponse?: ValidateOperationResponse;
}

export interface OperationResultInfoBase {
  objectType?: string;
}

export interface OperationResultInfoBaseResource extends Resource {
  operation?: OperationResultInfoBase;
  statusCode?: string;
  headers?: Record<string, string[]>;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  apiVersion?: string;
}

export interface VaultScope {
  subscriptionId: string;
  resourceGroupName: string;
  vaultName: string;
}

export interface ItemScope extends VaultScope {
  fabricName: string;
  containerName: string;
  protectedItemName: string;
}

export interface RecoveryPointScope extends ItemScope {
  recoveryPointId: string;
}

export interface JobScope extends VaultScope {
  jobName: string;
}

export interface PolicyScope extends VaultScope {
  policyName: string;
}

export interface FilterScope {
  filter?: string;
  skipToken?: string;
}

export interface OperationScope {
  operationId: string;
}

export interface BodyScope<TBody> {
  body: TBody;
}

type QueryValues = Record<string, string | number | undefined>;

const VAULT = "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}";
const ITEM = `${VAULT}/backupFabrics/{fabricName}/protectionContainers/{containerName}/protectedItems/{protectedItemName}`;
const RECOVERY_POINT = `${ITEM}/recoveryPoints/{recoveryPointId}`;
const JOB = `${VAULT}/backupJobs/{jobName}`;
const POLICY = `${VAULT}/backupPolicies/{policyName}`;
const VAULT_CONFIG = `${VAULT}/backupconfig/vaultconfig`;

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "DELETE", path: ITEM, operationId: "ProtectedItems_Delete" },
  { method: "GET", path: ITEM, operationId: "ProtectedItems_Get" },
  { method: "PUT", path: ITEM, operationId: "ProtectedItems_CreateOrUpdate" },
  { method: "GET", path: `${ITEM}/operationResults/{operationId}`, operationId: "ProtectedItemOperationResults_Get" },
  { method: "GET", path: `${ITEM}/recoveryPoints`, operationId: "RecoveryPoints_List" },
  { method: "GET", path: RECOVERY_POINT, operationId: "RecoveryPoints_Get" },
  { method: "POST", path: `${RECOVERY_POINT}/restore`, operationId: "Restores_Trigger" },
  { method: "GET", path: `${VAULT}/backupJobs`, operationId: "BackupJobs_List" },
  {
    method: "GET",
    path: `${VAULT}/backupJobs/operationResults/{operationId}`,
    operationId: "ExportJobsOperationResults_Get",
  },
  { method: "GET", path: JOB, operationId: "JobDetails_Get" },
  { method: "POST", path: `${JOB}/cancel`, operationId: "JobCancellations_Trigger" },
  { method: "GET", path: `${JOB}/operationResults/{operationId}`, operationId: "JobOperationResults_Get" },
  { method: "POST", path: `${VAULT}/backupJobsExport`, operationId: "Jobs_Export" },
  { method: "GET", path: `${VAULT}/backupPolicies`, operationId: "BackupPolicies_List" },
  { method: "GET", path: POLICY, operationId: "ProtectionPolicies_Get" },
  { method: "PUT", path: POLICY, operationId: "ProtectionPolicies_CreateOrUpdate" },
  {
    method: "GET",
    path: `${POLICY}/operationResults/{operationId}`,
    operationId: "ProtectionPolicyOperationResults_Get",
  },
  { method: "GET", path: `${VAULT}/backupProtectedItems`, operationId: "BackupProtectedItems_List" },
  { method: "POST", path: `${VAULT}/backupValidateOperation`, operationId: "Operation_Validate" },
  { method: "GET", path: VAULT_CONFIG, operationId: "BackupResourceVaultConfigs_Get" },
  { method: "PATCH", path: VAULT_CONFIG, operationId: "BackupResourceVaultConfigs_Update" },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-05-13";

export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (
    raw.length === 0 ||
    raw.includes("..") ||
    raw.includes("\\") ||
    /[\r\n\u0000]/.test(raw) ||
    /%2e/i.test(raw)
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function buildPath(template: string, params: Record<string, string>): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const normalized = resolved.replace(/\/{2,}/g, "/");
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

function requireValue(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  return value;
}

function vaultParams(scope: VaultScope): Record<string, string> {
  return {
    subscriptionId: requireValue("subscriptionId", scope.subscriptionId),
    resourceGroupName: requireValue("resourceGroupName", scope.resourceGroupName),
    vaultName: requireValue("vaultName", scope.vaultName),
  };
}

function itemParams(scope: ItemScope): Record<string, string> {
  return {
    ...vaultParams(scope),
    fabricName: requireValue("fabricName", scope.fabricName),
    containerName: requireValue("containerName", scope.containerName),
    protectedItemName: requireValue("protectedItemName", scope.protectedItemName),
  };
}

function recoveryPointParams(scope: RecoveryPointScope): Record<string, string> {
  return { ...itemParams(scope), recoveryPointId: requireValue("recoveryPointId", scope.recoveryPointId) };
}

function jobParams(scope: JobScope): Record<string, string> {
  return { ...vaultParams(scope), jobName: requireValue("jobName", scope.jobName) };
}

function policyParams(scope: PolicyScope): Record<string, string> {
  return { ...vaultParams(scope), policyName: requireValue("policyName", scope.policyName) };
}

function operationParams(scope: OperationScope): Record<string, string> {
  return { operationId: requireValue("operationId", scope.operationId) };
}

function requireBody<TBody>(body: TBody | undefined): TBody {
  if (body === undefined || body === null) {
    throw new Error("body is required");
  }
  return body;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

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

export class RecoveryServicesBackupClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly apiVersion: string;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
  }

  private buildUrl(path: string, query: QueryValues): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  private async request<T>(method: string, path: string, query: QueryValues, body?: unknown): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        if (/[\r\n]/.test(value)) {
          throw new Error("Invalid CRLF sequence in header value");
        }
        headers.set(key, value);
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Used to disable backup of an item within a container. */
  async deleteProtectedItem(scope: ItemScope): Promise<void> {
    await this.request<undefined>("DELETE", buildPath(ITEM, itemParams(scope)), {});
  }

  /** Provides the details of the backed up item. */
  async getProtectedItem(scope: ItemScope & { filter?: string }): Promise<ProtectedItemResource | undefined> {
    return this.request<ProtectedItemResource | undefined>("GET", buildPath(ITEM, itemParams(scope)), {
      $filter: scope.filter,
    });
  }

  /** Enables backup of an item or modifies the backup policy of an already backed up item. */
  async createOrUpdateProtectedItem(
    scope: ItemScope & BodyScope<ProtectedItemResource>
  ): Promise<ProtectedItemResource | undefined> {
    return this.request<ProtectedItemResource | undefined>(
      "PUT",
      buildPath(ITEM, itemParams(scope)),
      {},
      requireBody(scope.body)
    );
  }

  /** Fetches the result of any operation on the backup item. */
  async getProtectedItemOperationResult(
    scope: ItemScope & OperationScope
  ): Promise<ProtectedItemResource | undefined> {
    return this.request<ProtectedItemResource | undefined>(
      "GET",
      buildPath(`${ITEM}/operationResults/{operationId}`, {
        ...itemParams(scope),
        ...operationParams(scope),
      }),
      {}
    );
  }

  /** Lists the backup copies for the backed up item. */
  async listRecoveryPoints(
    scope: ItemScope & { filter?: string }
  ): Promise<RecoveryPointResourceList | undefined> {
    return this.request<RecoveryPointResourceList | undefined>(
      "GET",
      buildPath(`${ITEM}/recoveryPoints`, itemParams(scope)),
      { $filter: scope.filter }
    );
  }

  /** Provides the information of the backed up data identified using RecoveryPointID. */
  async getRecoveryPoint(scope: RecoveryPointScope): Promise<RecoveryPointResource | undefined> {
    return this.request<RecoveryPointResource | undefined>(
      "GET",
      buildPath(RECOVERY_POINT, recoveryPointParams(scope)),
      {}
    );
  }

  /** Restores the specified backed up data. */
  async triggerRestore(scope: RecoveryPointScope & BodyScope<RestoreRequestResource>): Promise<void> {
    await this.request<undefined>(
      "POST",
      buildPath(`${RECOVERY_POINT}/restore`, recoveryPointParams(scope)),
      {},
      requireBody(scope.body)
    );
  }

  /** Provides a pageable list of jobs. */
  async listBackupJobs(scope: VaultScope & FilterScope): Promise<JobResourceList | undefined> {
    return this.request<JobResourceList | undefined>("GET", buildPath(`${VAULT}/backupJobs`, vaultParams(scope)), {
      $filter: scope.filter,
      $skipToken: scope.skipToken,
    });
  }

  /** Gets the operation result of the Export Jobs operation. */
  async getExportJobsOperationResult(
    scope: VaultScope & OperationScope
  ): Promise<OperationResultInfoBaseResource | undefined> {
    return this.request<OperationResultInfoBaseResource | undefined>(
      "GET",
      buildPath(`${VAULT}/backupJobs/operationResults/{operationId}`, {
        ...vaultParams(scope),
        ...operationParams(scope),
      }),
      {}
    );
  }

  /** Gets extended information associated with the job. */
  async getJobDetails(scope: JobScope): Promise<JobResource | undefined> {
    return this.request<JobResource | undefined>("GET", buildPath(JOB, jobParams(scope)), {});
  }

  /** Cancels a job. */
  async cancelJob(scope: JobScope): Promise<void> {
    await this.request<undefined>("POST", buildPath(`${JOB}/cancel`, jobParams(scope)), {});
  }

  /** Fetches the result of any operation. */
  async getJobOperationResult(scope: JobScope & OperationScope): Promise<void> {
    await this.request<undefined>(
      "GET",
      buildPath(`${JOB}/operationResults/{operationId}`, {
        ...jobParams(scope),
        ...operationParams(scope),
      }),
      {}
    );
  }

  /** Triggers export of jobs specified by filters. */
  async exportJobs(scope: VaultScope & { filter?: string }): Promise<void> {
    await this.request<undefined>("POST", buildPath(`${VAULT}/backupJobsExport`, vaultParams(scope)), {
      $filter: scope.filter,
    });
  }

  /** Lists backup policies associated with the Recovery Services vault. */
  async listBackupPolicies(scope: VaultScope & { filter?: string }): Promise<ProtectionPolicyResourceList | undefined> {
    return this.request<ProtectionPolicyResourceList | undefined>(
      "GET",
      buildPath(`${VAULT}/backupPolicies`, vaultParams(scope)),
      { $filter: scope.filter }
    );
  }

  /** Provides the details of a backup policy. */
  async getProtectionPolicy(scope: PolicyScope): Promise<ProtectionPolicyResource | undefined> {
    return this.request<ProtectionPolicyResource | undefined>("GET", buildPath(POLICY, policyParams(scope)), {});
  }

  /** Creates or modifies a backup policy. */
  async createOrUpdateProtectionPolicy(
    scope: PolicyScope & BodyScope<ProtectionPolicyResource>
  ): Promise<ProtectionPolicyResource | undefined> {
    return this.request<ProtectionPolicyResource | undefined>(
      "PUT",
      buildPath(POLICY, policyParams(scope)),
      {},
      requireBody(scope.body)
    );
  }

  /** Provides the result of an operation on a backup policy. */
  async getProtectionPolicyOperationResult(
    scope: PolicyScope & OperationScope
  ): Promise<ProtectionPolicyResource | undefined> {
    return this.request<ProtectionPolicyResource | undefined>(
      "GET",
      buildPath(`${POLICY}/operationResults/{operationId}`, {
        ...policyParams(scope),
        ...operationParams(scope),
      }),
      {}
    );
  }

  /** Provides a pageable list of all items that are backed up within a vault. */
  async listBackupProtectedItems(
    scope: VaultScope & FilterScope
  ): Promise<ProtectedItemResourceList | undefined> {
    return this.request<ProtectedItemResourceList | undefined>(
      "GET",
      buildPath(`${VAULT}/backupProtectedItems`, vaultParams(scope)),
      { $filter: scope.filter, $skipToken: scope.skipToken }
    );
  }

  /** Validates the operation for a specified backed up item. */
  async validateOperation(
    scope: VaultScope & BodyScope<ValidateOperationRequest>
  ): Promise<ValidateOperationsResponse | undefined> {
    return this.request<ValidateOperationsResponse | undefined>(
      "POST",
      buildPath(`${VAULT}/backupValidateOperation`, vaultParams(scope)),
      {},
      requireBody(scope.body)
    );
  }

  /** Fetches the resource vault config. */
  async getVaultConfig(scope: VaultScope): Promise<BackupResourceVaultConfigResource | undefined> {
    return this.request<BackupResourceVaultConfigResource | undefined>(
      "GET",
      buildPath(VAULT_CONFIG, vaultParams(scope)),
      {}
    );
  }

  /** Updates the vault security config. */
  async updateVaultConfig(
    scope: VaultScope & BodyScope<BackupResourceVaultConfigResource>
  ): Promise<BackupResourceVaultConfigResource | undefined> {
    return this.request<BackupResourceVaultConfigResource | undefined>(
      "PATCH",
      buildPath(VAULT_CONFIG, vaultParams(scope)),
      {},
      requireBody(scope.body)
    );
  }
}

export function createClient(options: ClientOptions = {}): RecoveryServicesBackupClient {
  return new RecoveryServicesBackupClient(options);
}
