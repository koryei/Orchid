/**
 * Zero-dependency TypeScript SDK for Amazon S3 Glacier (2012-06-01).
 *
 * Runtime code uses only Web Standards: `fetch`, `URL`, `Headers` and
 * `AbortController`. Every operation is one row of a compact table; the table
 * drives both {@link SDK_ENDPOINTS} and the generated client methods, so
 * endpoint parity is structural and the bundle stays small.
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
  Policy?: { Rules?: Array<{ Strategy?: string; BytesPerHour?: number }> };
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

type PathName = keyof typeof PATHS;

/**
 * One row per operation: `METHOD pathName operationId`.
 * The operation ID doubles as the generated client method name.
 */
const TABLE = [
  "DELETE multipartUpload AbortMultipartUpload",
  "POST multipartUpload CompleteMultipartUpload",
  "GET multipartUpload ListParts",
  "PUT multipartUpload UploadMultipartPart",
  "DELETE lockPolicy AbortVaultLock",
  "GET lockPolicy GetVaultLock",
  "POST lockPolicy InitiateVaultLock",
  "POST tagsAdd AddTagsToVault",
  "POST lockPolicyLockId CompleteVaultLock",
  "PUT vault CreateVault",
  "DELETE vault DeleteVault",
  "GET vault DescribeVault",
  "DELETE archive DeleteArchive",
  "DELETE accessPolicy DeleteVaultAccessPolicy",
  "GET accessPolicy GetVaultAccessPolicy",
  "PUT accessPolicy SetVaultAccessPolicy",
  "DELETE notifications DeleteVaultNotifications",
  "GET notifications GetVaultNotifications",
  "PUT notifications SetVaultNotifications",
  "GET job DescribeJob",
  "GET dataRetrieval GetDataRetrievalPolicy",
  "PUT dataRetrieval SetDataRetrievalPolicy",
  "GET jobOutput GetJobOutput",
  "POST jobs InitiateJob",
  "GET jobs ListJobs",
  "POST multipartUploads InitiateMultipartUpload",
  "GET multipartUploads ListMultipartUploads",
  "GET provisionedCapacity ListProvisionedCapacity",
  "POST provisionedCapacity PurchaseProvisionedCapacity",
  "GET tags ListTagsForVault",
  "GET vaults ListVaults",
  "POST tagsRemove RemoveTagsFromVault",
  "POST archives UploadArchive",
] as const;

/** Every (method, path) pair exposed by this SDK, in specification order. */
export const SDK_ENDPOINTS: EndpointSpec[] = TABLE.map((row) => {
  const [method, resource, operationId] = row.split(" ");
  return {
    method: method ?? "",
    path: PATHS[resource as PathName],
    operationId: operationId ?? "",
  };
});

const RETRYABLE = new Set([429, 500, 502, 503, 504]);
const SELECTOR = "#operation=";

/** Splits `/tags#operation=add` into the wire path and its selector value. */
function splitSelector(template: string): { path: string; operation?: string } {
  const at = template.indexOf(SELECTOR);
  return at < 0
    ? { path: template }
    : { path: template.slice(0, at), operation: template.slice(at + SELECTOR.length) };
}

/** Replaces `{name}` placeholders with URL-encoded path parameter values. */
function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_m, name: string) => {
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
    if (value !== undefined && value !== "") {
      entries.push([key, String(value)]);
    }
  }
  if (entries.length === 0) {
    return path;
  }
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  return `${head}${head.includes("?") ? "&" : "?"}${new URLSearchParams(entries).toString()}${tail}`;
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

function backoff(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  return Number.isFinite(seconds) && seconds > 0
    ? Math.min(seconds * 1000, 2000)
    : 50 * (attempt + 1);
}

/**
 * Client for Amazon S3 Glacier.
 *
 * Transport concerns (URL building, timeouts, abort signals, retry with
 * backoff) live in one place; endpoint methods are generated from the table.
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
    const selector = splitSelector(template);
    const merged: QueryParams = { ...query };
    if (selector.operation !== undefined && merged["operation"] === undefined) {
      merged["operation"] = selector.operation;
    }
    return appendQuery(`${this.baseUrl}${fillPath(selector.path, pathParams)}`, merged);
  }

  /** Sends one request, retrying retryable failures with backoff. */
  async send<T>(
    method: string,
    template: string,
    pathParams: Readonly<Record<string, string>>,
    options?: CallOptions
  ): Promise<T> {
    const url = this.buildUrl(template, pathParams, options?.query ?? {});
    const payload = options?.body === undefined ? undefined : JSON.stringify(options.body);
    const external = options?.signal ?? this.signal;

    for (let attempt = 0; ; attempt += 1) {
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
          RETRYABLE.has(response.status) &&
          attempt < this.maxRetries
        ) {
          await sleep(backoff(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new GlacierApiError(
          `HTTP ${response.status} for ${method} ${url}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        if (error instanceof GlacierApiError || external?.aborted === true) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(backoff(attempt, null));
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
  }
}

/** Arguments accepted by every generated endpoint method. */
interface MethodArgs {
  accountId: string;
  vaultName?: string;
  uploadId?: string;
  archiveId?: string;
  jobId?: string;
  lockId?: string;
  marker?: string;
  limit?: string | number;
  statuscode?: string;
  completed?: string | boolean;
  partSize?: string | number;
  archiveDescription?: string;
  treeHash?: string;
  range?: string;
  Tags?: TagMap;
  TagKeys?: string[];
  policy?: { Policy?: string };
  Policy?: { Rules?: Array<{ Strategy?: string; BytesPerHour?: number }> };
  vaultNotificationConfig?: { SNSTopic?: string; Events?: string[] };
  jobParameters?: JsonObject;
  body?: unknown;
}

/** Endpoint methods generated from the operation table. */
export interface GlacierClient {
  abortMultipartUpload(p: MethodArgs, o?: RequestOptions): Promise<void>;
  completeMultipartUpload(p: MethodArgs, o?: RequestOptions): Promise<ArchiveCreationOutput>;
  listParts(p: MethodArgs, o?: RequestOptions): Promise<ListPartsOutput>;
  uploadMultipartPart(p: MethodArgs, o?: RequestOptions): Promise<UploadMultipartPartOutput>;
  abortVaultLock(p: MethodArgs, o?: RequestOptions): Promise<void>;
  getVaultLock(p: MethodArgs, o?: RequestOptions): Promise<GetVaultLockOutput>;
  initiateVaultLock(p: MethodArgs, o?: RequestOptions): Promise<InitiateVaultLockOutput>;
  addTagsToVault(p: MethodArgs, o?: RequestOptions): Promise<void>;
  completeVaultLock(p: MethodArgs, o?: RequestOptions): Promise<void>;
  createVault(p: MethodArgs, o?: RequestOptions): Promise<CreateVaultOutput>;
  deleteVault(p: MethodArgs, o?: RequestOptions): Promise<void>;
  describeVault(p: MethodArgs, o?: RequestOptions): Promise<DescribeVaultOutput>;
  deleteArchive(p: MethodArgs, o?: RequestOptions): Promise<void>;
  deleteVaultAccessPolicy(p: MethodArgs, o?: RequestOptions): Promise<void>;
  getVaultAccessPolicy(p: MethodArgs, o?: RequestOptions): Promise<GetVaultAccessPolicyOutput>;
  setVaultAccessPolicy(p: MethodArgs, o?: RequestOptions): Promise<void>;
  deleteVaultNotifications(p: MethodArgs, o?: RequestOptions): Promise<void>;
  getVaultNotifications(p: MethodArgs, o?: RequestOptions): Promise<GetVaultNotificationsOutput>;
  setVaultNotifications(p: MethodArgs, o?: RequestOptions): Promise<void>;
  describeJob(p: MethodArgs, o?: RequestOptions): Promise<GlacierJobDescription>;
  getDataRetrievalPolicy(p: MethodArgs, o?: RequestOptions): Promise<GetDataRetrievalPolicyOutput>;
  setDataRetrievalPolicy(p: MethodArgs, o?: RequestOptions): Promise<void>;
  getJobOutput(p: MethodArgs, o?: RequestOptions): Promise<GetJobOutputOutput>;
  initiateJob(p: MethodArgs, o?: RequestOptions): Promise<InitiateJobOutput>;
  listJobs(p: MethodArgs, o?: RequestOptions): Promise<ListJobsOutput>;
  initiateMultipartUpload(
    p: MethodArgs,
    o?: RequestOptions
  ): Promise<InitiateMultipartUploadOutput>;
  listMultipartUploads(p: MethodArgs, o?: RequestOptions): Promise<ListMultipartUploadsOutput>;
  listProvisionedCapacity(
    p: MethodArgs,
    o?: RequestOptions
  ): Promise<ListProvisionedCapacityOutput>;
  purchaseProvisionedCapacity(
    p: MethodArgs,
    o?: RequestOptions
  ): Promise<PurchaseProvisionedCapacityOutput>;
  listTagsForVault(p: MethodArgs, o?: RequestOptions): Promise<ListTagsForVaultOutput>;
  listVaults(p: MethodArgs, o?: RequestOptions): Promise<ListVaultsOutput>;
  removeTagsFromVault(p: MethodArgs, o?: RequestOptions): Promise<void>;
  uploadArchive(p: MethodArgs, o?: RequestOptions): Promise<ArchiveCreationOutput>;
}

const PATH_KEYS = ["accountId", "vaultName", "uploadId", "archiveId", "jobId", "lockId"] as const;
const QUERY_KEYS = ["marker", "limit", "statuscode", "completed"] as const;
const HEADER_KEYS: ReadonlyArray<readonly [string, string]> = [
  ["range", "Range"],
  ["partSize", "x-amz-part-size"],
  ["archiveDescription", "x-amz-archive-description"],
  ["treeHash", "x-amz-sha256-tree-hash"],
];
/** Body fields sent verbatim under their own key. */
const BODY_KEYS = [
  "Tags",
  "TagKeys",
  "policy",
  "Policy",
  "vaultNotificationConfig",
  "jobParameters",
] as const;

type Callable = (p: MethodArgs, o?: RequestOptions) => Promise<unknown>;

const methods = GlacierClient.prototype as unknown as Record<string, Callable>;

for (const row of TABLE) {
  const [method, resource, operationId] = row.split(" ");
  const template: string = PATHS[resource as PathName];
  const id = operationId ?? "";
  methods[id.charAt(0).toLowerCase() + id.slice(1)] = function endpoint(
    this: GlacierClient,
    p: MethodArgs,
    o?: RequestOptions
  ): Promise<unknown> {
    const pathParams: Record<string, string> = {};
    for (const key of PATH_KEYS) {
      const value = p[key];
      if (value !== undefined) {
        pathParams[key] = value;
      }
    }
    const query: QueryParams = {};
    for (const key of QUERY_KEYS) {
      const value = p[key];
      if (value !== undefined) {
        query[key] = value;
      }
    }
    const headers: Record<string, string> = { ...(o?.headers ?? {}) };
    for (const [key, header] of HEADER_KEYS) {
      const value = p[key as "range"];
      if (value !== undefined) {
        headers[header] = String(value);
      }
    }
    let body: JsonObject | undefined;
    for (const key of BODY_KEYS) {
      const value = p[key];
      if (value !== undefined) {
        body = { ...body, [key]: value };
      }
    }
    return this.send(method ?? "GET", template, pathParams, {
      ...(o ?? {}),
      query,
      headers,
      body: p.body === undefined ? body : p.body,
    });
  };
}

/** Creates a client with the given configuration. */
export function createClient(config: GlacierClientConfig = {}): GlacierClient {
  return new GlacierClient(config);
}
