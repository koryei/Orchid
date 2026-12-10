/**
 * Zero-dependency TypeScript SDK for the Azure Recovery Services Backup
 * `bms` API (`apisguru-apis-azure.com-recoveryservicesbackup-bms-2019-06-15-swagger`).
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
const ITEM = `${VAULT}/backupFabrics/{fabricName}/protectionContainers/{containerName}/protectedItems/{protectedItemName}`;
const RECOVERY_POINT = `${ITEM}/recoveryPoints/{recoveryPointId}`;
const JOB = `${VAULT}/backupJobs/{jobName}`;
const POLICY = `${VAULT}/backupPolicies/{policyName}`;

/** Endpoint path templates keyed by operation group. */
const PATHS = {
  item: ITEM,
  itemOperationResults: `${ITEM}/operationResults/{operationId}`,
  recoveryPoints: `${ITEM}/recoveryPoints`,
  recoveryPoint: RECOVERY_POINT,
  restore: `${RECOVERY_POINT}/restore`,
  jobs: `${VAULT}/backupJobs`,
  exportJobsOperationResults: `${VAULT}/backupJobs/operationResults/{operationId}`,
  job: JOB,
  jobCancel: `${JOB}/cancel`,
  jobOperationResults: `${JOB}/operationResults/{operationId}`,
  jobsExport: `${VAULT}/backupJobsExport`,
  policies: `${VAULT}/backupPolicies`,
  policy: POLICY,
  policyOperationResults: `${POLICY}/operationResults/{operationId}`,
  protectedItems: `${VAULT}/backupProtectedItems`,
  validateOperation: `${VAULT}/backupValidateOperation`,
  vaultConfig: `${VAULT}/backupconfig/vaultconfig`,
} as const;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "DELETE", path: PATHS.item, operationId: "ProtectedItems_Delete" },
  { method: "GET", path: PATHS.item, operationId: "ProtectedItems_Get" },
  { method: "PUT", path: PATHS.item, operationId: "ProtectedItems_CreateOrUpdate" },
  { method: "GET", path: PATHS.itemOperationResults, operationId: "ProtectedItemOperationResults_Get" },
  { method: "GET", path: PATHS.recoveryPoints, operationId: "RecoveryPoints_List" },
  { method: "GET", path: PATHS.recoveryPoint, operationId: "RecoveryPoints_Get" },
  { method: "POST", path: PATHS.restore, operationId: "Restores_Trigger" },
  { method: "GET", path: PATHS.jobs, operationId: "BackupJobs_List" },
  { method: "GET", path: PATHS.exportJobsOperationResults, operationId: "ExportJobsOperationResults_Get" },
  { method: "GET", path: PATHS.job, operationId: "JobDetails_Get" },
  { method: "POST", path: PATHS.jobCancel, operationId: "JobCancellations_Trigger" },
  { method: "GET", path: PATHS.jobOperationResults, operationId: "JobOperationResults_Get" },
  { method: "POST", path: PATHS.jobsExport, operationId: "Jobs_Export" },
  { method: "GET", path: PATHS.policies, operationId: "BackupPolicies_List" },
  { method: "GET", path: PATHS.policy, operationId: "ProtectionPolicies_Get" },
  { method: "PUT", path: PATHS.policy, operationId: "ProtectionPolicies_CreateOrUpdate" },
  { method: "GET", path: PATHS.policyOperationResults, operationId: "ProtectionPolicyOperationResults_Get" },
  { method: "GET", path: PATHS.protectedItems, operationId: "BackupProtectedItems_List" },
  { method: "POST", path: PATHS.validateOperation, operationId: "Operation_Validate" },
  { method: "GET", path: PATHS.vaultConfig, operationId: "BackupResourceVaultConfigs_Get" },
  { method: "PATCH", path: PATHS.vaultConfig, operationId: "BackupResourceVaultConfigs_Update" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value substituted into a `{placeholder}` path segment. */
export type PathValue = string | number;

/** Path parameters shared by every operation of the document. */
export interface SubscriptionScope {
  subscriptionId: string;
  resourceGroupName: string;
  vaultName: string;
  apiVersion?: string;
}

/** Path parameters addressing one protected item. */
export interface ProtectedItemScope extends SubscriptionScope {
  fabricName: string;
  containerName: string;
  protectedItemName: string;
}

/** Path parameters addressing one recovery point. */
export interface RecoveryPointScope extends ProtectedItemScope {
  recoveryPointId: string;
}

/** Free-form ARM resource returned by the backup APIs. */
export interface ArmResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly eTag?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: Record<string, unknown>;
}

/** Pageable ARM resource list (`value` + `nextLink`). */
export interface ArmResourceList<T extends ArmResource = ArmResource> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value (default `2019-06-15`). */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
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

/** Options carrying an optional request body. */
export interface BodyOptions extends RequestOptions {
  body?: unknown;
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
const DEFAULT_API_VERSION = "2019-06-15";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

/**
 * Typed client for the Azure Recovery Services Backup `bms` API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const jobs = await client.backupJobsList({
 *   subscriptionId: "00000000-0000-0000-0000-000000000000",
 *   resourceGroupName: "rg",
 *   vaultName: "vault",
 * });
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

  /** Substitute `{name}` placeholders with URI-encoded path values. */
  static expandPath(template: string, params: Record<string, PathValue | undefined>): string {
    return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = params[name];
      if (value === undefined || value === null || String(value).length === 0) {
        throw new Error(`Missing required path parameter: ${name}`);
      }
      return encodeURIComponent(String(value));
    });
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

  /** `DELETE` a protected item. */
  async protectedItemsDelete(
    params: ProtectedItemScope,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("DELETE", OrchidClient.expandPath(PATHS.item, { ...params }), {}, options);
  }

  /** `GET` one protected item. */
  async protectedItemsGet(
    params: ProtectedItemScope & { filter?: string },
    options: RequestOptions = {}
  ): Promise<ArmResource | undefined> {
    return this.request("GET", OrchidClient.expandPath(PATHS.item, { ...params }), {
      "api-version": params.apiVersion,
      $filter: params.filter,
    }, options);
  }

  /** `PUT` (enable or modify) one protected item. */
  async protectedItemsCreateOrUpdate(
    params: ProtectedItemScope,
    body: unknown,
    options: RequestOptions = {}
  ): Promise<ArmResource | undefined> {
    return this.request(
      "PUT",
      OrchidClient.expandPath(PATHS.item, { ...params }),
      { "api-version": params.apiVersion },
      { ...options, body }
    );
  }

  /** `GET` the result of a protected item operation. */
  async protectedItemOperationResultsGet(
    params: ProtectedItemScope & { operationId: string },
    options: RequestOptions = {}
  ): Promise<ArmResource | undefined> {
    return this.request(
      "GET",
      OrchidClient.expandPath(PATHS.itemOperationResults, { ...params }),
      { "api-version": params.apiVersion },
      options
    );
  }

  /** `GET` the recovery points of a protected item. */
  async recoveryPointsList(
    params: ProtectedItemScope & { filter?: string },
    options: RequestOptions = {}
  ): Promise<ArmResourceList | undefined> {
    return this.request(
      "GET",
      OrchidClient.expandPath(PATHS.recoveryPoints, { ...params }),
      { "api-version": params.apiVersion, $filter: params.filter },
      options
    );
  }

  /** `GET` one recovery point. */
  async recoveryPointsGet(
    params: RecoveryPointScope,
    options: RequestOptions = {}
  ): Promise<ArmResource | undefined> {
    return this.request(
      "GET",
      OrchidClient.expandPath(PATHS.recoveryPoint, { ...params }),
      { "api-version": params.apiVersion },
      options
    );
  }

  /** `POST` a restore request for one recovery point. */
  async restoresTrigger(
    params: RecoveryPointScope,
    body: unknown,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "POST",
      OrchidClient.expandPath(PATHS.restore, { ...params }),
      { "api-version": params.apiVersion },
      { ...options, body }
    );
  }

  /** `GET` a pageable list of jobs. */
  async backupJobsList(
    params: SubscriptionScope & { filter?: string; skipToken?: string },
    options: RequestOptions = {}
  ): Promise<ArmResourceList | undefined> {
    return this.request("GET", OrchidClient.expandPath(PATHS.jobs, { ...params }), {
      "api-version": params.apiVersion,
      $filter: params.filter,
      $skipToken: params.skipToken,
    }, options);
  }

  /** `GET` the result of an export jobs operation. */
  async exportJobsOperationResultsGet(
    params: SubscriptionScope & { operationId: string },
    options: RequestOptions = {}
  ): Promise<ArmResource | undefined> {
    return this.request(
      "GET",
      OrchidClient.expandPath(PATHS.exportJobsOperationResults, { ...params }),
      { "api-version": params.apiVersion },
      options
    );
  }

  /** `GET` extended details of one job. */
  async jobDetailsGet(
    params: SubscriptionScope & { jobName: string },
    options: RequestOptions = {}
  ): Promise<ArmResource | undefined> {
    return this.request(
      "GET",
      OrchidClient.expandPath(PATHS.job, { ...params }),
      { "api-version": params.apiVersion },
      options
    );
  }

  /** `POST` a job cancellation. */
  async jobCancellationsTrigger(
    params: SubscriptionScope & { jobName: string },
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "POST",
      OrchidClient.expandPath(PATHS.jobCancel, { ...params }),
      { "api-version": params.apiVersion },
      options
    );
  }

  /** `GET` the result of a job operation. */
  async jobOperationResultsGet(
    params: SubscriptionScope & { jobName: string; operationId: string },
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      OrchidClient.expandPath(PATHS.jobOperationResults, { ...params }),
      { "api-version": params.apiVersion },
      options
    );
  }

  /** `POST` an export of jobs matching an OData filter. */
  async jobsExport(
    params: SubscriptionScope & { filter?: string },
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("POST", OrchidClient.expandPath(PATHS.jobsExport, { ...params }), {
      "api-version": params.apiVersion,
      $filter: params.filter,
    }, options);
  }

  /** `GET` the backup policies of a vault. */
  async backupPoliciesList(
    params: SubscriptionScope & { filter?: string },
    options: RequestOptions = {}
  ): Promise<ArmResourceList | undefined> {
    return this.request("GET", OrchidClient.expandPath(PATHS.policies, { ...params }), {
      "api-version": params.apiVersion,
      $filter: params.filter,
    }, options);
  }

  /** `GET` one protection policy. */
  async protectionPoliciesGet(
    params: SubscriptionScope & { policyName: string },
    options: RequestOptions = {}
  ): Promise<ArmResource | undefined> {
    return this.request(
      "GET",
      OrchidClient.expandPath(PATHS.policy, { ...params }),
      { "api-version": params.apiVersion },
      options
    );
  }

  /** `PUT` a protection policy. */
  async protectionPoliciesCreateOrUpdate(
    params: SubscriptionScope & { policyName: string },
    body: unknown,
    options: RequestOptions = {}
  ): Promise<ArmResource | undefined> {
    return this.request(
      "PUT",
      OrchidClient.expandPath(PATHS.policy, { ...params }),
      { "api-version": params.apiVersion },
      { ...options, body }
    );
  }

  /** `GET` the result of a protection policy operation. */
  async protectionPolicyOperationResultsGet(
    params: SubscriptionScope & { policyName: string; operationId: string },
    options: RequestOptions = {}
  ): Promise<ArmResource | undefined> {
    return this.request(
      "GET",
      OrchidClient.expandPath(PATHS.policyOperationResults, { ...params }),
      { "api-version": params.apiVersion },
      options
    );
  }

  /** `GET` every protected item of a vault. */
  async backupProtectedItemsList(
    params: SubscriptionScope & { filter?: string; skipToken?: string },
    options: RequestOptions = {}
  ): Promise<ArmResourceList | undefined> {
    return this.request("GET", OrchidClient.expandPath(PATHS.protectedItems, { ...params }), {
      "api-version": params.apiVersion,
      $filter: params.filter,
      $skipToken: params.skipToken,
    }, options);
  }

  /** `POST` a validate-operation request. */
  async operationValidate(
    params: SubscriptionScope,
    body: unknown,
    options: RequestOptions = {}
  ): Promise<ArmResource | undefined> {
    return this.request(
      "POST",
      OrchidClient.expandPath(PATHS.validateOperation, { ...params }),
      { "api-version": params.apiVersion },
      { ...options, body }
    );
  }

  /** `GET` the vault backup configuration. */
  async backupResourceVaultConfigsGet(
    params: SubscriptionScope,
    options: RequestOptions = {}
  ): Promise<ArmResource | undefined> {
    return this.request(
      "GET",
      OrchidClient.expandPath(PATHS.vaultConfig, { ...params }),
      { "api-version": params.apiVersion },
      options
    );
  }

  /** `PATCH` the vault backup configuration. */
  async backupResourceVaultConfigsUpdate(
    params: SubscriptionScope,
    body: unknown,
    options: RequestOptions = {}
  ): Promise<ArmResource | undefined> {
    return this.request(
      "PATCH",
      OrchidClient.expandPath(PATHS.vaultConfig, { ...params }),
      { "api-version": params.apiVersion },
      { ...options, body }
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: BodyOptions
  ): Promise<T> {
    const { apiVersion, ...rest } = query;
    const url = this.buildUrl(path, {
      ...rest,
      "api-version": apiVersion ?? this.apiVersion,
    });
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
        let payload: string | undefined;
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          ...(payload === undefined ? {} : { body: payload }),
        });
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
