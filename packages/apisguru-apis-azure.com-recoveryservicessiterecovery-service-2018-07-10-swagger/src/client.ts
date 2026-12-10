/**
 * Zero-dependency TypeScript SDK for the Azure Site Recovery API
 * (`apisguru-apis-azure.com-recoveryservicessiterecovery-service-2018-07-10-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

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

/** JSON-compatible request/response payload. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Path parameters substituted into an operation's path template. */
export type PathParams = Record<string, string | number>;

/** Query parameters accepted by a request. */
export type QueryParams = Record<string, QueryValue>;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API version forwarded as the `api-version` query parameter. */
  apiVersion?: string;
  /** Bearer token sent as the `Authorization` header. */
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

/** Arguments accepted by {@link OrchidClient.request}. */
export interface OperationArgs {
  /** Values for the `{placeholder}` segments of the path template. */
  path?: PathParams;
  /** Query string parameters (`api-version` is injected automatically). */
  query?: QueryParams;
  /** JSON request body for methods that accept one. */
  body?: JsonValue;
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
const DEFAULT_API_VERSION = "2018-07-10";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PARAM_PLACEHOLDER = /\{([^{}]+)\}/;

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

function encodePathParam(value: string | number): string {
  const text = String(value);
  if (text.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (text === "." || text === "..") {
    throw new Error(`Path traversal segment rejected: ${text}`);
  }
  if (/[/\\\u0000-\u001f]/.test(text)) {
    throw new Error(`Illegal character in path parameter: ${JSON.stringify(text)}`);
  }
  return encodeURIComponent(text);
}

/**
 * Typed client for the Azure Site Recovery API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const policies = await client.call("ReplicationPolicies_List", {
 *   path: { subscriptionId: "sub", resourceGroupName: "rg", resourceName: "vault1" },
 * });
 */
export class OrchidClient {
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

  /** Resolve an operation descriptor by its `operationId`. */
  static findEndpoint(operationId: string): EndpointSpec | undefined {
    return SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  }

  /** Resolve an operation descriptor by its `operationId`, throwing when unknown. */
  endpoint(operationId: string): EndpointSpec {
    const found = OrchidClient.findEndpoint(operationId);
    if (!found) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return found;
  }

  /** Build a same-origin URL for an operation path, substituting path parameters. */
  buildUrl(template: string, pathParams: PathParams = {}, query: QueryParams = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base).origin;
    let resolved = template;
    let match = PARAM_PLACEHOLDER.exec(resolved);
    while (match) {
      const name = match[1] ?? "";
      const value = pathParams[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      resolved = `${resolved.slice(0, match.index)}${encodePathParam(value)}${resolved.slice(match.index + match[0].length)}`;
      match = PARAM_PLACEHOLDER.exec(resolved);
    }
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute an operation descriptor with typed arguments. */
  async request<T = JsonValue>(
    operation: EndpointSpec,
    args: OperationArgs = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const query: QueryParams = { "api-version": this.apiVersion, ...args.query };
    const url = this.buildUrl(operation.path, args.path, query);
    const method = operation.method.toUpperCase();
    const hasBody = args.body !== undefined && method !== "GET" && method !== "HEAD";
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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        if (hasBody) {
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (hasBody) {
          init.body = JSON.stringify(args.body);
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
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${operation.path}`,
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
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${operation.path}`);
  }

  /** Execute an operation by `operationId`. */
  async call<T = JsonValue>(
    operationId: string,
    args: OperationArgs = {},
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(this.endpoint(operationId), args, options);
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

const SUBSCRIPTION = "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}";
const VAULT = `${SUBSCRIPTION}/providers/Microsoft.RecoveryServices/vaults/{resourceName}`;
const FABRIC = `${VAULT}/replicationFabrics/{fabricName}`;
const CONTAINER = `${FABRIC}/replicationProtectionContainers/{protectionContainerName}`;
const ITEM = `${CONTAINER}/replicationProtectedItems/{replicatedProtectedItemName}`;
const MIGRATION = `${CONTAINER}/replicationMigrationItems/{migrationItemName}`;
const MAPPING = `${CONTAINER}/replicationProtectionContainerMappings/{mappingName}`;
const RECOVERY_PLAN = `${VAULT}/replicationRecoveryPlans/{recoveryPlanName}`;
const ELIGIBILITY = `${SUBSCRIPTION}/providers/Microsoft.Compute/virtualMachines/{virtualMachineName}/providers/Microsoft.RecoveryServices/replicationEligibilityResults`;
const NETWORK = `${FABRIC}/replicationNetworks/{networkName}`;
const STORAGE = `${FABRIC}/replicationStorageClassifications/{storageClassificationName}`;
const V_CENTER = `${FABRIC}/replicationvCenters/{vCenterName}`;
const POLICY = `${VAULT}/replicationPolicies/{policyName}`;
const JOB = `${VAULT}/replicationJobs/{jobName}`;
const PROVIDER = `${FABRIC}/replicationRecoveryServicesProviders/{providerName}`;
const JOB_SETTING = `${VAULT}/replicationVaultSettings/{vaultSettingName}`;

function ep(method: string, path: string, operationId: string): EndpointSpec {
  return { method, path, operationId };
}

/** 100% of the operations defined in the OpenAPI document (126 operations over 96 paths). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  ep("GET", ELIGIBILITY, "ReplicationEligibilityResults_List"),
  ep("GET", `${ELIGIBILITY}/default`, "ReplicationEligibilityResults_Get"),
  ep("GET", `${SUBSCRIPTION}/providers/Microsoft.RecoveryServices/operations`, "Operations_List"),
  ep("GET", `${VAULT}/replicationAlertSettings`, "ReplicationAlertSettings_List"),
  ep("GET", `${VAULT}/replicationAlertSettings/{alertSettingName}`, "ReplicationAlertSettings_Get"),
  ep("PUT", `${VAULT}/replicationAlertSettings/{alertSettingName}`, "ReplicationAlertSettings_Create"),
  ep("GET", `${VAULT}/replicationEvents`, "ReplicationEvents_List"),
  ep("GET", `${VAULT}/replicationEvents/{eventName}`, "ReplicationEvents_Get"),
  ep("GET", `${VAULT}/replicationFabrics`, "ReplicationFabrics_List"),
  ep("GET", FABRIC, "ReplicationFabrics_Get"),
  ep("PUT", FABRIC, "ReplicationFabrics_Create"),
  ep("DELETE", FABRIC, "ReplicationFabrics_Purge"),
  ep("POST", `${FABRIC}/checkConsistency`, "ReplicationFabrics_CheckConsistency"),
  ep("POST", `${FABRIC}/migratetoaad`, "ReplicationFabrics_MigrateToAad"),
  ep("POST", `${FABRIC}/reassociateGateway`, "ReplicationFabrics_ReassociateGateway"),
  ep("POST", `${FABRIC}/remove`, "ReplicationFabrics_Delete"),
  ep("POST", `${FABRIC}/renewCertificate`, "ReplicationFabrics_RenewCertificate"),
  ep("GET", `${FABRIC}/replicationLogicalNetworks`, "ReplicationLogicalNetworks_ListByReplicationFabrics"),
  ep("GET", `${FABRIC}/replicationLogicalNetworks/{logicalNetworkName}`, "ReplicationLogicalNetworks_Get"),
  ep("GET", `${FABRIC}/replicationNetworks`, "ReplicationNetworks_ListByReplicationFabrics"),
  ep("GET", NETWORK, "ReplicationNetworks_Get"),
  ep("GET", `${NETWORK}/replicationNetworkMappings`, "ReplicationNetworkMappings_ListByReplicationNetworks"),
  ep("GET", `${NETWORK}/replicationNetworkMappings/{networkMappingName}`, "ReplicationNetworkMappings_Get"),
  ep("PUT", `${NETWORK}/replicationNetworkMappings/{networkMappingName}`, "ReplicationNetworkMappings_Create"),
  ep("PATCH", `${NETWORK}/replicationNetworkMappings/{networkMappingName}`, "ReplicationNetworkMappings_Update"),
  ep("DELETE", `${NETWORK}/replicationNetworkMappings/{networkMappingName}`, "ReplicationNetworkMappings_Delete"),
  ep("GET", `${FABRIC}/replicationProtectionContainers`, "ReplicationProtectionContainers_ListByReplicationFabrics"),
  ep("GET", CONTAINER, "ReplicationProtectionContainers_Get"),
  ep("PUT", CONTAINER, "ReplicationProtectionContainers_Create"),
  ep("POST", `${CONTAINER}/discoverProtectableItem`, "ReplicationProtectionContainers_DiscoverProtectableItem"),
  ep("POST", `${CONTAINER}/remove`, "ReplicationProtectionContainers_Delete"),
  ep("POST", `${CONTAINER}/switchprotection`, "ReplicationProtectionContainers_SwitchProtection"),
  ep("GET", `${CONTAINER}/replicationMigrationItems`, "ReplicationMigrationItems_ListByReplicationProtectionContainers"),
  ep("GET", MIGRATION, "ReplicationMigrationItems_Get"),
  ep("PUT", MIGRATION, "ReplicationMigrationItems_Create"),
  ep("PATCH", MIGRATION, "ReplicationMigrationItems_Update"),
  ep("DELETE", MIGRATION, "ReplicationMigrationItems_Delete"),
  ep("POST", `${MIGRATION}/migrate`, "ReplicationMigrationItems_Migrate"),
  ep("GET", `${MIGRATION}/migrationRecoveryPoints`, "MigrationRecoveryPoints_ListByReplicationMigrationItems"),
  ep("GET", `${MIGRATION}/migrationRecoveryPoints/{migrationRecoveryPointName}`, "MigrationRecoveryPoints_Get"),
  ep("POST", `${MIGRATION}/testMigrate`, "ReplicationMigrationItems_TestMigrate"),
  ep("POST", `${MIGRATION}/testMigrateCleanup`, "ReplicationMigrationItems_TestMigrateCleanup"),
  ep("GET", `${CONTAINER}/replicationProtectableItems`, "ReplicationProtectableItems_ListByReplicationProtectionContainers"),
  ep("GET", `${CONTAINER}/replicationProtectableItems/{protectableItemName}`, "ReplicationProtectableItems_Get"),
  ep("GET", `${CONTAINER}/replicationProtectedItems`, "ReplicationProtectedItems_ListByReplicationProtectionContainers"),
  ep("GET", ITEM, "ReplicationProtectedItems_Get"),
  ep("PUT", ITEM, "ReplicationProtectedItems_Create"),
  ep("PATCH", ITEM, "ReplicationProtectedItems_Update"),
  ep("DELETE", ITEM, "ReplicationProtectedItems_Purge"),
  ep("POST", `${ITEM}/ResolveHealthErrors`, "ReplicationProtectedItems_ResolveHealthErrors"),
  ep("POST", `${ITEM}/addDisks`, "ReplicationProtectedItems_AddDisks"),
  ep("POST", `${ITEM}/applyRecoveryPoint`, "ReplicationProtectedItems_ApplyRecoveryPoint"),
  ep("POST", `${ITEM}/failoverCommit`, "ReplicationProtectedItems_FailoverCommit"),
  ep("POST", `${ITEM}/plannedFailover`, "ReplicationProtectedItems_PlannedFailover"),
  ep("POST", `${ITEM}/reProtect`, "ReplicationProtectedItems_Reprotect"),
  ep("GET", `${ITEM}/recoveryPoints`, "RecoveryPoints_ListByReplicationProtectedItems"),
  ep("GET", `${ITEM}/recoveryPoints/{recoveryPointName}`, "RecoveryPoints_Get"),
  ep("POST", `${ITEM}/remove`, "ReplicationProtectedItems_Delete"),
  ep("POST", `${ITEM}/removeDisks`, "ReplicationProtectedItems_RemoveDisks"),
  ep("POST", `${ITEM}/repairReplication`, "ReplicationProtectedItems_RepairReplication"),
  ep("GET", `${ITEM}/targetComputeSizes`, "TargetComputeSizes_ListByReplicationProtectedItems"),
  ep("POST", `${ITEM}/testFailover`, "ReplicationProtectedItems_TestFailover"),
  ep("POST", `${ITEM}/testFailoverCleanup`, "ReplicationProtectedItems_TestFailoverCleanup"),
  ep("POST", `${ITEM}/unplannedFailover`, "ReplicationProtectedItems_UnplannedFailover"),
  ep("POST", `${CONTAINER}/replicationProtectedItems/{replicationProtectedItemName}/updateMobilityService`, "ReplicationProtectedItems_UpdateMobilityService"),
  ep("GET", `${CONTAINER}/replicationProtectionContainerMappings`, "ReplicationProtectionContainerMappings_ListByReplicationProtectionContainers"),
  ep("GET", MAPPING, "ReplicationProtectionContainerMappings_Get"),
  ep("PUT", MAPPING, "ReplicationProtectionContainerMappings_Create"),
  ep("PATCH", MAPPING, "ReplicationProtectionContainerMappings_Update"),
  ep("DELETE", MAPPING, "ReplicationProtectionContainerMappings_Purge"),
  ep("POST", `${MAPPING}/remove`, "ReplicationProtectionContainerMappings_Delete"),
  ep("GET", `${FABRIC}/replicationRecoveryServicesProviders`, "ReplicationRecoveryServicesProviders_ListByReplicationFabrics"),
  ep("GET", PROVIDER, "ReplicationRecoveryServicesProviders_Get"),
  ep("PUT", PROVIDER, "ReplicationRecoveryServicesProviders_Create"),
  ep("DELETE", PROVIDER, "ReplicationRecoveryServicesProviders_Purge"),
  ep("POST", `${PROVIDER}/refreshProvider`, "ReplicationRecoveryServicesProviders_RefreshProvider"),
  ep("POST", `${PROVIDER}/remove`, "ReplicationRecoveryServicesProviders_Delete"),
  ep("GET", `${FABRIC}/replicationStorageClassifications`, "ReplicationStorageClassifications_ListByReplicationFabrics"),
  ep("GET", STORAGE, "ReplicationStorageClassifications_Get"),
  ep("GET", `${STORAGE}/replicationStorageClassificationMappings`, "ReplicationStorageClassificationMappings_ListByReplicationStorageClassifications"),
  ep("GET", `${STORAGE}/replicationStorageClassificationMappings/{storageClassificationMappingName}`, "ReplicationStorageClassificationMappings_Get"),
  ep("PUT", `${STORAGE}/replicationStorageClassificationMappings/{storageClassificationMappingName}`, "ReplicationStorageClassificationMappings_Create"),
  ep("DELETE", `${STORAGE}/replicationStorageClassificationMappings/{storageClassificationMappingName}`, "ReplicationStorageClassificationMappings_Delete"),
  ep("GET", `${FABRIC}/replicationvCenters`, "ReplicationvCenters_ListByReplicationFabrics"),
  ep("GET", V_CENTER, "ReplicationvCenters_Get"),
  ep("PUT", V_CENTER, "ReplicationvCenters_Create"),
  ep("PATCH", V_CENTER, "ReplicationvCenters_Update"),
  ep("DELETE", V_CENTER, "ReplicationvCenters_Delete"),
  ep("GET", `${VAULT}/replicationJobs`, "ReplicationJobs_List"),
  ep("POST", `${VAULT}/replicationJobs/export`, "ReplicationJobs_Export"),
  ep("GET", JOB, "ReplicationJobs_Get"),
  ep("POST", `${JOB}/cancel`, "ReplicationJobs_Cancel"),
  ep("POST", `${JOB}/restart`, "ReplicationJobs_Restart"),
  ep("POST", `${JOB}/resume`, "ReplicationJobs_Resume"),
  ep("GET", `${VAULT}/replicationMigrationItems`, "ReplicationMigrationItems_List"),
  ep("GET", `${VAULT}/replicationNetworkMappings`, "ReplicationNetworkMappings_List"),
  ep("GET", `${VAULT}/replicationNetworks`, "ReplicationNetworks_List"),
  ep("GET", `${VAULT}/replicationPolicies`, "ReplicationPolicies_List"),
  ep("GET", POLICY, "ReplicationPolicies_Get"),
  ep("PUT", POLICY, "ReplicationPolicies_Create"),
  ep("PATCH", POLICY, "ReplicationPolicies_Update"),
  ep("DELETE", POLICY, "ReplicationPolicies_Delete"),
  ep("GET", `${VAULT}/replicationProtectedItems`, "ReplicationProtectedItems_List"),
  ep("GET", `${VAULT}/replicationProtectionContainerMappings`, "ReplicationProtectionContainerMappings_List"),
  ep("GET", `${VAULT}/replicationProtectionContainers`, "ReplicationProtectionContainers_List"),
  ep("GET", `${VAULT}/replicationRecoveryPlans`, "ReplicationRecoveryPlans_List"),
  ep("GET", RECOVERY_PLAN, "ReplicationRecoveryPlans_Get"),
  ep("PUT", RECOVERY_PLAN, "ReplicationRecoveryPlans_Create"),
  ep("PATCH", RECOVERY_PLAN, "ReplicationRecoveryPlans_Update"),
  ep("DELETE", RECOVERY_PLAN, "ReplicationRecoveryPlans_Delete"),
  ep("POST", `${RECOVERY_PLAN}/failoverCommit`, "ReplicationRecoveryPlans_FailoverCommit"),
  ep("POST", `${RECOVERY_PLAN}/plannedFailover`, "ReplicationRecoveryPlans_PlannedFailover"),
  ep("POST", `${RECOVERY_PLAN}/reProtect`, "ReplicationRecoveryPlans_Reprotect"),
  ep("POST", `${RECOVERY_PLAN}/testFailover`, "ReplicationRecoveryPlans_TestFailover"),
  ep("POST", `${RECOVERY_PLAN}/testFailoverCleanup`, "ReplicationRecoveryPlans_TestFailoverCleanup"),
  ep("POST", `${RECOVERY_PLAN}/unplannedFailover`, "ReplicationRecoveryPlans_UnplannedFailover"),
  ep("GET", `${VAULT}/replicationRecoveryServicesProviders`, "ReplicationRecoveryServicesProviders_List"),
  ep("GET", `${VAULT}/replicationStorageClassificationMappings`, "ReplicationStorageClassificationMappings_List"),
  ep("GET", `${VAULT}/replicationStorageClassifications`, "ReplicationStorageClassifications_List"),
  ep("GET", `${VAULT}/replicationSupportedOperatingSystems`, "SupportedOperatingSystems_Get"),
  ep("GET", `${VAULT}/replicationVaultHealth`, "ReplicationVaultHealth_Get"),
  ep("POST", `${VAULT}/replicationVaultHealth/default/refresh`, "ReplicationVaultHealth_Refresh"),
  ep("GET", `${VAULT}/replicationVaultSettings`, "ReplicationVaultSetting_List"),
  ep("GET", JOB_SETTING, "ReplicationVaultSetting_Get"),
  ep("PUT", JOB_SETTING, "ReplicationVaultSetting_Create"),
  ep("GET", `${VAULT}/replicationvCenters`, "ReplicationvCenters_List"),
];
