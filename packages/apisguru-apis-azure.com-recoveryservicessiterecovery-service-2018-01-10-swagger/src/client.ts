/**
 * Zero-dependency TypeScript SDK for the Azure Site Recovery management API
 * (Microsoft.RecoveryServices, api-version 2018-01-10).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type JsonPrimitive = string | number | boolean | null;

export type JsonValue = JsonPrimitive | JsonValue[] | { [key: string]: JsonValue };

export type QueryValue = string | number | boolean | null | undefined;

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface OperationDefinition {
  readonly operationId: string;
  readonly method: HttpMethod;
  readonly path: string;
  readonly pathParams: readonly string[];
  readonly queryParams: readonly string[];
}

export interface RequestOptions {
  readonly pathParams?: Record<string, string | number>;
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

export interface RetryOptions {
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
  readonly timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  readonly baseUrl?: string;
  readonly apiVersion?: string;
  readonly subscriptionId?: string;
  readonly resourceGroupName?: string;
  readonly defaultPathParams?: Record<string, string | number>;
  readonly headers?: Record<string, string>;
  readonly getAccessToken?: () => string | Promise<string>;
  readonly fetch?: typeof globalThis.fetch;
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

const RESOURCE_GROUP_SCOPE =
  "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices";

const VAULT_SCOPE = `${RESOURCE_GROUP_SCOPE}/vaults/{resourceName}`;

const FABRIC = `${VAULT_SCOPE}/replicationFabrics/{fabricName}`;

const FABRIC_CONTAINER = `${FABRIC}/replicationProtectionContainers/{protectionContainerName}`;

const MIGRATION_ITEM = `${FABRIC_CONTAINER}/replicationMigrationItems/{migrationItemName}`;

const PROTECTED_ITEM = `${FABRIC_CONTAINER}/replicationProtectedItems/{replicatedProtectedItemName}`;

const CONTAINER_MAPPING = `${FABRIC_CONTAINER}/replicationProtectionContainerMappings/{mappingName}`;

const RECOVERY_SERVICES_PROVIDER = `${FABRIC}/replicationRecoveryServicesProviders/{providerName}`;

const STORAGE_CLASSIFICATION = `${FABRIC}/replicationStorageClassifications/{storageClassificationName}`;

const STORAGE_CLASSIFICATION_MAPPING = `${STORAGE_CLASSIFICATION}/replicationStorageClassificationMappings/{storageClassificationMappingName}`;

const VCENTER = `${FABRIC}/replicationvCenters/{vCenterName}`;

const POLICY = `${VAULT_SCOPE}/replicationPolicies/{policyName}`;

const RECOVERY_PLAN = `${VAULT_SCOPE}/replicationRecoveryPlans/{recoveryPlanName}`;

function extractPathParams(path: string): readonly string[] {
  return path
    .split("{")
    .slice(1)
    .map((chunk) => chunk.slice(0, chunk.indexOf("}")));
}

function defineOperation<Id extends string>(
  operationId: Id,
  method: HttpMethod,
  path: string,
  queryParams: readonly string[] = [],
): OperationDefinition & { readonly operationId: Id } {
  return { operationId, method, path, pathParams: extractPathParams(path), queryParams };
}

export const OPERATIONS = [
  defineOperation("Operations_List", "GET", `${RESOURCE_GROUP_SCOPE}/operations`),

  defineOperation("ReplicationAlertSettings_List", "GET", `${VAULT_SCOPE}/replicationAlertSettings`),
  defineOperation("ReplicationAlertSettings_Get", "GET", `${VAULT_SCOPE}/replicationAlertSettings/{alertSettingName}`),
  defineOperation("ReplicationAlertSettings_Create", "PUT", `${VAULT_SCOPE}/replicationAlertSettings/{alertSettingName}`),

  defineOperation("ReplicationEvents_List", "GET", `${VAULT_SCOPE}/replicationEvents`, ["$filter"]),
  defineOperation("ReplicationEvents_Get", "GET", `${VAULT_SCOPE}/replicationEvents/{eventName}`),

  defineOperation("ReplicationFabrics_List", "GET", `${VAULT_SCOPE}/replicationFabrics`),
  defineOperation("ReplicationFabrics_Purge", "DELETE", FABRIC),
  defineOperation("ReplicationFabrics_Get", "GET", FABRIC),
  defineOperation("ReplicationFabrics_Create", "PUT", FABRIC),
  defineOperation("ReplicationFabrics_CheckConsistency", "POST", `${FABRIC}/checkConsistency`),
  defineOperation("ReplicationFabrics_MigrateToAad", "POST", `${FABRIC}/migratetoaad`),
  defineOperation("ReplicationFabrics_ReassociateGateway", "POST", `${FABRIC}/reassociateGateway`),
  defineOperation("ReplicationFabrics_Delete", "POST", `${FABRIC}/remove`),
  defineOperation("ReplicationFabrics_RenewCertificate", "POST", `${FABRIC}/renewCertificate`),

  defineOperation("ReplicationLogicalNetworks_ListByReplicationFabrics", "GET", `${FABRIC}/replicationLogicalNetworks`),
  defineOperation("ReplicationLogicalNetworks_Get", "GET", `${FABRIC}/replicationLogicalNetworks/{logicalNetworkName}`),

  defineOperation("ReplicationNetworks_ListByReplicationFabrics", "GET", `${FABRIC}/replicationNetworks`),
  defineOperation("ReplicationNetworks_Get", "GET", `${FABRIC}/replicationNetworks/{networkName}`),

  defineOperation("ReplicationNetworkMappings_ListByReplicationNetworks", "GET", `${FABRIC}/replicationNetworks/{networkName}/replicationNetworkMappings`),
  defineOperation("ReplicationNetworkMappings_Delete", "DELETE", `${FABRIC}/replicationNetworks/{networkName}/replicationNetworkMappings/{networkMappingName}`),
  defineOperation("ReplicationNetworkMappings_Get", "GET", `${FABRIC}/replicationNetworks/{networkName}/replicationNetworkMappings/{networkMappingName}`),
  defineOperation("ReplicationNetworkMappings_Update", "PATCH", `${FABRIC}/replicationNetworks/{networkName}/replicationNetworkMappings/{networkMappingName}`),
  defineOperation("ReplicationNetworkMappings_Create", "PUT", `${FABRIC}/replicationNetworks/{networkName}/replicationNetworkMappings/{networkMappingName}`),

  defineOperation("ReplicationProtectionContainers_ListByReplicationFabrics", "GET", `${FABRIC}/replicationProtectionContainers`),
  defineOperation("ReplicationProtectionContainers_Get", "GET", FABRIC_CONTAINER),
  defineOperation("ReplicationProtectionContainers_Create", "PUT", FABRIC_CONTAINER),
  defineOperation("ReplicationProtectionContainers_DiscoverProtectableItem", "POST", `${FABRIC_CONTAINER}/discoverProtectableItem`),
  defineOperation("ReplicationProtectionContainers_Delete", "POST", `${FABRIC_CONTAINER}/remove`),
  defineOperation("ReplicationProtectionContainers_SwitchProtection", "POST", `${FABRIC_CONTAINER}/switchprotection`),

  defineOperation("ReplicationMigrationItems_ListByReplicationProtectionContainers", "GET", `${FABRIC_CONTAINER}/replicationMigrationItems`),
  defineOperation("ReplicationMigrationItems_Delete", "DELETE", MIGRATION_ITEM, ["deleteOption"]),
  defineOperation("ReplicationMigrationItems_Get", "GET", MIGRATION_ITEM),
  defineOperation("ReplicationMigrationItems_Update", "PATCH", MIGRATION_ITEM),
  defineOperation("ReplicationMigrationItems_Create", "PUT", MIGRATION_ITEM),
  defineOperation("ReplicationMigrationItems_Migrate", "POST", `${MIGRATION_ITEM}/migrate`),
  defineOperation("ReplicationMigrationItems_Resync", "POST", `${MIGRATION_ITEM}/resync`),
  defineOperation("ReplicationMigrationItems_TestMigrate", "POST", `${MIGRATION_ITEM}/testMigrate`),
  defineOperation("ReplicationMigrationItems_TestMigrateCleanup", "POST", `${MIGRATION_ITEM}/testMigrateCleanup`),

  defineOperation("MigrationRecoveryPoints_ListByReplicationMigrationItems", "GET", `${MIGRATION_ITEM}/migrationRecoveryPoints`),
  defineOperation("MigrationRecoveryPoints_Get", "GET", `${MIGRATION_ITEM}/migrationRecoveryPoints/{migrationRecoveryPointName}`),

  defineOperation("ReplicationProtectableItems_ListByReplicationProtectionContainers", "GET", `${FABRIC_CONTAINER}/replicationProtectableItems`, [
    "$filter",
  ]),
  defineOperation("ReplicationProtectableItems_Get", "GET", `${FABRIC_CONTAINER}/replicationProtectableItems/{protectableItemName}`),

  defineOperation("ReplicationProtectedItems_ListByReplicationProtectionContainers", "GET", `${FABRIC_CONTAINER}/replicationProtectedItems`),
  defineOperation("ReplicationProtectedItems_Purge", "DELETE", PROTECTED_ITEM),
  defineOperation("ReplicationProtectedItems_Get", "GET", PROTECTED_ITEM),
  defineOperation("ReplicationProtectedItems_Update", "PATCH", PROTECTED_ITEM),
  defineOperation("ReplicationProtectedItems_Create", "PUT", PROTECTED_ITEM),
  defineOperation("ReplicationProtectedItems_ApplyRecoveryPoint", "POST", `${PROTECTED_ITEM}/applyRecoveryPoint`),
  defineOperation("ReplicationProtectedItems_FailoverCommit", "POST", `${PROTECTED_ITEM}/failoverCommit`),
  defineOperation("ReplicationProtectedItems_PlannedFailover", "POST", `${PROTECTED_ITEM}/plannedFailover`),
  defineOperation("ReplicationProtectedItems_Reprotect", "POST", `${PROTECTED_ITEM}/reProtect`),
  defineOperation("ReplicationProtectedItems_Delete", "POST", `${PROTECTED_ITEM}/remove`),
  defineOperation("ReplicationProtectedItems_RepairReplication", "POST", `${PROTECTED_ITEM}/repairReplication`),
  defineOperation("ReplicationProtectedItems_TestFailover", "POST", `${PROTECTED_ITEM}/testFailover`),
  defineOperation("ReplicationProtectedItems_TestFailoverCleanup", "POST", `${PROTECTED_ITEM}/testFailoverCleanup`),
  defineOperation("ReplicationProtectedItems_UnplannedFailover", "POST", `${PROTECTED_ITEM}/unplannedFailover`),
  defineOperation(
    "ReplicationProtectedItems_UpdateMobilityService",
    "POST",
    `${FABRIC_CONTAINER}/replicationProtectedItems/{replicationProtectedItemName}/updateMobilityService`,
  ),
  defineOperation("RecoveryPoints_ListByReplicationProtectedItems", "GET", `${PROTECTED_ITEM}/recoveryPoints`),
  defineOperation("RecoveryPoints_Get", "GET", `${PROTECTED_ITEM}/recoveryPoints/{recoveryPointName}`),
  defineOperation("TargetComputeSizes_ListByReplicationProtectedItems", "GET", `${PROTECTED_ITEM}/targetComputeSizes`),

  defineOperation("ReplicationProtectionContainerMappings_ListByReplicationProtectionContainers", "GET", `${FABRIC_CONTAINER}/replicationProtectionContainerMappings`),
  defineOperation("ReplicationProtectionContainerMappings_Purge", "DELETE", CONTAINER_MAPPING),
  defineOperation("ReplicationProtectionContainerMappings_Get", "GET", CONTAINER_MAPPING),
  defineOperation("ReplicationProtectionContainerMappings_Update", "PATCH", CONTAINER_MAPPING),
  defineOperation("ReplicationProtectionContainerMappings_Create", "PUT", CONTAINER_MAPPING),
  defineOperation("ReplicationProtectionContainerMappings_Delete", "POST", `${CONTAINER_MAPPING}/remove`),

  defineOperation("ReplicationRecoveryServicesProviders_ListByReplicationFabrics", "GET", `${FABRIC}/replicationRecoveryServicesProviders`),
  defineOperation("ReplicationRecoveryServicesProviders_Purge", "DELETE", RECOVERY_SERVICES_PROVIDER),
  defineOperation("ReplicationRecoveryServicesProviders_Get", "GET", RECOVERY_SERVICES_PROVIDER),
  defineOperation("ReplicationRecoveryServicesProviders_Create", "PUT", RECOVERY_SERVICES_PROVIDER),
  defineOperation("ReplicationRecoveryServicesProviders_RefreshProvider", "POST", `${RECOVERY_SERVICES_PROVIDER}/refreshProvider`),
  defineOperation("ReplicationRecoveryServicesProviders_Delete", "POST", `${RECOVERY_SERVICES_PROVIDER}/remove`),

  defineOperation("ReplicationStorageClassifications_ListByReplicationFabrics", "GET", `${FABRIC}/replicationStorageClassifications`),
  defineOperation("ReplicationStorageClassifications_Get", "GET", STORAGE_CLASSIFICATION),
  defineOperation("ReplicationStorageClassificationMappings_ListByReplicationStorageClassifications", "GET", `${STORAGE_CLASSIFICATION}/replicationStorageClassificationMappings`),
  defineOperation("ReplicationStorageClassificationMappings_Delete", "DELETE", STORAGE_CLASSIFICATION_MAPPING),
  defineOperation("ReplicationStorageClassificationMappings_Get", "GET", STORAGE_CLASSIFICATION_MAPPING),
  defineOperation("ReplicationStorageClassificationMappings_Create", "PUT", STORAGE_CLASSIFICATION_MAPPING),

  defineOperation("ReplicationvCenters_ListByReplicationFabrics", "GET", `${FABRIC}/replicationvCenters`),
  defineOperation("ReplicationvCenters_Delete", "DELETE", VCENTER),
  defineOperation("ReplicationvCenters_Get", "GET", VCENTER),
  defineOperation("ReplicationvCenters_Update", "PATCH", VCENTER),
  defineOperation("ReplicationvCenters_Create", "PUT", VCENTER),

  defineOperation("ReplicationJobs_List", "GET", `${VAULT_SCOPE}/replicationJobs`, ["$filter"]),
  defineOperation("ReplicationJobs_Export", "POST", `${VAULT_SCOPE}/replicationJobs/export`),
  defineOperation("ReplicationJobs_Get", "GET", `${VAULT_SCOPE}/replicationJobs/{jobName}`),
  defineOperation("ReplicationJobs_Cancel", "POST", `${VAULT_SCOPE}/replicationJobs/{jobName}/cancel`),
  defineOperation("ReplicationJobs_Restart", "POST", `${VAULT_SCOPE}/replicationJobs/{jobName}/restart`),
  defineOperation("ReplicationJobs_Resume", "POST", `${VAULT_SCOPE}/replicationJobs/{jobName}/resume`),

  defineOperation("ReplicationMigrationItems_List", "GET", `${VAULT_SCOPE}/replicationMigrationItems`, ["skipToken", "$filter"]),
  defineOperation("ReplicationNetworkMappings_List", "GET", `${VAULT_SCOPE}/replicationNetworkMappings`),
  defineOperation("ReplicationNetworks_List", "GET", `${VAULT_SCOPE}/replicationNetworks`),
  defineOperation("ReplicationPolicies_List", "GET", `${VAULT_SCOPE}/replicationPolicies`),
  defineOperation("ReplicationPolicies_Delete", "DELETE", POLICY),
  defineOperation("ReplicationPolicies_Get", "GET", POLICY),
  defineOperation("ReplicationPolicies_Update", "PATCH", POLICY),
  defineOperation("ReplicationPolicies_Create", "PUT", POLICY),
  defineOperation("ReplicationProtectedItems_List", "GET", `${VAULT_SCOPE}/replicationProtectedItems`, ["skipToken", "$filter"]),
  defineOperation("ReplicationProtectionContainerMappings_List", "GET", `${VAULT_SCOPE}/replicationProtectionContainerMappings`),
  defineOperation("ReplicationProtectionContainers_List", "GET", `${VAULT_SCOPE}/replicationProtectionContainers`),
  defineOperation("ReplicationRecoveryPlans_List", "GET", `${VAULT_SCOPE}/replicationRecoveryPlans`),
  defineOperation("ReplicationRecoveryPlans_Delete", "DELETE", RECOVERY_PLAN),
  defineOperation("ReplicationRecoveryPlans_Get", "GET", RECOVERY_PLAN),
  defineOperation("ReplicationRecoveryPlans_Update", "PATCH", RECOVERY_PLAN),
  defineOperation("ReplicationRecoveryPlans_Create", "PUT", RECOVERY_PLAN),
  defineOperation("ReplicationRecoveryPlans_FailoverCommit", "POST", `${RECOVERY_PLAN}/failoverCommit`),
  defineOperation("ReplicationRecoveryPlans_PlannedFailover", "POST", `${RECOVERY_PLAN}/plannedFailover`),
  defineOperation("ReplicationRecoveryPlans_Reprotect", "POST", `${RECOVERY_PLAN}/reProtect`),
  defineOperation("ReplicationRecoveryPlans_TestFailover", "POST", `${RECOVERY_PLAN}/testFailover`),
  defineOperation("ReplicationRecoveryPlans_TestFailoverCleanup", "POST", `${RECOVERY_PLAN}/testFailoverCleanup`),
  defineOperation("ReplicationRecoveryPlans_UnplannedFailover", "POST", `${RECOVERY_PLAN}/unplannedFailover`),
  defineOperation("ReplicationRecoveryServicesProviders_List", "GET", `${VAULT_SCOPE}/replicationRecoveryServicesProviders`),
  defineOperation("ReplicationStorageClassificationMappings_List", "GET", `${VAULT_SCOPE}/replicationStorageClassificationMappings`),
  defineOperation("ReplicationStorageClassifications_List", "GET", `${VAULT_SCOPE}/replicationStorageClassifications`),
  defineOperation("ReplicationVaultHealth_Get", "GET", `${VAULT_SCOPE}/replicationVaultHealth`),
  defineOperation("ReplicationVaultHealth_Refresh", "POST", `${VAULT_SCOPE}/replicationVaultHealth/default/refresh`),
  defineOperation("ReplicationvCenters_List", "GET", `${VAULT_SCOPE}/replicationvCenters`),
] as const;

export type OperationId = (typeof OPERATIONS)[number]["operationId"];

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = OPERATIONS.map((operation) => ({
  method: operation.method,
  path: operation.path,
  operationId: operation.operationId,
}));

const OPERATION_INDEX: ReadonlyMap<string, OperationDefinition> = new Map(
  OPERATIONS.map((operation) => [operation.operationId, operation] as const),
);

export function findOperation(operationId: string): OperationDefinition | undefined {
  return OPERATION_INDEX.get(operationId);
}

const DEFAULT_BASE_URL = "https://management.azure.com";

const DEFAULT_API_VERSION = "2018-01-10";

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function sanitizePathValue(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${name}`);
  }
  if (value === "." || value === ".." || value.includes("/") || value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

function fillPath(path: string, params: Record<string, string | number>): string {
  return path.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined || value === null) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return sanitizePathValue(name, String(value));
  });
}

function buildUrl(baseUrl: string, path: string, query: Record<string, QueryValue>): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${basePath}${path}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    url.searchParams.set(key, String(value));
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || status === 502 || status === 503 || status === 504;
}

export class SiteRecoveryClient {
  private readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly defaultPathParams: Record<string, string | number>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly getAccessToken: (() => string | Promise<string>) | undefined;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    const defaults: Record<string, string | number> = { ...(options.defaultPathParams ?? {}) };
    if (options.subscriptionId !== undefined) defaults["subscriptionId"] = options.subscriptionId;
    if (options.resourceGroupName !== undefined) defaults["resourceGroupName"] = options.resourceGroupName;
    this.defaultPathParams = defaults;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.getAccessToken = options.getAccessToken;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  /** Executes a single OpenAPI operation by its operation identifier. */
  async request<T = JsonValue>(operationId: OperationId | string, options: RequestOptions = {}): Promise<T> {
    const operation = OPERATION_INDEX.get(operationId);
    if (!operation) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const path = fillPath(operation.path, { ...this.defaultPathParams, ...(options.pathParams ?? {}) });
    const query: Record<string, QueryValue> = { "api-version": this.apiVersion, ...options.query };
    const url = buildUrl(this.baseUrl, path, query);
    const serializedBody =
      options.body === undefined ? undefined : typeof options.body === "string" ? options.body : JSON.stringify(options.body);

    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      headers.set("Accept", "application/json");
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (this.getAccessToken) {
        const token = await this.getAccessToken();
        headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
      }
      if (serializedBody !== undefined) {
        headers.set("Content-Type", "application/json");
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onExternalAbort = (): void => controller.abort();
      if (options.signal) {
        if (options.signal.aborted) controller.abort();
        options.signal.addEventListener("abort", onExternalAbort, { once: true });
      }

      try {
        const response = await this.fetchFn(url, {
          method: operation.method,
          headers,
          body: serializedBody,
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown;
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
        if (isRetryableStatus(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * (attempt + 1);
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
        options.signal?.removeEventListener("abort", onExternalAbort);
      }
    }
    throw lastError;
  }

  /** Lists the operations exposed by the Resource Manager provider. */
  listOperations(): Promise<JsonValue> {
    return this.request("Operations_List");
  }

  /** Lists the fabrics registered in a vault. */
  listFabrics(): Promise<JsonValue> {
    return this.request("ReplicationFabrics_List");
  }

  /** Gets a single fabric by name. */
  getFabric(fabricName: string): Promise<JsonValue> {
    return this.request("ReplicationFabrics_Get", { pathParams: { fabricName } });
  }

  /** Lists the Azure Site Recovery jobs of a vault. */
  listJobs(filter?: string): Promise<JsonValue> {
    return this.request("ReplicationJobs_List", { query: { $filter: filter } });
  }

  /** Gets a single job by name. */
  getJob(jobName: string): Promise<JsonValue> {
    return this.request("ReplicationJobs_Get", { pathParams: { jobName } });
  }

  /** Lists the replication policies of a vault. */
  listPolicies(): Promise<JsonValue> {
    return this.request("ReplicationPolicies_List");
  }

  /** Gets a replication policy by name. */
  getPolicy(policyName: string): Promise<JsonValue> {
    return this.request("ReplicationPolicies_Get", { pathParams: { policyName } });
  }

  /** Lists the recovery plans of a vault. */
  listRecoveryPlans(): Promise<JsonValue> {
    return this.request("ReplicationRecoveryPlans_List");
  }

  /** Gets a recovery plan by name. */
  getRecoveryPlan(recoveryPlanName: string): Promise<JsonValue> {
    return this.request("ReplicationRecoveryPlans_Get", { pathParams: { recoveryPlanName } });
  }

  /** Lists the replication protected items of a vault. */
  listProtectedItems(skipToken?: string, filter?: string): Promise<JsonValue> {
    return this.request("ReplicationProtectedItems_List", { query: { skipToken, $filter: filter } });
  }

  /** Gets the health summary of a vault. */
  getVaultHealth(): Promise<JsonValue> {
    return this.request("ReplicationVaultHealth_Get");
  }

  /** Refreshes the health summary of a vault. */
  refreshVaultHealth(): Promise<JsonValue> {
    return this.request("ReplicationVaultHealth_Refresh");
  }
}

export function createClient(options: ClientOptions = {}): SiteRecoveryClient {
  return new SiteRecoveryClient(options);
}
