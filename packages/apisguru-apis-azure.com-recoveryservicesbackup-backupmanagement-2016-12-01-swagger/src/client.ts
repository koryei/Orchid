/**
 * Zero-dependency TypeScript SDK for the Azure Recovery Services Backup
 * management API (`apisguru-apis-azure.com-recoveryservicesbackup-backupmanagement-2016-12-01-swagger`).
 *
 * Every operation is one row of a compact route table. The client methods,
 * `SDK_ENDPOINTS` and the MCP tool catalogue are all derived from that table,
 * so the minified bundle stays small while OpenAPI endpoint parity stays 100%.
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

/**
 * Route table: `[method, path template, operationId, flags]`.
 *
 * Flags: `a` returns an accepted result instead of a body, `b` takes a JSON
 * body, `f` forwards `$filter`, `l` forwards `$filter` and `$skipToken`.
 */
const ROUTES: readonly (readonly [string, string, string, string])[] = [
  ["GET", `${V}/backupEngines`, "BackupEngines_List", "l"],
  ["GET", `${V}/backupEngines/{backupEngineName}`, "BackupEngines_Get", "l"],
  ["GET", `${V}/backupFabrics/{fabricName}${O}`, "ProtectionContainerRefreshOperationResults_Get", "a"],
  ["GET", C, "ProtectionContainers_Get", ""],
  ["GET", `${C}${O}`, "ProtectionContainerOperationResults_Get", ""],
  ["DELETE", I, "ProtectedItems_Delete", "a"],
  ["GET", I, "ProtectedItems_Get", "f"],
  ["PUT", I, "ProtectedItems_CreateOrUpdate", "ab"],
  ["POST", `${I}/backup`, "Backups_Trigger", "ab"],
  ["GET", `${I}${O}`, "ProtectedItemOperationResults_Get", ""],
  ["GET", `${I}/operationsStatus/{operationId}`, "ProtectedItemOperationStatuses_Get", ""],
  ["GET", `${I}/recoveryPoints`, "RecoveryPoints_List", "f"],
  ["GET", R, "RecoveryPoints_Get", ""],
  ["POST", `${R}/provisionInstantItemRecovery`, "ItemLevelRecoveryConnections_Provision", "ab"],
  ["POST", `${R}/restore`, "Restores_Trigger", "ab"],
  ["POST", `${R}/revokeInstantItemRecovery`, "ItemLevelRecoveryConnections_Revoke", "a"],
  ["POST", `${V}/backupFabrics/{fabricName}/refreshContainers`, "ProtectionContainers_Refresh", "a"],
  ["GET", `${V}/backupJobs${O}`, "ExportJobsOperationResults_Get", ""],
  ["POST", `${V}/backupJobs/{jobName}/cancel`, "JobCancellations_Trigger", "a"],
  ["GET", `${V}/backupJobs/{jobName}${O}`, "JobOperationResults_Get", "a"],
  ["POST", `${V}/backupJobsExport`, "Jobs_Export", "af"],
  ["GET", `${V}/backupOperationResults/{operationId}`, "BackupOperationResults_Get", "a"],
  ["GET", `${V}/backupOperations/{operationId}`, "BackupOperationStatuses_Get", ""],
  ["GET", `${V}/backupPolicies`, "BackupPolicies_List", "f"],
  ["DELETE", `${V}/backupPolicies/{policyName}`, "ProtectionPolicies_Delete", "a"],
  ["GET", `${V}/backupPolicies/{policyName}`, "ProtectionPolicies_Get", ""],
  ["PUT", `${V}/backupPolicies/{policyName}`, "ProtectionPolicies_CreateOrUpdate", "b"],
  ["GET", `${V}/backupPolicies/{policyName}${O}`, "ProtectionPolicyOperationResults_Get", ""],
  ["GET", `${V}/backupPolicies/{policyName}/operations/{operationId}`, "ProtectionPolicyOperationStatuses_Get", ""],
  ["GET", `${V}/backupProtectableItems`, "BackupProtectableItems_List", "l"],
  ["GET", `${V}/backupProtectedItems`, "BackupProtectedItems_List", "l"],
  ["GET", `${V}/backupProtectionContainers`, "BackupProtectionContainers_List", "f"],
  ["POST", `${V}/backupSecurityPIN`, "SecurityPINs_Get", ""],
  ["GET", `${V}/backupUsageSummaries`, "BackupUsageSummaries_List", "l"],
  ["GET", `${V}/backupconfig/vaultconfig`, "BackupResourceVaultConfigs_Get", ""],
  ["PATCH", `${V}/backupconfig/vaultconfig`, "BackupResourceVaultConfigs_Update", "b"],
  ["GET", `${V}/backupstorageconfig/vaultstorageconfig`, "BackupResourceStorageConfigs_Get", ""],
  ["PATCH", `${V}/backupstorageconfig/vaultstorageconfig`, "BackupResourceStorageConfigs_Update", "a"],
];

/** 100% of the operations defined in the backup management OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Client method name derived from an operation id (`BackupEngines_List` -> `backupEnginesList`). */
export function methodName(operationId: string): string {
  const [head = "", tail = ""] = operationId.split("_");
  return head.charAt(0).toLowerCase() + head.slice(1) + tail;
}

/** MCP tool name derived from an operation id (`BackupEngines_List` -> `backupEngines_list`). */
export function toolName(operationId: string): string {
  const [head = "", tail = ""] = operationId.split("_");
  return `${head.charAt(0).toLowerCase()}${head.slice(1)}_${tail.charAt(0).toLowerCase()}${tail.slice(1)}`;
}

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

/** Generic ARM payload with a typed `properties` bag. */
export interface ResourceOf<Props> extends Resource {
  readonly properties?: Props;
}

/** Generic pageable ARM list payload. */
export interface ResourceListOf<Item> extends ResourceList {
  readonly value?: readonly Item[];
}

/** Base backup engine. */
export interface BackupEngineBase {
  readonly backupManagementType?: string;
  readonly friendlyName?: string;
  readonly registrationStatus?: string;
}

/** Base class for containers holding backup items. */
export interface ProtectionContainer {
  readonly backupManagementType?: string;
  readonly containerType?: string;
  readonly friendlyName?: string;
  readonly healthStatus?: string;
}

/** Base class for backup items. */
export interface ProtectedItem {
  readonly backupManagementType?: string;
  readonly containerName?: string;
  readonly lastRecoveryPoint?: string;
  readonly policyId?: string;
  readonly protectedItemType?: string;
  readonly sourceResourceId?: string;
}

/** Base class for backup copies and backup requests. */
export interface RecoveryPoint {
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

/** Error information associated with an operation status call. */
export interface OperationStatusError {
  readonly code?: string;
  readonly message?: string;
}

/** Base class for additional operation status information. */
export interface OperationStatusExtendedInfo {
  readonly objectType?: string;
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

/** The name of a usage entry. */
export interface NameInfo {
  readonly localizedValue?: string;
  readonly value?: string;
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

/** Path parameters every operation accepts, plus the OData filters. */
type Paths = VaultParams & FilterOptions;

/** One generated operation method without a request body. */
export type Operation<Result> = <Params extends Paths>(params: Params, options?: RequestOptions) => Promise<Result>;

/** One generated operation method with a JSON request body. */
export type BodyOperation<Result, Body> = <Params extends Paths>(
  params: Params,
  body: Body,
  options?: RequestOptions
) => Promise<Result>;

/** Typed surface of every generated operation method. */
export interface OperationMethods {
  backupEnginesList: Operation<ResourceListOf<ResourceOf<BackupEngineBase>>>;
  backupEnginesGet: Operation<ResourceOf<BackupEngineBase>>;
  protectionContainerRefreshOperationResultsGet: Operation<AcceptedResult>;
  protectionContainersGet: Operation<ResourceOf<ProtectionContainer>>;
  protectionContainerOperationResultsGet: Operation<ResourceOf<ProtectionContainer>>;
  protectedItemsDelete: Operation<AcceptedResult>;
  protectedItemsGet: Operation<ResourceOf<ProtectedItem>>;
  protectedItemsCreateOrUpdate: BodyOperation<AcceptedResult, ResourceOf<ProtectedItem>>;
  backupsTrigger: BodyOperation<AcceptedResult, ResourceOf<RecoveryPoint>>;
  protectedItemOperationResultsGet: Operation<ResourceOf<ProtectedItem>>;
  protectedItemOperationStatusesGet: Operation<OperationStatus>;
  recoveryPointsList: Operation<ResourceListOf<ResourceOf<RecoveryPoint>>>;
  recoveryPointsGet: Operation<ResourceOf<RecoveryPoint>>;
  itemLevelRecoveryConnectionsProvision: BodyOperation<AcceptedResult, ResourceOf<RecoveryPoint>>;
  restoresTrigger: BodyOperation<AcceptedResult, ResourceOf<RecoveryPoint>>;
  itemLevelRecoveryConnectionsRevoke: Operation<AcceptedResult>;
  protectionContainersRefresh: Operation<AcceptedResult>;
  exportJobsOperationResultsGet: Operation<ResourceOf<OperationResultInfoBase>>;
  jobCancellationsTrigger: Operation<AcceptedResult>;
  jobOperationResultsGet: Operation<AcceptedResult>;
  jobsExport: Operation<AcceptedResult>;
  backupOperationResultsGet: Operation<AcceptedResult>;
  backupOperationStatusesGet: Operation<OperationStatus>;
  backupPoliciesList: Operation<ResourceListOf<ResourceOf<ProtectionPolicy>>>;
  protectionPoliciesDelete: Operation<AcceptedResult>;
  protectionPoliciesGet: Operation<ResourceOf<ProtectionPolicy>>;
  protectionPoliciesCreateOrUpdate: BodyOperation<ResourceOf<ProtectionPolicy>, ResourceOf<ProtectionPolicy>>;
  protectionPolicyOperationResultsGet: Operation<ResourceOf<ProtectionPolicy>>;
  protectionPolicyOperationStatusesGet: Operation<OperationStatus>;
  backupProtectableItemsList: Operation<ResourceListOf<Resource>>;
  backupProtectedItemsList: Operation<ResourceListOf<ResourceOf<ProtectedItem>>>;
  backupProtectionContainersList: Operation<ResourceListOf<ResourceOf<ProtectionContainer>>>;
  securityPINsGet: Operation<TokenInformation>;
  backupUsageSummariesList: Operation<BackupManagementUsageList>;
  backupResourceVaultConfigsGet: Operation<ResourceOf<BackupResourceVaultConfig>>;
  backupResourceVaultConfigsUpdate: BodyOperation<ResourceOf<BackupResourceVaultConfig>, ResourceOf<BackupResourceVaultConfig>>;
  backupResourceStorageConfigsGet: Operation<ResourceOf<BackupResourceConfig>>;
  backupResourceStorageConfigsUpdate: Operation<AcceptedResult>;
}

/**
 * Typed client for the Azure Recovery Services Backup management API.
 *
 * The operation methods are attached to the prototype from {@link ROUTES}, so
 * every OpenAPI operation exists exactly once with the same transport.
 *
 * @example
 * const client = new BackupManagementClient({ token: process.env.AZURE_TOKEN });
 * const engines = await client.backupEnginesList({ subscriptionId, resourceGroupName, vaultName });
 */
export interface BackupManagementClient extends OperationMethods {}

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

  /**
   * Dispatch one operation: fill the path template, merge the query bag with
   * `api-version` and project either the decoded body or the accepted headers.
   */
  async send(
    method: string,
    template: string,
    params: object,
    options: RequestOptions = {},
    query: Query = {},
    body?: unknown,
    accepted = false
  ): Promise<unknown> {
    const result = await this.transport(method, fill(template, params), { query, body, signal: options.signal });
    if (!accepted) {
      return result.data;
    }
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
  private async transport(method: string, path: string, options: SendOptions): Promise<RawResult> {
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

/** Prototype view used to attach the generated operation methods. */
type Prototype = Record<string, (...args: unknown[]) => Promise<unknown>>;

const prototype = BackupManagementClient.prototype as unknown as Prototype;

for (const [method, path, operationId, flags] of ROUTES) {
  const hasBody = flags.includes("b");
  const queryFlag = flags.includes("f") ? "f" : flags.includes("l") ? "l" : "";
  prototype[methodName(operationId)] = function generated(
    this: BackupManagementClient,
    ...args: unknown[]
  ): Promise<unknown> {
    const params = (args[0] ?? {}) as Paths;
    const body = hasBody ? args[1] : undefined;
    const options = (hasBody ? args[2] : args[1]) as RequestOptions | undefined;
    const query: Query =
      queryFlag === "f"
        ? { "$filter": params.filter }
        : queryFlag === "l"
          ? { "$filter": params.filter, "$skipToken": params.skipToken }
          : {};
    return this.send(method, path, params, options, query, body, flags.includes("a"));
  };
}

/** Convenience factory mirroring `new BackupManagementClient(options)`. */
export function createClient(options: ClientOptions = {}): BackupManagementClient {
  return new BackupManagementClient(options);
}
