/**
 * Zero-dependency TypeScript SDK for Amazon S3 Glacier (2012-06-01).
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `Headers` and
 * `AbortController`. Every operation of the OpenAPI document is exposed as a
 * typed method and as an entry of {@link SDK_ENDPOINTS}.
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

/** Query parameters accepted by an operation. */
export type QueryParams = Record<string, string | number | boolean | undefined>;

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Options used internally when an operation needs a query string or a body. */
export interface CallOptions extends RequestOptions {
  query?: QueryParams;
  body?: unknown;
}

/** Configuration for {@link GlacierClient}. */
export interface GlacierClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class GlacierApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "GlacierApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const SERVICE_NAME = "glacier";
export const DEFAULT_BASE_URL = `https://${SERVICE_NAME}.${DEFAULT_REGION}.amazonaws.com`;

/** Path parameters shared by every account-scoped operation. */
export interface AccountScoped {
  accountId: string;
}

/** Path parameters shared by every vault-scoped operation. */
export interface VaultScoped extends AccountScoped {
  vaultName: string;
}

/** Path parameters of a multipart upload operation. */
export interface UploadScoped extends VaultScoped {
  uploadId: string;
}

/** Path parameters of an archive operation. */
export interface ArchiveScoped extends VaultScoped {
  archiveId: string;
}

/** Path parameters of a job operation. */
export interface JobScoped extends VaultScoped {
  jobId: string;
}

/** Path parameters of a vault lock operation. */
export interface LockScoped extends VaultScoped {
  lockId: string;
}

/** Map of tag key to tag value. */
export type TagMap = Record<string, string>;

/** Response of archive creation and multipart upload completion. */
export interface ArchiveCreationOutput extends JsonObject {
  location?: string;
  checksum?: string;
  archiveId?: string;
}

/** Response of vault creation. */
export interface CreateVaultOutput extends JsonObject {
  location?: string;
}

/** Description of a vault. */
export interface DescribeVaultOutput extends JsonObject {
  VaultARN?: string;
  VaultName?: string;
  CreationDate?: string;
  LastInventoryDate?: string;
  NumberOfArchives?: number;
  SizeInBytes?: number;
}

/** Description of a Glacier job. */
export interface GlacierJobDescription extends JsonObject {
  JobId?: string;
  JobDescription?: string;
  Action?: string;
  ArchiveId?: string;
  VaultARN?: string;
  CreationDate?: string;
  Completed?: boolean;
  StatusCode?: string;
  StatusMessage?: string;
  ArchiveSizeInBytes?: number;
  InventorySizeInBytes?: number;
  SNSTopic?: string;
  CompletionDate?: string;
  SHA256TreeHash?: string;
  ArchiveSHA256TreeHash?: string;
  RetrievalByteRange?: string;
  Tier?: string;
}

/** Response of the data retrieval policy lookup. */
export interface GetDataRetrievalPolicyOutput extends JsonObject {
  Policy?: {
    Rules?: Array<{ Strategy?: string; BytesPerHour?: number }>;
  };
}

/** Response of a job output download. */
export interface GetJobOutputOutput extends JsonObject {
  body?: string;
  status?: number;
  acceptRanges?: string;
  contentType?: string;
  archiveDescription?: string;
  checksum?: string;
}

/** Response of the vault access policy lookup. */
export interface GetVaultAccessPolicyOutput extends JsonObject {
  policy?: { Policy?: string };
}

/** Response of the vault lock lookup. */
export interface GetVaultLockOutput extends JsonObject {
  Policy?: string;
  State?: string;
  ExpirationDate?: string;
  CreationDate?: string;
}

/** Response of the vault notification configuration lookup. */
export interface GetVaultNotificationsOutput extends JsonObject {
  vaultNotificationConfig?: { SNSTopic?: string; Events?: string[] };
}

/** Response of job initiation. */
export interface InitiateJobOutput extends JsonObject {
  location?: string;
  jobId?: string;
  jobOutputPath?: string;
}

/** Response of multipart upload initiation. */
export interface InitiateMultipartUploadOutput extends JsonObject {
  location?: string;
  uploadId?: string;
}

/** Response of vault lock initiation. */
export interface InitiateVaultLockOutput extends JsonObject {
  lockId?: string;
}

/** One page of jobs. */
export interface ListJobsOutput extends JsonObject {
  JobList?: GlacierJobDescription[];
  Marker?: string;
}

/** One in-progress multipart upload. */
export interface UploadListElement extends JsonObject {
  MultipartUploadId?: string;
  VaultARN?: string;
  ArchiveDescription?: string;
  PartSizeInBytes?: number;
  CreationDate?: string;
}

/** One page of multipart uploads. */
export interface ListMultipartUploadsOutput extends JsonObject {
  UploadsList?: UploadListElement[];
  Marker?: string;
}

/** One uploaded part. */
export interface PartListElement extends JsonObject {
  RangeInBytes?: string;
  SHA256TreeHash?: string;
}

/** One page of uploaded parts. */
export interface ListPartsOutput extends JsonObject {
  MultipartUploadId?: string;
  VaultARN?: string;
  ArchiveDescription?: string;
  PartSizeInBytes?: number;
  CreationDate?: string;
  Parts?: PartListElement[];
  Marker?: string;
}

/** One provisioned capacity unit. */
export interface ProvisionedCapacityDescription extends JsonObject {
  CapacityId?: string;
  StartDate?: string;
  ExpirationDate?: string;
}

/** Provisioned capacity units of an account. */
export interface ListProvisionedCapacityOutput extends JsonObject {
  ProvisionedCapacityList?: ProvisionedCapacityDescription[];
}

/** Tags attached to a vault. */
export interface ListTagsForVaultOutput extends JsonObject {
  Tags?: TagMap;
}

/** One page of vaults. */
export interface ListVaultsOutput extends JsonObject {
  VaultList?: DescribeVaultOutput[];
  Marker?: string;
}

/** Response of a provisioned capacity purchase. */
export interface PurchaseProvisionedCapacityOutput extends JsonObject {
  capacityId?: string;
}

/** Response of a part upload. */
export interface UploadMultipartPartOutput extends JsonObject {
  checksum?: string;
}

/**
 * Every path template of the OpenAPI document, keyed by a stable name.
 * Values are copied verbatim from the specification so endpoint parity can be
 * checked mechanically.
 */
export const PATHS = {
  multipartUpload: "/{accountId}/vaults/{vaultName}/multipart-uploads/{uploadId}",
  lockPolicy: "/{accountId}/vaults/{vaultName}/lock-policy",
  tagsAdd: "/{accountId}/vaults/{vaultName}/tags#operation=add",
  lockPolicyLockId: "/{accountId}/vaults/{vaultName}/lock-policy/{lockId}",
  vault: "/{accountId}/vaults/{vaultName}",
  archive: "/{accountId}/vaults/{vaultName}/archives/{archiveId}",
  accessPolicy: "/{accountId}/vaults/{vaultName}/access-policy",
  notifications: "/{accountId}/vaults/{vaultName}/notification-configuration",
  job: "/{accountId}/vaults/{vaultName}/jobs/{jobId}",
  dataRetrieval: "/{accountId}/policies/data-retrieval",
  jobOutput: "/{accountId}/vaults/{vaultName}/jobs/{jobId}/output",
  jobs: "/{accountId}/vaults/{vaultName}/jobs",
  multipartUploads: "/{accountId}/vaults/{vaultName}/multipart-uploads",
  provisionedCapacity: "/{accountId}/provisioned-capacity",
  tags: "/{accountId}/vaults/{vaultName}/tags",
  vaults: "/{accountId}/vaults",
  tagsRemove: "/{accountId}/vaults/{vaultName}/tags#operation=remove",
  archives: "/{accountId}/vaults/{vaultName}/archives",
} as const;

/** Every (method, path) pair exposed by this SDK, in specification order. */
export const SDK_ENDPOINTS: EndpointSpec[] = [
  { method: "DELETE", path: PATHS.multipartUpload, operationId: "AbortMultipartUpload" },
  { method: "POST", path: PATHS.multipartUpload, operationId: "CompleteMultipartUpload" },
  { method: "GET", path: PATHS.multipartUpload, operationId: "ListParts" },
  { method: "PUT", path: PATHS.multipartUpload, operationId: "UploadMultipartPart" },
  { method: "DELETE", path: PATHS.lockPolicy, operationId: "AbortVaultLock" },
  { method: "GET", path: PATHS.lockPolicy, operationId: "GetVaultLock" },
  { method: "POST", path: PATHS.lockPolicy, operationId: "InitiateVaultLock" },
  { method: "POST", path: PATHS.tagsAdd, operationId: "AddTagsToVault" },
  { method: "POST", path: PATHS.lockPolicyLockId, operationId: "CompleteVaultLock" },
  { method: "PUT", path: PATHS.vault, operationId: "CreateVault" },
  { method: "DELETE", path: PATHS.vault, operationId: "DeleteVault" },
  { method: "GET", path: PATHS.vault, operationId: "DescribeVault" },
  { method: "DELETE", path: PATHS.archive, operationId: "DeleteArchive" },
  { method: "DELETE", path: PATHS.accessPolicy, operationId: "DeleteVaultAccessPolicy" },
  { method: "GET", path: PATHS.accessPolicy, operationId: "GetVaultAccessPolicy" },
  { method: "PUT", path: PATHS.accessPolicy, operationId: "SetVaultAccessPolicy" },
  { method: "DELETE", path: PATHS.notifications, operationId: "DeleteVaultNotifications" },
  { method: "GET", path: PATHS.notifications, operationId: "GetVaultNotifications" },
  { method: "PUT", path: PATHS.notifications, operationId: "SetVaultNotifications" },
  { method: "GET", path: PATHS.job, operationId: "DescribeJob" },
  { method: "GET", path: PATHS.dataRetrieval, operationId: "GetDataRetrievalPolicy" },
  { method: "PUT", path: PATHS.dataRetrieval, operationId: "SetDataRetrievalPolicy" },
  { method: "GET", path: PATHS.jobOutput, operationId: "GetJobOutput" },
  { method: "POST", path: PATHS.jobs, operationId: "InitiateJob" },
  { method: "GET", path: PATHS.jobs, operationId: "ListJobs" },
  { method: "POST", path: PATHS.multipartUploads, operationId: "InitiateMultipartUpload" },
  { method: "GET", path: PATHS.multipartUploads, operationId: "ListMultipartUploads" },
  { method: "GET", path: PATHS.provisionedCapacity, operationId: "ListProvisionedCapacity" },
  { method: "POST", path: PATHS.provisionedCapacity, operationId: "PurchaseProvisionedCapacity" },
  { method: "GET", path: PATHS.tags, operationId: "ListTagsForVault" },
  { method: "GET", path: PATHS.vaults, operationId: "ListVaults" },
  { method: "POST", path: PATHS.tagsRemove, operationId: "RemoveTagsFromVault" },
  { method: "POST", path: PATHS.archives, operationId: "UploadArchive" },
];

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/**
 * Splits an OpenAPI path key carrying an operation selector fragment such as
 * `/tags#operation=add` into the wire path and the selector value.
 */
function splitOperationSelector(template: string): { path: string; operation?: string } {
  const marker = "#operation=";
  const at = template.indexOf(marker);
  if (at < 0) {
    return { path: template };
  }
  return { path: template.slice(0, at), operation: template.slice(at + marker.length) };
}

/** Replaces `{name}` placeholders with URL-encoded path parameter values. */
function fillPathParams(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

/** Appends query parameters to `path`, keeping any fragment at the end. */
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

function parseBody(text: string): unknown {
  if (text.trim().length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function errorCode(body: unknown): string | undefined {
  if (body === null || typeof body !== "object") {
    return undefined;
  }
  const record = body as Record<string, unknown>;
  const raw = record["code"] ?? record["__type"];
  if (typeof raw !== "string") {
    return undefined;
  }
  const at = raw.indexOf("#");
  return at < 0 ? raw : raw.slice(at + 1);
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

/**
 * Client for Amazon S3 Glacier.
 *
 * Transport concerns (URL building, timeouts, abort signals, retry with
 * backoff) live in one place so each endpoint method stays a thin wrapper.
 */
export class GlacierClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: GlacierClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://${SERVICE_NAME}.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a path template against the configured base origin. */
  buildUrl(
    template: string,
    pathParams: Readonly<Record<string, string>> = {},
    query: QueryParams = {}
  ): string {
    const selector = splitOperationSelector(template);
    const resolved = fillPathParams(selector.path, pathParams);
    const merged: QueryParams = { ...query };
    if (selector.operation !== undefined && merged["operation"] === undefined) {
      merged["operation"] = selector.operation;
    }
    return appendQuery(`${this.baseUrl}${resolved}`, merged);
  }

  private async send<T>(
    method: string,
    template: string,
    pathParams: Readonly<Record<string, string>>,
    options?: CallOptions
  ): Promise<T> {
    const url = this.buildUrl(template, pathParams, options?.query ?? {});
    const payload = options?.body === undefined ? undefined : JSON.stringify(options.body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (external !== undefined) {
        if (external.aborted) {
          controller.abort();
        }
        external.addEventListener("abort", onAbort);
      }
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
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (
          external?.aborted !== true &&
          RETRYABLE_STATUS.has(response.status) &&
          attempt < this.maxRetries
        ) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new GlacierApiError(
          `HTTP ${response.status} for ${method} ${url}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof GlacierApiError || external?.aborted === true) {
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

  /** Aborts a multipart upload identified by its upload ID. */
  abortMultipartUpload(p: UploadScoped, o?: RequestOptions): Promise<void> {
    return this.send<void>(
      "DELETE",
      PATHS.multipartUpload,
      { accountId: p.accountId, vaultName: p.vaultName, uploadId: p.uploadId },
      o
    );
  }

  /** Completes a multipart upload and assembles the archive. */
  completeMultipartUpload(
    p: UploadScoped & { body?: unknown },
    o?: RequestOptions
  ): Promise<ArchiveCreationOutput> {
    return this.send<ArchiveCreationOutput>(
      "POST",
      PATHS.multipartUpload,
      { accountId: p.accountId, vaultName: p.vaultName, uploadId: p.uploadId },
      { ...(o ?? {}), body: p.body }
    );
  }

  /** Lists the parts uploaded in a multipart upload. */
  listParts(
    p: UploadScoped & { marker?: string; limit?: string | number },
    o?: RequestOptions
  ): Promise<ListPartsOutput> {
    return this.send<ListPartsOutput>(
      "GET",
      PATHS.multipartUpload,
      { accountId: p.accountId, vaultName: p.vaultName, uploadId: p.uploadId },
      { ...(o ?? {}), query: { marker: p.marker, limit: p.limit } }
    );
  }

  /** Uploads one part of an archive. */
  uploadMultipartPart(
    p: UploadScoped & { body: unknown },
    o?: RequestOptions
  ): Promise<UploadMultipartPartOutput> {
    return this.send<UploadMultipartPartOutput>(
      "PUT",
      PATHS.multipartUpload,
      { accountId: p.accountId, vaultName: p.vaultName, uploadId: p.uploadId },
      { ...(o ?? {}), body: p.body }
    );
  }

  /** Aborts the vault locking process. */
  abortVaultLock(p: VaultScoped, o?: RequestOptions): Promise<void> {
    return this.send<void>(
      "DELETE",
      PATHS.lockPolicy,
      { accountId: p.accountId, vaultName: p.vaultName },
      o
    );
  }

  /** Retrieves the vault lock policy and its state. */
  getVaultLock(p: VaultScoped, o?: RequestOptions): Promise<GetVaultLockOutput> {
    return this.send<GetVaultLockOutput>(
      "GET",
      PATHS.lockPolicy,
      { accountId: p.accountId, vaultName: p.vaultName },
      o
    );
  }

  /** Initiates the vault locking process and returns a lock ID. */
  initiateVaultLock(
    p: VaultScoped & { policy?: { Policy?: string } },
    o?: RequestOptions
  ): Promise<InitiateVaultLockOutput> {
    return this.send<InitiateVaultLockOutput>(
      "POST",
      PATHS.lockPolicy,
      { accountId: p.accountId, vaultName: p.vaultName },
      { ...(o ?? {}), body: { policy: p.policy } }
    );
  }

  /** Adds tags to a vault. */
  addTagsToVault(p: VaultScoped & { Tags: TagMap }, o?: RequestOptions): Promise<void> {
    return this.send<void>(
      "POST",
      PATHS.tagsAdd,
      { accountId: p.accountId, vaultName: p.vaultName },
      { ...(o ?? {}), body: { Tags: p.Tags } }
    );
  }

  /** Completes the vault locking process with the given lock ID. */
  completeVaultLock(p: LockScoped, o?: RequestOptions): Promise<void> {
    return this.send<void>(
      "POST",
      PATHS.lockPolicyLockId,
      { accountId: p.accountId, vaultName: p.vaultName, lockId: p.lockId },
      o
    );
  }

  /** Creates a vault. */
  createVault(p: VaultScoped, o?: RequestOptions): Promise<CreateVaultOutput> {
    return this.send<CreateVaultOutput>(
      "PUT",
      PATHS.vault,
      { accountId: p.accountId, vaultName: p.vaultName },
      o
    );
  }

  /** Deletes an empty vault. */
  deleteVault(p: VaultScoped, o?: RequestOptions): Promise<void> {
    return this.send<void>(
      "DELETE",
      PATHS.vault,
      { accountId: p.accountId, vaultName: p.vaultName },
      o
    );
  }

  /** Returns metadata about a vault. */
  describeVault(p: VaultScoped, o?: RequestOptions): Promise<DescribeVaultOutput> {
    return this.send<DescribeVaultOutput>(
      "GET",
      PATHS.vault,
      { accountId: p.accountId, vaultName: p.vaultName },
      o
    );
  }

  /** Deletes an archive from a vault. */
  deleteArchive(p: ArchiveScoped, o?: RequestOptions): Promise<void> {
    return this.send<void>(
      "DELETE",
      PATHS.archive,
      { accountId: p.accountId, vaultName: p.vaultName, archiveId: p.archiveId },
      o
    );
  }

  /** Deletes the access policy of a vault. */
  deleteVaultAccessPolicy(p: VaultScoped, o?: RequestOptions): Promise<void> {
    return this.send<void>(
      "DELETE",
      PATHS.accessPolicy,
      { accountId: p.accountId, vaultName: p.vaultName },
      o
    );
  }

  /** Retrieves the access policy of a vault. */
  getVaultAccessPolicy(p: VaultScoped, o?: RequestOptions): Promise<GetVaultAccessPolicyOutput> {
    return this.send<GetVaultAccessPolicyOutput>(
      "GET",
      PATHS.accessPolicy,
      { accountId: p.accountId, vaultName: p.vaultName },
      o
    );
  }

  /** Configures the access policy of a vault. */
  setVaultAccessPolicy(
    p: VaultScoped & { policy?: { Policy?: string } },
    o?: RequestOptions
  ): Promise<void> {
    return this.send<void>(
      "PUT",
      PATHS.accessPolicy,
      { accountId: p.accountId, vaultName: p.vaultName },
      { ...(o ?? {}), body: { policy: p.policy } }
    );
  }

  /** Deletes the notification configuration of a vault. */
  deleteVaultNotifications(p: VaultScoped, o?: RequestOptions): Promise<void> {
    return this.send<void>(
      "DELETE",
      PATHS.notifications,
      { accountId: p.accountId, vaultName: p.vaultName },
      o
    );
  }

  /** Retrieves the notification configuration of a vault. */
  getVaultNotifications(p: VaultScoped, o?: RequestOptions): Promise<GetVaultNotificationsOutput> {
    return this.send<GetVaultNotificationsOutput>(
      "GET",
      PATHS.notifications,
      { accountId: p.accountId, vaultName: p.vaultName },
      o
    );
  }

  /** Configures notifications for a vault. */
  setVaultNotifications(
    p: VaultScoped & { vaultNotificationConfig?: { SNSTopic?: string; Events?: string[] } },
    o?: RequestOptions
  ): Promise<void> {
    return this.send<void>(
      "PUT",
      PATHS.notifications,
      { accountId: p.accountId, vaultName: p.vaultName },
      { ...(o ?? {}), body: { vaultNotificationConfig: p.vaultNotificationConfig } }
    );
  }

  /** Returns information about a previously initiated job. */
  describeJob(p: JobScoped, o?: RequestOptions): Promise<GlacierJobDescription> {
    return this.send<GlacierJobDescription>(
      "GET",
      PATHS.job,
      { accountId: p.accountId, vaultName: p.vaultName, jobId: p.jobId },
      o
    );
  }

  /** Returns the current data retrieval policy of the account. */
  getDataRetrievalPolicy(p: AccountScoped, o?: RequestOptions): Promise<GetDataRetrievalPolicyOutput> {
    return this.send<GetDataRetrievalPolicyOutput>(
      "GET",
      PATHS.dataRetrieval,
      { accountId: p.accountId },
      o
    );
  }

  /** Sets the data retrieval policy of the account. */
  setDataRetrievalPolicy(
    p: AccountScoped & { Policy?: { Rules?: Array<{ Strategy?: string; BytesPerHour?: number }> } },
    o?: RequestOptions
  ): Promise<void> {
    return this.send<void>(
      "PUT",
      PATHS.dataRetrieval,
      { accountId: p.accountId },
      { ...(o ?? {}), body: { Policy: p.Policy } }
    );
  }

  /** Downloads the output of a job, optionally a byte range. */
  getJobOutput(
    p: JobScoped & { range?: string },
    o?: RequestOptions
  ): Promise<GetJobOutputOutput> {
    const headers: Record<string, string> = { ...(o?.headers ?? {}) };
    if (p.range !== undefined) {
      headers["Range"] = p.range;
    }
    return this.send<GetJobOutputOutput>(
      "GET",
      PATHS.jobOutput,
      { accountId: p.accountId, vaultName: p.vaultName, jobId: p.jobId },
      { ...(o ?? {}), headers }
    );
  }

  /** Initiates an archive retrieval, inventory retrieval or select job. */
  initiateJob(
    p: VaultScoped & { jobParameters?: JsonObject },
    o?: RequestOptions
  ): Promise<InitiateJobOutput> {
    return this.send<InitiateJobOutput>(
      "POST",
      PATHS.jobs,
      { accountId: p.accountId, vaultName: p.vaultName },
      { ...(o ?? {}), body: { jobParameters: p.jobParameters } }
    );
  }

  /** Lists jobs for a vault. */
  listJobs(
    p: VaultScoped & {
      limit?: string | number;
      marker?: string;
      statuscode?: string;
      completed?: string | boolean;
    },
    o?: RequestOptions
  ): Promise<ListJobsOutput> {
    return this.send<ListJobsOutput>(
      "GET",
      PATHS.jobs,
      { accountId: p.accountId, vaultName: p.vaultName },
      {
        ...(o ?? {}),
        query: {
          limit: p.limit,
          marker: p.marker,
          statuscode: p.statuscode,
          completed: p.completed,
        },
      }
    );
  }

  /** Initiates a multipart upload and returns its ID. */
  initiateMultipartUpload(
    p: VaultScoped & { partSize?: string | number; archiveDescription?: string },
    o?: RequestOptions
  ): Promise<InitiateMultipartUploadOutput> {
    const headers: Record<string, string> = { ...(o?.headers ?? {}) };
    if (p.partSize !== undefined) {
      headers["x-amz-part-size"] = String(p.partSize);
    }
    if (p.archiveDescription !== undefined) {
      headers["x-amz-archive-description"] = p.archiveDescription;
    }
    return this.send<InitiateMultipartUploadOutput>(
      "POST",
      PATHS.multipartUploads,
      { accountId: p.accountId, vaultName: p.vaultName },
      { ...(o ?? {}), headers }
    );
  }

  /** Lists in-progress multipart uploads for a vault. */
  listMultipartUploads(
    p: VaultScoped & { marker?: string; limit?: string | number },
    o?: RequestOptions
  ): Promise<ListMultipartUploadsOutput> {
    return this.send<ListMultipartUploadsOutput>(
      "GET",
      PATHS.multipartUploads,
      { accountId: p.accountId, vaultName: p.vaultName },
      { ...(o ?? {}), query: { marker: p.marker, limit: p.limit } }
    );
  }

  /** Lists the provisioned capacity units of the account. */
  listProvisionedCapacity(p: AccountScoped, o?: RequestOptions): Promise<ListProvisionedCapacityOutput> {
    return this.send<ListProvisionedCapacityOutput>(
      "GET",
      PATHS.provisionedCapacity,
      { accountId: p.accountId },
      o
    );
  }

  /** Purchases a provisioned capacity unit for the account. */
  purchaseProvisionedCapacity(
    p: AccountScoped,
    o?: RequestOptions
  ): Promise<PurchaseProvisionedCapacityOutput> {
    return this.send<PurchaseProvisionedCapacityOutput>(
      "POST",
      PATHS.provisionedCapacity,
      { accountId: p.accountId },
      o
    );
  }

  /** Lists the tags attached to a vault. */
  listTagsForVault(p: VaultScoped, o?: RequestOptions): Promise<ListTagsForVaultOutput> {
    return this.send<ListTagsForVaultOutput>(
      "GET",
      PATHS.tags,
      { accountId: p.accountId, vaultName: p.vaultName },
      o
    );
  }

  /** Lists the vaults owned by the account. */
  listVaults(
    p: AccountScoped & { marker?: string; limit?: string | number },
    o?: RequestOptions
  ): Promise<ListVaultsOutput> {
    return this.send<ListVaultsOutput>(
      "GET",
      PATHS.vaults,
      { accountId: p.accountId },
      { ...(o ?? {}), query: { marker: p.marker, limit: p.limit } }
    );
  }

  /** Removes one or more tags from a vault. */
  removeTagsFromVault(p: VaultScoped & { TagKeys?: string[] }, o?: RequestOptions): Promise<void> {
    return this.send<void>(
      "POST",
      PATHS.tagsRemove,
      { accountId: p.accountId, vaultName: p.vaultName },
      { ...(o ?? {}), body: { TagKeys: p.TagKeys } }
    );
  }

  /** Uploads an archive to a vault. */
  uploadArchive(
    p: VaultScoped & { body: unknown; archiveDescription?: string; treeHash?: string },
    o?: RequestOptions
  ): Promise<ArchiveCreationOutput> {
    const headers: Record<string, string> = { ...(o?.headers ?? {}) };
    if (p.archiveDescription !== undefined) {
      headers["x-amz-archive-description"] = p.archiveDescription;
    }
    if (p.treeHash !== undefined) {
      headers["x-amz-sha256-tree-hash"] = p.treeHash;
    }
    return this.send<ArchiveCreationOutput>(
      "POST",
      PATHS.archives,
      { accountId: p.accountId, vaultName: p.vaultName },
      { ...(o ?? {}), headers, body: p.body }
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: GlacierClientConfig = {}): GlacierClient {
  return new GlacierClient(config);
}
