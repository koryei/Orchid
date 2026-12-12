/**
 * Zero-dependency TypeScript SDK for the AWS Backup API (2018-11-15).
 *
 * Built exclusively on Web Standards: fetch, URL, Headers and AbortController.
 * Requests are REST style against `backup.{region}.amazonaws.com`; `{param}`
 * path selectors are taken from the operation input, every remaining scalar
 * field is serialized into the query string (AWS REST style), and the optional
 * `body` property carries the JSON request document.
 */

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Query string values accepted by the service. */
export type QueryParams = Record<string, string | number | boolean | undefined>;

/** Input accepted by every generated SDK method. */
export type OperationInput = JsonObject & { body?: JsonObject };

/** Result of every SDK call: the decoded JSON response document. */
export type OperationResult = JsonObject;

/** Configuration for the SDK client. */
export interface BackupClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class BackupApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "BackupApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://backup.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Every operation of the API as `[operationId, method, path]`. */
export const OPERATIONS = [
  ["CancelLegalHold", "DELETE", "/legal-holds/{legalHoldId}#cancelDescription"],
  ["CreateBackupPlan", "PUT", "/backup/plans/"],
  ["ListBackupPlans", "GET", "/backup/plans/"],
  ["CreateBackupSelection", "PUT", "/backup/plans/{backupPlanId}/selections/"],
  ["ListBackupSelections", "GET", "/backup/plans/{backupPlanId}/selections/"],
  ["CreateBackupVault", "PUT", "/backup-vaults/{backupVaultName}"],
  ["DeleteBackupVault", "DELETE", "/backup-vaults/{backupVaultName}"],
  ["DescribeBackupVault", "GET", "/backup-vaults/{backupVaultName}"],
  ["CreateFramework", "POST", "/audit/frameworks"],
  ["ListFrameworks", "GET", "/audit/frameworks"],
  ["CreateLegalHold", "POST", "/legal-holds/"],
  ["ListLegalHolds", "GET", "/legal-holds/"],
  ["CreateReportPlan", "POST", "/audit/report-plans"],
  ["ListReportPlans", "GET", "/audit/report-plans"],
  ["DeleteBackupPlan", "DELETE", "/backup/plans/{backupPlanId}"],
  ["UpdateBackupPlan", "POST", "/backup/plans/{backupPlanId}"],
  ["DeleteBackupSelection", "DELETE", "/backup/plans/{backupPlanId}/selections/{selectionId}"],
  ["GetBackupSelection", "GET", "/backup/plans/{backupPlanId}/selections/{selectionId}"],
  ["DeleteBackupVaultAccessPolicy", "DELETE", "/backup-vaults/{backupVaultName}/access-policy"],
  ["GetBackupVaultAccessPolicy", "GET", "/backup-vaults/{backupVaultName}/access-policy"],
  ["PutBackupVaultAccessPolicy", "PUT", "/backup-vaults/{backupVaultName}/access-policy"],
  ["DeleteBackupVaultLockConfiguration", "DELETE", "/backup-vaults/{backupVaultName}/vault-lock"],
  ["PutBackupVaultLockConfiguration", "PUT", "/backup-vaults/{backupVaultName}/vault-lock"],
  [
    "DeleteBackupVaultNotifications",
    "DELETE",
    "/backup-vaults/{backupVaultName}/notification-configuration",
  ],
  [
    "GetBackupVaultNotifications",
    "GET",
    "/backup-vaults/{backupVaultName}/notification-configuration",
  ],
  [
    "PutBackupVaultNotifications",
    "PUT",
    "/backup-vaults/{backupVaultName}/notification-configuration",
  ],
  ["DeleteFramework", "DELETE", "/audit/frameworks/{frameworkName}"],
  ["DescribeFramework", "GET", "/audit/frameworks/{frameworkName}"],
  ["UpdateFramework", "PUT", "/audit/frameworks/{frameworkName}"],
  [
    "DeleteRecoveryPoint",
    "DELETE",
    "/backup-vaults/{backupVaultName}/recovery-points/{recoveryPointArn}",
  ],
  [
    "DescribeRecoveryPoint",
    "GET",
    "/backup-vaults/{backupVaultName}/recovery-points/{recoveryPointArn}",
  ],
  [
    "UpdateRecoveryPointLifecycle",
    "POST",
    "/backup-vaults/{backupVaultName}/recovery-points/{recoveryPointArn}",
  ],
  ["DeleteReportPlan", "DELETE", "/audit/report-plans/{reportPlanName}"],
  ["DescribeReportPlan", "GET", "/audit/report-plans/{reportPlanName}"],
  ["UpdateReportPlan", "PUT", "/audit/report-plans/{reportPlanName}"],
  ["DescribeBackupJob", "GET", "/backup-jobs/{backupJobId}"],
  ["StopBackupJob", "POST", "/backup-jobs/{backupJobId}"],
  ["DescribeCopyJob", "GET", "/copy-jobs/{copyJobId}"],
  ["DescribeGlobalSettings", "GET", "/global-settings"],
  ["UpdateGlobalSettings", "PUT", "/global-settings"],
  ["DescribeProtectedResource", "GET", "/resources/{resourceArn}"],
  ["DescribeRegionSettings", "GET", "/account-settings"],
  ["UpdateRegionSettings", "PUT", "/account-settings"],
  ["DescribeReportJob", "GET", "/audit/report-jobs/{reportJobId}"],
  ["DescribeRestoreJob", "GET", "/restore-jobs/{restoreJobId}"],
  [
    "DisassociateRecoveryPoint",
    "POST",
    "/backup-vaults/{backupVaultName}/recovery-points/{recoveryPointArn}/disassociate",
  ],
  [
    "DisassociateRecoveryPointFromParent",
    "DELETE",
    "/backup-vaults/{backupVaultName}/recovery-points/{recoveryPointArn}/parentAssociation",
  ],
  ["ExportBackupPlanTemplate", "GET", "/backup/plans/{backupPlanId}/toTemplate/"],
  ["GetBackupPlan", "GET", "/backup/plans/{backupPlanId}/"],
  ["GetBackupPlanFromJSON", "POST", "/backup/template/json/toPlan"],
  ["GetBackupPlanFromTemplate", "GET", "/backup/template/plans/{templateId}/toPlan"],
  ["GetLegalHold", "GET", "/legal-holds/{legalHoldId}/"],
  [
    "GetRecoveryPointRestoreMetadata",
    "GET",
    "/backup-vaults/{backupVaultName}/recovery-points/{recoveryPointArn}/restore-metadata",
  ],
  ["GetSupportedResourceTypes", "GET", "/supported-resource-types"],
  ["ListBackupJobs", "GET", "/backup-jobs/"],
  ["ListBackupPlanTemplates", "GET", "/backup/template/plans"],
  ["ListBackupPlanVersions", "GET", "/backup/plans/{backupPlanId}/versions/"],
  ["ListBackupVaults", "GET", "/backup-vaults/"],
  ["ListCopyJobs", "GET", "/copy-jobs/"],
  ["ListProtectedResources", "GET", "/resources/"],
  [
    "ListRecoveryPointsByBackupVault",
    "GET",
    "/backup-vaults/{backupVaultName}/recovery-points/",
  ],
  ["ListRecoveryPointsByLegalHold", "GET", "/legal-holds/{legalHoldId}/recovery-points"],
  ["ListRecoveryPointsByResource", "GET", "/resources/{resourceArn}/recovery-points/"],
  ["ListReportJobs", "GET", "/audit/report-jobs"],
  ["ListRestoreJobs", "GET", "/restore-jobs/"],
  ["ListTags", "GET", "/tags/{resourceArn}/"],
  ["StartBackupJob", "PUT", "/backup-jobs"],
  ["StartCopyJob", "PUT", "/copy-jobs"],
  ["StartReportJob", "POST", "/audit/report-jobs/{reportPlanName}"],
  ["StartRestoreJob", "PUT", "/restore-jobs"],
  ["TagResource", "POST", "/tags/{resourceArn}"],
  ["UntagResource", "POST", "/untag/{resourceArn}"],
] as const;

/** Operation identifier accepted by {@link BackupClient.call}. */
export type OperationId = (typeof OPERATIONS)[number][0];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map(
  ([operationId, method, path]) => ({ method, path, operationId })
);

/** One generated SDK method per operation. */
export type OperationMethods = {
  [K in OperationId]: (
    input?: OperationInput,
    options?: RequestOptions
  ) => Promise<OperationResult>;
};

/** The SDK client: transport helpers plus one method per operation. */
export type BackupClient = {
  readonly baseUrl: string;
  buildUrl(path: string): string;
  call(
    operationId: OperationId,
    input?: OperationInput,
    options?: RequestOptions
  ): Promise<OperationResult>;
} & OperationMethods;

/** Fills `{param}` placeholders in `template`, percent-encoding each value. */
export function fillPath(template: string, params: Record<string, unknown>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value === null) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    const raw = String(value);
    if (raw.length === 0) {
      throw new Error(`Empty path parameter: ${key}`);
    }
    return encodeURIComponent(raw);
  });
}

/** Names of the `{param}` placeholders in a path template. */
export function pathParamNames(template: string): string[] {
  return [...template.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
}

/**
 * Appends `params` to `path`, keeping any `#fragment` at the end of the URL.
 * `undefined` and empty values are dropped so optional inputs stay off the wire.
 */
export function appendQuery(path: string, params: QueryParams): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    entries.push([key, String(value)]);
  }
  if (entries.length === 0) {
    return path;
  }
  const qs = new URLSearchParams(entries).toString();
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const sep = head.includes("?") ? "&" : "?";
  return `${head}${sep}${qs}${tail}`;
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin (SSRF guard).
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

function toQuery(input: OperationInput, reserved: ReadonlySet<string>): QueryParams {
  const query: QueryParams = {};
  for (const [key, value] of Object.entries(input)) {
    if (key === "body" || reserved.has(key)) {
      continue;
    }
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      query[key] = value;
    }
  }
  return query;
}

/** Transport shared by every generated method. */
class Transport {
  readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: BackupClientConfig) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://backup.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  async request(
    operationId: string,
    method: string,
    path: string,
    body: JsonObject | undefined,
    options?: RequestOptions
  ): Promise<OperationResult> {
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return (parsed ?? {}) as OperationResult;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new BackupApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof BackupApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: BackupClientConfig = {}): BackupClient {
  const transport = new Transport(config);
  const methods: Record<string, unknown> = {};
  for (const [operationId, method, path] of OPERATIONS) {
    const reserved = new Set(pathParamNames(path));
    methods[operationId] = async (
      input: OperationInput = {},
      options?: RequestOptions
    ): Promise<OperationResult> =>
      transport.request(
        operationId,
        method,
        appendQuery(fillPath(path, input), toQuery(input, reserved)),
        input.body,
        options
      );
  }
  const call = async (
    operationId: OperationId,
    input?: OperationInput,
    options?: RequestOptions
  ): Promise<OperationResult> => {
    const fn = methods[operationId];
    if (typeof fn !== "function") {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return (fn as (i?: OperationInput, o?: RequestOptions) => Promise<OperationResult>)(
      input,
      options
    );
  };
  return Object.assign(transport, { call }, methods) as unknown as BackupClient;
}
