/**
 * Zero-dependency TypeScript SDK for Amazon QLDB (2019-01-02).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation of the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-qldb-2019-01-02-openapi.json`
 * maps 1:1 to an entry of {@link SDK_ENDPOINTS} and to a typed method.
 */
import { appendQuery, expandPath, resolveSameOrigin, type QueryParams, type QueryValue } from "./url";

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

/** Configuration for {@link QldbClient}. */
export interface QldbClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response from QLDB. */
export class QldbApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "QldbApiError";
    this.status = status;
    this.body = body;
  }
}

/** AWS region used when none is configured. */
export const DEFAULT_REGION = "us-east-1";

/** Builds the regional QLDB endpoint URL. */
export function regionEndpoint(region: string = DEFAULT_REGION): string {
  return `https://qldb.${region}.amazonaws.com`;
}

/** Default endpoint, in the us-east-1 region. */
export const DEFAULT_BASE_URL = regionEndpoint();

/** Permissions mode of a ledger. */
export type PermissionsMode = "ALLOW_ALL" | "STANDARD";

/** Lifecycle state of a ledger. */
export type LedgerState = "CREATING" | "ACTIVE" | "DELETING" | "DELETED";

/** State of encryption at rest for a ledger. */
export type EncryptionStatus = "ENABLED" | "UPDATING" | "KMS_KEY_INACCESSIBLE";

/** State of a journal export job. */
export type ExportStatus = "IN_PROGRESS" | "COMPLETED" | "CANCELLED";

/** State of a journal stream. */
export type StreamStatus = "ACTIVE" | "COMPLETED" | "CANCELED" | "FAILED" | "IMPAIRED";

/** Output format of an exported journal. */
export type OutputFormat = "ION_BINARY" | "ION_TEXT" | "JSON";

/** Server-side encryption type for exported journal objects. */
export type S3ObjectEncryptionType = "SSE_KMS" | "SSE_S3" | "NO_ENCRYPTION";

/** Error cause of an impaired journal stream. */
export type ErrorCause = "KINESIS_STREAM_NOT_FOUND" | "IAM_PERMISSION_REVOKED";

/** Map of tag keys to tag values. */
export type Tags = Record<string, string | null>;

/** A value encoded in Amazon Ion text. */
export interface ValueHolder extends JsonObject {
  IonText?: string;
}

/** Summary of one ledger returned by ListLedgers. */
export interface LedgerSummary extends JsonObject {
  Name?: string;
  State?: LedgerState;
  CreationDateTime?: string;
}

/** Encryption description of a ledger. */
export interface LedgerEncryptionDescription extends JsonObject {
  KmsKeyArn?: string;
  EncryptionStatus?: EncryptionStatus;
  InaccessibleKmsKeyDateTime?: string;
}

/** Kinesis destination of a journal stream. */
export interface KinesisConfiguration extends JsonObject {
  StreamArn?: string;
  AggregationEnabled?: boolean;
}

/** Description of a journal stream. */
export interface JournalKinesisStreamDescription extends JsonObject {
  LedgerName?: string;
  CreationTime?: string;
  InclusiveStartTime?: string;
  ExclusiveEndTime?: string;
  RoleArn?: string;
  StreamId?: string;
  Arn?: string;
  Status?: StreamStatus;
  KinesisConfiguration?: KinesisConfiguration;
  ErrorCause?: ErrorCause;
  StreamName?: string;
}

/** S3 destination of a journal export. */
export interface S3ExportConfiguration extends JsonObject {
  Bucket: string;
  Prefix: string;
  EncryptionConfiguration: {
    ObjectEncryptionType: S3ObjectEncryptionType;
    KmsKeyArn?: string;
  };
}

/** Description of a journal export job. */
export interface JournalS3ExportDescription extends JsonObject {
  LedgerName?: string;
  ExportId?: string;
  ExportCreationTime?: string;
  Status?: ExportStatus;
  InclusiveStartTime?: string;
  ExclusiveEndTime?: string;
  S3ExportConfiguration?: S3ExportConfiguration;
  RoleArn?: string;
  OutputFormat?: OutputFormat;
}

/** Pagination inputs shared by every list operation. */
export interface PaginationInput {
  max_results?: number;
  next_token?: string;
  MaxResults?: string;
  NextToken?: string;
  [key: string]: QueryValue;
}

export interface CreateLedgerInput extends JsonObject {
  Name: string;
  PermissionsMode: PermissionsMode;
  Tags?: Tags;
  DeletionProtection?: boolean;
  KmsKey?: string;
}

export interface UpdateLedgerInput extends JsonObject {
  DeletionProtection?: boolean;
  KmsKey?: string;
}

export interface UpdateLedgerPermissionsModeInput extends JsonObject {
  PermissionsMode: PermissionsMode;
}

export interface ExportJournalToS3Input extends JsonObject {
  InclusiveStartTime: string;
  ExclusiveEndTime: string;
  S3ExportConfiguration: S3ExportConfiguration;
  RoleArn: string;
  OutputFormat?: OutputFormat;
}

export interface GetBlockInput extends JsonObject {
  BlockAddress: ValueHolder;
  DigestTipAddress?: ValueHolder;
}

export interface GetRevisionInput extends JsonObject {
  BlockAddress: ValueHolder;
  DocumentId: string;
  DigestTipAddress?: ValueHolder;
}

export interface StreamJournalToKinesisInput extends JsonObject {
  RoleArn: string;
  InclusiveStartTime: string;
  KinesisConfiguration: KinesisConfiguration;
  StreamName: string;
  Tags?: Tags;
  ExclusiveEndTime?: string;
}

export interface TagResourceInput extends JsonObject {
  Tags: Tags;
}

export interface DescribeLedgerResponse extends JsonObject {
  Name?: string;
  Arn?: string;
  State?: LedgerState;
  CreationDateTime?: string;
  PermissionsMode?: PermissionsMode;
  DeletionProtection?: boolean;
  EncryptionDescription?: LedgerEncryptionDescription;
}

export interface UpdateLedgerResponse extends JsonObject {
  Name?: string;
  Arn?: string;
  State?: LedgerState;
  CreationDateTime?: string;
  DeletionProtection?: boolean;
  EncryptionDescription?: LedgerEncryptionDescription;
}

export interface CreateLedgerResponse extends JsonObject {
  Name?: string;
  Arn?: string;
  State?: LedgerState;
  CreationDateTime?: string;
  PermissionsMode?: PermissionsMode;
  DeletionProtection?: boolean;
  KmsKeyArn?: string;
}

export interface ListLedgersResponse extends JsonObject {
  Ledgers?: LedgerSummary[];
  NextToken?: string;
}

export interface ListTagsForResourceResponse extends JsonObject {
  Tags?: Tags;
}

export interface GetDigestResponse extends JsonObject {
  Digest: string;
  DigestTipAddress: ValueHolder;
}

export interface GetBlockResponse extends JsonObject {
  Block: ValueHolder;
  Proof?: ValueHolder;
}

export interface GetRevisionResponse extends JsonObject {
  Proof?: ValueHolder;
  Revision: ValueHolder;
}

/** Operation ids in OpenAPI document order. */
export const OPERATION_IDS = [
  "CancelJournalKinesisStream",
  "DescribeJournalKinesisStream",
  "CreateLedger",
  "ListLedgers",
  "DeleteLedger",
  "DescribeLedger",
  "UpdateLedger",
  "DescribeJournalS3Export",
  "ExportJournalToS3",
  "ListJournalS3ExportsForLedger",
  "GetBlock",
  "GetDigest",
  "GetRevision",
  "ListJournalKinesisStreamsForLedger",
  "StreamJournalToKinesis",
  "ListJournalS3Exports",
  "ListTagsForResource",
  "TagResource",
  "UntagResource",
  "UpdateLedgerPermissionsMode",
] as const;

/** An operation id supported by this SDK. */
export type QldbOperation = (typeof OPERATION_IDS)[number];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: ReadonlyArray<EndpointSpec> = [
  {
    method: "DELETE",
    path: "/ledgers/{name}/journal-kinesis-streams/{streamId}",
    operationId: "CancelJournalKinesisStream",
  },
  {
    method: "GET",
    path: "/ledgers/{name}/journal-kinesis-streams/{streamId}",
    operationId: "DescribeJournalKinesisStream",
  },
  { method: "POST", path: "/ledgers", operationId: "CreateLedger" },
  { method: "GET", path: "/ledgers", operationId: "ListLedgers" },
  { method: "DELETE", path: "/ledgers/{name}", operationId: "DeleteLedger" },
  { method: "GET", path: "/ledgers/{name}", operationId: "DescribeLedger" },
  { method: "PATCH", path: "/ledgers/{name}", operationId: "UpdateLedger" },
  {
    method: "GET",
    path: "/ledgers/{name}/journal-s3-exports/{exportId}",
    operationId: "DescribeJournalS3Export",
  },
  {
    method: "POST",
    path: "/ledgers/{name}/journal-s3-exports",
    operationId: "ExportJournalToS3",
  },
  {
    method: "GET",
    path: "/ledgers/{name}/journal-s3-exports",
    operationId: "ListJournalS3ExportsForLedger",
  },
  { method: "POST", path: "/ledgers/{name}/block", operationId: "GetBlock" },
  { method: "POST", path: "/ledgers/{name}/digest", operationId: "GetDigest" },
  { method: "POST", path: "/ledgers/{name}/revision", operationId: "GetRevision" },
  {
    method: "GET",
    path: "/ledgers/{name}/journal-kinesis-streams",
    operationId: "ListJournalKinesisStreamsForLedger",
  },
  {
    method: "POST",
    path: "/ledgers/{name}/journal-kinesis-streams",
    operationId: "StreamJournalToKinesis",
  },
  { method: "GET", path: "/journal-s3-exports", operationId: "ListJournalS3Exports" },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
  {
    method: "PATCH",
    path: "/ledgers/{name}/permissions-mode",
    operationId: "UpdateLedgerPermissionsMode",
  },
];

/** Alias kept for symmetry with other Orchid SDKs. */
export type SdkEndpoint = EndpointSpec;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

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

function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return 50 * (attempt + 1);
}

interface CallSpec {
  readonly method: string;
  readonly template: string;
  readonly pathParams?: Record<string, string | number>;
  readonly query?: QueryParams;
  readonly body?: JsonObject;
  readonly options?: RequestOptions;
}

/**
 * Client for the Amazon QLDB API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class QldbClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: QldbClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? regionEndpoint(config.region ?? DEFAULT_REGION)).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Builds the path of an operation from its template, path params and query. */
  static buildPath(
    template: string,
    pathParams?: Record<string, string | number>,
    query?: QueryParams
  ): string {
    const expanded = pathParams === undefined ? template : expandPath(template, pathParams);
    return query === undefined ? expanded : appendQuery(expanded, query);
  }

  private async call<T>(spec: CallSpec): Promise<T> {
    const path = QldbClient.buildPath(spec.template, spec.pathParams, spec.query);
    const url = this.buildUrl(path);
    const payload = spec.body === undefined ? undefined : JSON.stringify(spec.body);
    const external = spec.options?.signal ?? this.signal;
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
        for (const [key, value] of Object.entries(spec.options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: spec.method,
          headers,
          ...(payload === undefined ? {} : { body: payload }),
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new QldbApiError(
          `HTTP ${response.status} for ${spec.method} ${path}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof QldbApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, null));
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

  /** Ends a journal stream of the ledger. */
  cancelJournalKinesisStream(
    name: string,
    streamId: string,
    options?: RequestOptions
  ): Promise<{ StreamId?: string }> {
    return this.call({
      method: "DELETE",
      template: "/ledgers/{name}/journal-kinesis-streams/{streamId}",
      pathParams: { name, streamId },
      options,
    });
  }

  /** Returns detailed information about a journal stream. */
  describeJournalKinesisStream(
    name: string,
    streamId: string,
    options?: RequestOptions
  ): Promise<{ Stream?: JournalKinesisStreamDescription }> {
    return this.call({
      method: "GET",
      template: "/ledgers/{name}/journal-kinesis-streams/{streamId}",
      pathParams: { name, streamId },
      options,
    });
  }

  /** Creates a new ledger. */
  createLedger(input: CreateLedgerInput, options?: RequestOptions): Promise<CreateLedgerResponse> {
    return this.call({ method: "POST", template: "/ledgers", body: input, options });
  }

  /** Returns all ledgers of the account and Region. */
  listLedgers(input: PaginationInput = {}, options?: RequestOptions): Promise<ListLedgersResponse> {
    return this.call({ method: "GET", template: "/ledgers", query: input, options });
  }

  /** Deletes a ledger and all of its contents. */
  deleteLedger(name: string, options?: RequestOptions): Promise<void> {
    return this.call({
      method: "DELETE",
      template: "/ledgers/{name}",
      pathParams: { name },
      options,
    });
  }

  /** Returns information about a ledger. */
  describeLedger(name: string, options?: RequestOptions): Promise<DescribeLedgerResponse> {
    return this.call({
      method: "GET",
      template: "/ledgers/{name}",
      pathParams: { name },
      options,
    });
  }

  /** Updates properties on a ledger. */
  updateLedger(
    name: string,
    input: UpdateLedgerInput = {},
    options?: RequestOptions
  ): Promise<UpdateLedgerResponse> {
    return this.call({
      method: "PATCH",
      template: "/ledgers/{name}",
      pathParams: { name },
      body: input,
      options,
    });
  }

  /** Returns information about a journal export job. */
  describeJournalS3Export(
    name: string,
    exportId: string,
    options?: RequestOptions
  ): Promise<{ ExportDescription?: JournalS3ExportDescription }> {
    return this.call({
      method: "GET",
      template: "/ledgers/{name}/journal-s3-exports/{exportId}",
      pathParams: { name, exportId },
      options,
    });
  }

  /** Exports journal contents into an S3 bucket. */
  exportJournalToS3(
    name: string,
    input: ExportJournalToS3Input,
    options?: RequestOptions
  ): Promise<{ ExportId?: string }> {
    return this.call({
      method: "POST",
      template: "/ledgers/{name}/journal-s3-exports",
      pathParams: { name },
      body: input,
      options,
    });
  }

  /** Returns all journal export jobs for a ledger. */
  listJournalS3ExportsForLedger(
    name: string,
    input: PaginationInput = {},
    options?: RequestOptions
  ): Promise<{ JournalS3Exports?: JournalS3ExportDescription[]; NextToken?: string }> {
    return this.call({
      method: "GET",
      template: "/ledgers/{name}/journal-s3-exports",
      pathParams: { name },
      query: input,
      options,
    });
  }

  /** Returns a block at a specified address in the journal. */
  getBlock(name: string, input: GetBlockInput, options?: RequestOptions): Promise<GetBlockResponse> {
    return this.call({
      method: "POST",
      template: "/ledgers/{name}/block",
      pathParams: { name },
      body: input,
      options,
    });
  }

  /** Returns the digest of a ledger at the latest committed block. */
  getDigest(name: string, options?: RequestOptions): Promise<GetDigestResponse> {
    return this.call({
      method: "POST",
      template: "/ledgers/{name}/digest",
      pathParams: { name },
      options,
    });
  }

  /** Returns a revision of a document. */
  getRevision(
    name: string,
    input: GetRevisionInput,
    options?: RequestOptions
  ): Promise<GetRevisionResponse> {
    return this.call({
      method: "POST",
      template: "/ledgers/{name}/revision",
      pathParams: { name },
      body: input,
      options,
    });
  }

  /** Returns all journal streams for a ledger. */
  listJournalKinesisStreamsForLedger(
    name: string,
    input: PaginationInput = {},
    options?: RequestOptions
  ): Promise<{ Streams?: JournalKinesisStreamDescription[]; NextToken?: string }> {
    return this.call({
      method: "GET",
      template: "/ledgers/{name}/journal-kinesis-streams",
      pathParams: { name },
      query: input,
      options,
    });
  }

  /** Creates a journal stream for a ledger. */
  streamJournalToKinesis(
    name: string,
    input: StreamJournalToKinesisInput,
    options?: RequestOptions
  ): Promise<{ StreamId?: string }> {
    return this.call({
      method: "POST",
      template: "/ledgers/{name}/journal-kinesis-streams",
      pathParams: { name },
      body: input,
      options,
    });
  }

  /** Returns all journal export jobs of the account and Region. */
  listJournalS3Exports(
    input: PaginationInput = {},
    options?: RequestOptions
  ): Promise<{ JournalS3Exports?: JournalS3ExportDescription[]; NextToken?: string }> {
    return this.call({ method: "GET", template: "/journal-s3-exports", query: input, options });
  }

  /** Returns all tags of a QLDB resource. */
  listTagsForResource(
    resourceArn: string,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.call({
      method: "GET",
      template: "/tags/{resourceArn}",
      pathParams: { resourceArn },
      options,
    });
  }

  /** Adds one or more tags to a QLDB resource. */
  tagResource(
    resourceArn: string,
    input: TagResourceInput,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call({
      method: "POST",
      template: "/tags/{resourceArn}",
      pathParams: { resourceArn },
      body: input,
      options,
    });
  }

  /** Removes one or more tags from a QLDB resource. */
  untagResource(
    resourceArn: string,
    tagKeys: ReadonlyArray<string>,
    options?: RequestOptions
  ): Promise<JsonObject> {
    const query: QueryParams = { tagKeys };
    return this.call({
      method: "DELETE",
      template: "/tags/{resourceArn}#tagKeys",
      pathParams: { resourceArn },
      query,
      options,
    });
  }

  /** Updates the permissions mode of a ledger. */
  updateLedgerPermissionsMode(
    name: string,
    input: UpdateLedgerPermissionsModeInput,
    options?: RequestOptions
  ): Promise<{ Name?: string; Arn?: string; PermissionsMode?: PermissionsMode }> {
    return this.call({
      method: "PATCH",
      template: "/ledgers/{name}/permissions-mode",
      pathParams: { name },
      body: input,
      options,
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: QldbClientConfig = {}): QldbClient {
  return new QldbClient(config);
}
