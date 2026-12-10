/**
 * Zero-dependency TypeScript SDK for the Amazon Elastic Block Store (EBS)
 * direct APIs, version 2019-11-02.
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a thin typed wrapper over one shared
 * transport that resolves the OpenAPI path template, header parameters,
 * query parameters and optional JSON body described by
 * `specs/valid/apisguru-apis-amazonaws.com-ebs-2019-11-02-openapi.json`.
 */
import { appendQuery, fillPath, resolveSameOrigin, splitTemplate, type QueryParams } from "./url";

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

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link EbsClient}. */
export interface EbsClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class EbsApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "EbsApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://ebs.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const CHECKSUM_ALGORITHM = "SHA256";

/** Identifier of a snapshot, matching `^snap-[0-9a-f]+$`. */
export type SnapshotId = string;
/** Logical index of a 512 KiB block inside a snapshot. */
export type BlockIndex = number;
/** Opaque token identifying one block, returned by the list operations. */
export type BlockToken = string;
/** Opaque pagination token. */
export type PageToken = string;
/** Base64 encoded SHA256 checksum. */
export type Checksum = string;
/** Aggregation method used to combine per-block checksums. */
export type ChecksumAggregationMethod = "LINEAR";
/** Checksum algorithm; only SHA256 is supported. */
export type ChecksumAlgorithm = "SHA256";
/** Lifecycle status of a snapshot. */
export type Status = "completed" | "pending" | "error";
/** Encryption type reported for a snapshot. */
export type SseType = "sse-ebs" | "sse-kms" | "none";
/** ISO-8601 timestamp. */
export type TimeStamp = string;
/** Size of a volume in GiB. */
export type VolumeSize = number;
/** Size of a block in bytes. */
export type BlockSize = number;
/** Amazon Web Services account ID of a resource owner. */
export type OwnerId = string;

/** Describes a tag applied to a snapshot. */
export interface Tag {
  Key?: string;
  Value?: string;
}

/** A block of data in a snapshot. */
export interface Block {
  BlockIndex?: BlockIndex;
  BlockToken?: BlockToken;
}

/** A block that differs between two snapshots of the same lineage. */
export interface ChangedBlock {
  BlockIndex?: BlockIndex;
  FirstBlockToken?: BlockToken;
  SecondBlockToken?: BlockToken;
}

/** Response of the CompleteSnapshot operation. */
export interface CompleteSnapshotResponse {
  Status?: Status;
}

/** Response of the GetSnapshotBlock operation. */
export interface GetSnapshotBlockResponse {
  BlockData?: string;
}

/** Response of the ListChangedBlocks operation. */
export interface ListChangedBlocksResponse {
  ChangedBlocks?: ChangedBlock[];
  ExpiryTime?: TimeStamp;
  VolumeSize?: VolumeSize;
  BlockSize?: BlockSize;
  NextToken?: PageToken;
}

/** Response of the ListSnapshotBlocks operation. */
export interface ListSnapshotBlocksResponse {
  Blocks?: Block[];
  ExpiryTime?: TimeStamp;
  VolumeSize?: VolumeSize;
  BlockSize?: BlockSize;
  NextToken?: PageToken;
}

/** Response of the PutSnapshotBlock operation. */
export interface PutSnapshotBlockResponse {
  [key: string]: unknown;
}

/** Response of the StartSnapshot operation. */
export interface StartSnapshotResponse {
  Description?: string;
  SnapshotId?: SnapshotId;
  OwnerId?: OwnerId;
  Status?: Status;
  StartTime?: TimeStamp;
  VolumeSize?: VolumeSize;
  BlockSize?: BlockSize;
  Tags?: Tag[];
  ParentSnapshotId?: SnapshotId;
  KmsKeyArn?: string;
  SseType?: SseType;
}

/** Input for the StartSnapshot operation. */
export interface StartSnapshotRequest {
  VolumeSize: VolumeSize;
  ParentSnapshotId?: SnapshotId;
  Tags?: Tag[];
  Description?: string;
  ClientToken?: string;
  Encrypted?: boolean;
  KmsKeyArn?: string;
  Timeout?: number;
}

interface CallOptions {
  pathParams?: Record<string, string | number | boolean | undefined>;
  query?: QueryParams;
  body?: JsonObject;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "POST",
    path: "/snapshots/completion/{snapshotId}#x-amz-ChangedBlocksCount",
    operationId: "CompleteSnapshot",
  },
  {
    method: "GET",
    path: "/snapshots/{snapshotId}/blocks/{blockIndex}#blockToken",
    operationId: "GetSnapshotBlock",
  },
  { method: "GET", path: "/snapshots/{secondSnapshotId}/changedblocks", operationId: "ListChangedBlocks" },
  { method: "GET", path: "/snapshots/{snapshotId}/blocks", operationId: "ListSnapshotBlocks" },
  {
    method: "PUT",
    path: "/snapshots/{snapshotId}/blocks/{blockIndex}#x-amz-Data-Length&x-amz-Checksum&x-amz-Checksum-Algorithm",
    operationId: "PutSnapshotBlock",
  },
  { method: "POST", path: "/snapshots", operationId: "StartSnapshot" },
];

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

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
 * Client for the Amazon EBS direct APIs.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in one place so each endpoint method stays a thin, typed
 * wrapper.
 */
export class EbsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: EbsClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://ebs.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    return resolveSameOrigin(this.baseUrl, appendQuery(path, query ?? {}));
  }

  private async request<T>(
    method: string,
    operationId: string,
    template: string,
    options: CallOptions = {}
  ): Promise<T> {
    const parts = splitTemplate(template);
    const query: QueryParams = { ...options.query };
    for (const key of parts.fragmentKeys) {
      const value = query[key];
      if (value === undefined || value === null) {
        throw new Error(`Missing required query parameter: ${key}`);
      }
    }
    const url = this.buildUrl(fillPath(parts.path, options.pathParams ?? {}), query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const external = options.signal ?? this.signal;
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          if (/[\r\n]/.test(value)) {
            throw new Error(`Invalid CRLF sequence in header ${key}`);
          }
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
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new EbsApiError(`HTTP ${response.status} for ${operationId}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof EbsApiError) {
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

  /**
   * Seals and completes a snapshot after all required blocks have been
   * written to it.
   */
  completeSnapshot(
    input: {
      snapshotId: SnapshotId;
      changedBlocksCount: number;
      checksum?: Checksum;
      checksumAlgorithm?: ChecksumAlgorithm;
      checksumAggregationMethod?: ChecksumAggregationMethod;
    },
    options?: RequestOptions
  ): Promise<CompleteSnapshotResponse> {
    const headers: Record<string, string> = {
      "x-amz-ChangedBlocksCount": String(input.changedBlocksCount),
    };
    if (input.checksum !== undefined) {
      headers["x-amz-Checksum"] = input.checksum;
    }
    if (input.checksumAlgorithm !== undefined) {
      headers["x-amz-Checksum-Algorithm"] = input.checksumAlgorithm;
    }
    if (input.checksumAggregationMethod !== undefined) {
      headers["x-amz-Checksum-Aggregation-Method"] = input.checksumAggregationMethod;
    }
    return this.request<CompleteSnapshotResponse>(
      "POST",
      "CompleteSnapshot",
      "/snapshots/completion/{snapshotId}#x-amz-ChangedBlocksCount",
      {
        pathParams: { snapshotId: input.snapshotId },
        query: { "x-amz-ChangedBlocksCount": input.changedBlocksCount },
        headers,
        signal: options?.signal,
      }
    );
  }

  /** Returns the data stored in one block of a snapshot. */
  getSnapshotBlock(
    input: { snapshotId: SnapshotId; blockIndex: BlockIndex; blockToken: BlockToken },
    options?: RequestOptions
  ): Promise<GetSnapshotBlockResponse> {
    return this.request<GetSnapshotBlockResponse>(
      "GET",
      "GetSnapshotBlock",
      "/snapshots/{snapshotId}/blocks/{blockIndex}#blockToken",
      {
        pathParams: { snapshotId: input.snapshotId, blockIndex: input.blockIndex },
        query: { blockToken: input.blockToken },
        headers: options?.headers,
        signal: options?.signal,
      }
    );
  }

  /** Returns the blocks that differ between two snapshots of the same lineage. */
  listChangedBlocks(
    input: {
      secondSnapshotId: SnapshotId;
      firstSnapshotId?: SnapshotId;
      pageToken?: PageToken;
      maxResults?: number;
      startingBlockIndex?: BlockIndex;
      MaxResults?: string;
      NextToken?: string;
    },
    options?: RequestOptions
  ): Promise<ListChangedBlocksResponse> {
    const { secondSnapshotId, ...query } = input;
    return this.request<ListChangedBlocksResponse>(
      "GET",
      "ListChangedBlocks",
      "/snapshots/{secondSnapshotId}/changedblocks",
      {
        pathParams: { secondSnapshotId },
        query,
        headers: options?.headers,
        signal: options?.signal,
      }
    );
  }

  /** Returns the blocks stored in a snapshot. */
  listSnapshotBlocks(
    input: {
      snapshotId: SnapshotId;
      pageToken?: PageToken;
      maxResults?: number;
      startingBlockIndex?: BlockIndex;
      MaxResults?: string;
      NextToken?: string;
    },
    options?: RequestOptions
  ): Promise<ListSnapshotBlocksResponse> {
    const { snapshotId, ...query } = input;
    return this.request<ListSnapshotBlocksResponse>(
      "GET",
      "ListSnapshotBlocks",
      "/snapshots/{snapshotId}/blocks",
      {
        pathParams: { snapshotId },
        query,
        headers: options?.headers,
        signal: options?.signal,
      }
    );
  }

  /** Writes one block of data to a pending snapshot. */
  putSnapshotBlock(
    input: {
      snapshotId: SnapshotId;
      blockIndex: BlockIndex;
      dataLength: number;
      checksum: Checksum;
      checksumAlgorithm?: ChecksumAlgorithm;
      blockData: string;
      progress?: number;
    },
    options?: RequestOptions
  ): Promise<PutSnapshotBlockResponse> {
    const headers: Record<string, string> = {
      "x-amz-Data-Length": String(input.dataLength),
      "x-amz-Checksum": input.checksum,
      "x-amz-Checksum-Algorithm": input.checksumAlgorithm ?? CHECKSUM_ALGORITHM,
    };
    if (input.progress !== undefined) {
      headers["x-amz-Progress"] = String(input.progress);
    }
    return this.request<PutSnapshotBlockResponse>(
      "PUT",
      "PutSnapshotBlock",
      "/snapshots/{snapshotId}/blocks/{blockIndex}#x-amz-Data-Length&x-amz-Checksum&x-amz-Checksum-Algorithm",
      {
        pathParams: { snapshotId: input.snapshotId, blockIndex: input.blockIndex },
        query: {
          "x-amz-Data-Length": input.dataLength,
          "x-amz-Checksum": input.checksum,
          "x-amz-Checksum-Algorithm": headers["x-amz-Checksum-Algorithm"],
        },
        body: { BlockData: input.blockData },
        headers,
        signal: options?.signal,
      }
    );
  }

  /** Creates a new snapshot in the pending state. */
  startSnapshot(
    input: StartSnapshotRequest,
    options?: RequestOptions
  ): Promise<StartSnapshotResponse> {
    return this.request<StartSnapshotResponse>("POST", "StartSnapshot", "/snapshots", {
      body: { ...input },
      headers: options?.headers,
      signal: options?.signal,
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: EbsClientConfig = {}): EbsClient {
  return new EbsClient(config);
}
