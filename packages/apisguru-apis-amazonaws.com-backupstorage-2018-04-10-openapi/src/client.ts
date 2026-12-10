/**
 * Zero-dependency TypeScript SDK for the AWS Backup Storage API (2018-04-10).
 *
 * Built exclusively on Web Standards: fetch, URL, Headers and AbortController.
 * Requests are REST style against `backupstorage.{region}.amazonaws.com`, with
 * pagination and selector parameters carried in the query string.
 */
import { appendQuery } from "./query";
import { resolveSameOrigin } from "./url";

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

/** Configuration for {@link BackupStorageClient}. */
export interface BackupStorageClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class BackupStorageApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "BackupStorageApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://backupstorage.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Identifier of an in-progress backup job. */
export type JobId = string;
/** Name of an object inside a backup. */
export type ObjectName = string;
/** Opaque token identifying an object. */
export type ObjectToken = string;
/** Opaque token identifying a chunk. */
export type ChunkToken = string;
/** Identifier for a multipart upload. */
export type UploadId = string;
/** Zero-based index of a chunk within an upload. */
export type ChunkIndex = number;
/** Base64 encoded blob payload. */
export type PayloadBlob = string;
/** Opaque pagination token. */
export type NextToken = string;
/** Checksum algorithm used for summary checksums. */
export type SummaryChecksumAlgorithm = "SUMMARY";
/** Checksum algorithm used for data chunks. */
export type DataChecksumAlgorithm = "SHA256";

/** Metadata describing one uploaded chunk. */
export interface Chunk {
  Index: number;
  Length: number;
  Checksum: string;
  ChecksumAlgorithm: DataChecksumAlgorithm;
  ChunkToken: ChunkToken;
}

/** A list of chunks. */
export type ChunkList = Chunk[];

/** Metadata describing one object stored in a backup. */
export interface BackupObject {
  Name: string;
  ChunksCount?: number;
  MetadataString?: string;
  ObjectChecksum: string;
  ObjectChecksumAlgorithm: SummaryChecksumAlgorithm;
  ObjectToken: ObjectToken;
}

/** A list of backup objects. */
export type ObjectList = BackupObject[];

export interface DeleteObjectInput extends JsonObject {
  jobId: JobId;
  objectName: ObjectName;
}

export interface StartObjectInput extends JsonObject {
  jobId: JobId;
  objectName: ObjectName;
  ThrowOnDuplicate?: boolean;
}

export interface StartObjectOutput extends JsonObject {
  UploadId: UploadId;
}

export interface GetChunkInput extends JsonObject {
  jobId: JobId;
  chunkToken: ChunkToken;
}

export interface GetChunkOutput extends JsonObject {
  Data: PayloadBlob;
}

export interface GetObjectMetadataInput extends JsonObject {
  jobId: JobId;
  objectToken: ObjectToken;
}

export interface GetObjectMetadataOutput extends JsonObject {
  MetadataBlob?: PayloadBlob;
}

export interface ListChunksInput extends JsonObject {
  jobId: JobId;
  objectToken: ObjectToken;
  maxResults?: number;
  nextToken?: NextToken;
  MaxResults?: string;
  NextToken?: NextToken;
}

export interface ListChunksOutput extends JsonObject {
  ChunkList: ChunkList;
  NextToken?: NextToken;
}

export interface ListObjectsInput extends JsonObject {
  jobId: JobId;
  startingObjectName?: ObjectName;
  startingObjectPrefix?: string;
  maxResults?: number;
  nextToken?: NextToken;
  createdBefore?: string;
  createdAfter?: string;
  MaxResults?: string;
  NextToken?: NextToken;
}

export interface ListObjectsOutput extends JsonObject {
  ObjectList: ObjectList;
  NextToken?: NextToken;
}

export interface NotifyObjectCompleteInput extends JsonObject {
  jobId: JobId;
  uploadId: UploadId;
  checksum: string;
  checksumAlgorithm: "SUMMARY";
  metadataString?: string;
  metadataBlobLength?: number;
  metadataChecksum?: string;
  metadataChecksumAlgorithm?: "SHA256";
  MetadataBlob?: PayloadBlob;
}

export interface NotifyObjectCompleteOutput extends JsonObject {
  ObjectChecksum: string;
  ObjectChecksumAlgorithm: SummaryChecksumAlgorithm;
}

export interface PutChunkInput extends JsonObject {
  jobId: JobId;
  uploadId: UploadId;
  chunkIndex: ChunkIndex;
  length: number;
  checksum: string;
  checksumAlgorithm: DataChecksumAlgorithm;
  Data: PayloadBlob;
}

export interface PutChunkOutput extends JsonObject {
  ChunkChecksum: string;
  ChunkChecksumAlgorithm: DataChecksumAlgorithm;
}

export interface PutObjectInput extends JsonObject {
  jobId: JobId;
  objectName: ObjectName;
  metadataString?: string;
  length?: number;
  checksum?: string;
  checksumAlgorithm?: string;
  objectChecksum?: string;
  objectChecksumAlgorithm?: "SUMMARY";
  throwOnDuplicate?: boolean;
  InlineChunk?: PayloadBlob;
}

export interface PutObjectOutput extends JsonObject {
  InlineChunkChecksum: string;
  InlineChunkChecksumAlgorithm: DataChecksumAlgorithm;
  ObjectChecksum: string;
  ObjectChecksumAlgorithm: SummaryChecksumAlgorithm;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  {
    method: "DELETE",
    path: "/backup-jobs/{jobId}/object/{objectName}",
    operationId: "DeleteObject",
  },
  {
    method: "PUT",
    path: "/backup-jobs/{jobId}/object/{objectName}",
    operationId: "StartObject",
  },
  {
    method: "GET",
    path: "/restore-jobs/{jobId}/chunk/{chunkToken}",
    operationId: "GetChunk",
  },
  {
    method: "GET",
    path: "/restore-jobs/{jobId}/object/{objectToken}/metadata",
    operationId: "GetObjectMetadata",
  },
  {
    method: "GET",
    path: "/restore-jobs/{jobId}/chunks/{objectToken}/list",
    operationId: "ListChunks",
  },
  {
    method: "GET",
    path: "/restore-jobs/{jobId}/objects/list",
    operationId: "ListObjects",
  },
  {
    method: "PUT",
    path: "/backup-jobs/{jobId}/object/{uploadId}/complete#checksum&checksum-algorithm",
    operationId: "NotifyObjectComplete",
  },
  {
    method: "PUT",
    path: "/backup-jobs/{jobId}/chunk/{uploadId}/{chunkIndex}#length&checksum&checksum-algorithm",
    operationId: "PutChunk",
  },
  {
    method: "PUT",
    path: "/backup-jobs/{jobId}/object/{objectName}/put-object",
    operationId: "PutObject",
  },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/** Fills `{param}` placeholders in `template`, percent-encoding each value. */
export function fillPath(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    const raw = String(value);
    if (raw.length === 0) {
      throw new Error(`Empty path parameter: ${key}`);
    }
    return encodeURIComponent(raw);
  });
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

/**
 * Client for the AWS Backup Storage API.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in one place so each endpoint method stays a thin typed
 * wrapper.
 */
export class BackupStorageClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: BackupStorageClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://backupstorage.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
    this.defaultHeaders = {
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async request<T>(
    operationId: string,
    method: string,
    path: string,
    body?: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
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
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new BackupStorageApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof BackupStorageApiError) {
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

  /** Delete Object from the incremental base Backup. */
  deleteObject(input: DeleteObjectInput, options?: RequestOptions): Promise<void> {
    const path = fillPath("/backup-jobs/{jobId}/object/{objectName}", {
      jobId: input.jobId,
      objectName: input.objectName,
    });
    return this.request<void>("DeleteObject", "DELETE", path, undefined, options);
  }

  /** Start upload containing one or many chunks. */
  startObject(
    input: StartObjectInput,
    options?: RequestOptions
  ): Promise<StartObjectOutput> {
    const path = fillPath("/backup-jobs/{jobId}/object/{objectName}", {
      jobId: input.jobId,
      objectName: input.objectName,
    });
    const body: JsonObject = {};
    if (input.ThrowOnDuplicate !== undefined) {
      body.ThrowOnDuplicate = input.ThrowOnDuplicate;
    }
    return this.request<StartObjectOutput>("StartObject", "PUT", path, body, options);
  }

  /** Gets the specified object's chunk. */
  getChunk(input: GetChunkInput, options?: RequestOptions): Promise<GetChunkOutput> {
    const path = fillPath("/restore-jobs/{jobId}/chunk/{chunkToken}", {
      jobId: input.jobId,
      chunkToken: input.chunkToken,
    });
    return this.request<GetChunkOutput>("GetChunk", "GET", path, undefined, options);
  }

  /** Get metadata associated with an Object. */
  getObjectMetadata(
    input: GetObjectMetadataInput,
    options?: RequestOptions
  ): Promise<GetObjectMetadataOutput> {
    const path = fillPath("/restore-jobs/{jobId}/object/{objectToken}/metadata", {
      jobId: input.jobId,
      objectToken: input.objectToken,
    });
    return this.request<GetObjectMetadataOutput>(
      "GetObjectMetadata",
      "GET",
      path,
      undefined,
      options
    );
  }

  /** List chunks in a given Object. */
  listChunks(input: ListChunksInput, options?: RequestOptions): Promise<ListChunksOutput> {
    const base = fillPath("/restore-jobs/{jobId}/chunks/{objectToken}/list", {
      jobId: input.jobId,
      objectToken: input.objectToken,
    });
    const path = appendQuery(base, {
      "max-results": input.maxResults,
      "next-token": input.nextToken,
      MaxResults: input.MaxResults,
      NextToken: input.NextToken,
    });
    return this.request<ListChunksOutput>("ListChunks", "GET", path, undefined, options);
  }

  /** List all Objects in a given Backup. */
  listObjects(input: ListObjectsInput, options?: RequestOptions): Promise<ListObjectsOutput> {
    const base = fillPath("/restore-jobs/{jobId}/objects/list", { jobId: input.jobId });
    const path = appendQuery(base, {
      "starting-object-name": input.startingObjectName,
      "starting-object-prefix": input.startingObjectPrefix,
      "max-results": input.maxResults,
      "next-token": input.nextToken,
      "created-before": input.createdBefore,
      "created-after": input.createdAfter,
      MaxResults: input.MaxResults,
      NextToken: input.NextToken,
    });
    return this.request<ListObjectsOutput>("ListObjects", "GET", path, undefined, options);
  }

  /** Complete upload. */
  notifyObjectComplete(
    input: NotifyObjectCompleteInput,
    options?: RequestOptions
  ): Promise<NotifyObjectCompleteOutput> {
    const base = fillPath(
      "/backup-jobs/{jobId}/object/{uploadId}/complete#checksum&checksum-algorithm",
      { jobId: input.jobId, uploadId: input.uploadId }
    );
    const path = appendQuery(base, {
      checksum: input.checksum,
      "checksum-algorithm": input.checksumAlgorithm,
      "metadata-string": input.metadataString,
      "metadata-blob-length": input.metadataBlobLength,
      "metadata-checksum": input.metadataChecksum,
      "metadata-checksum-algorithm": input.metadataChecksumAlgorithm,
    });
    const body: JsonObject = {};
    if (input.MetadataBlob !== undefined) {
      body.MetadataBlob = input.MetadataBlob;
    }
    return this.request<NotifyObjectCompleteOutput>(
      "NotifyObjectComplete",
      "PUT",
      path,
      body,
      options
    );
  }

  /** Upload chunk. */
  putChunk(input: PutChunkInput, options?: RequestOptions): Promise<PutChunkOutput> {
    const base = fillPath(
      "/backup-jobs/{jobId}/chunk/{uploadId}/{chunkIndex}#length&checksum&checksum-algorithm",
      { jobId: input.jobId, uploadId: input.uploadId, chunkIndex: input.chunkIndex }
    );
    const path = appendQuery(base, {
      length: input.length,
      checksum: input.checksum,
      "checksum-algorithm": input.checksumAlgorithm,
    });
    return this.request<PutChunkOutput>("PutChunk", "PUT", path, { Data: input.Data }, options);
  }

  /** Upload object that can store object metadata String and data blob in single API call. */
  putObject(input: PutObjectInput, options?: RequestOptions): Promise<PutObjectOutput> {
    const base = fillPath("/backup-jobs/{jobId}/object/{objectName}/put-object", {
      jobId: input.jobId,
      objectName: input.objectName,
    });
    const path = appendQuery(base, {
      "metadata-string": input.metadataString,
      length: input.length,
      checksum: input.checksum,
      "checksum-algorithm": input.checksumAlgorithm,
      "object-checksum": input.objectChecksum,
      "object-checksum-algorithm": input.objectChecksumAlgorithm,
      throwOnDuplicate: input.throwOnDuplicate,
    });
    const body: JsonObject = {};
    if (input.InlineChunk !== undefined) {
      body.InlineChunk = input.InlineChunk;
    }
    return this.request<PutObjectOutput>("PutObject", "PUT", path, body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: BackupStorageClientConfig = {}
): BackupStorageClient {
  return new BackupStorageClient(config);
}
