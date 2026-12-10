/**
 * Zero-dependency TypeScript SDK for Amazon Kinesis Data Streams
 * (2013-12-02).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Requests follow the AWS JSON 1.1 protocol: every operation
 * is a POST to the service root with an `X-Amz-Target` header naming the
 * operation and a JSON body.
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

/** Configuration for {@link KinesisClient}. */
export interface KinesisClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class KinesisApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "KinesisApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://kinesis.${DEFAULT_REGION}.amazonaws.com`;
export const SERVICE_TARGET_PREFIX = "Kinesis_20131202";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Name of a data stream. */
export type StreamName = string;
/** Amazon Resource Name of a data stream. */
export type StreamARN = string;
/** Identifier of a shard inside a stream. */
export type ShardId = string;
/** Opaque shard iterator. */
export type ShardIterator = string;
/** Opaque pagination token. */
export type NextToken = string;
/** Monotonically increasing record identifier. */
export type SequenceNumber = string;
/** Base64-encoded record payload. */
export type Data = string;
/** Partition key used to distribute records across shards. */
export type PartitionKey = string;
/** 128-bit hash key expressed as a decimal string. */
export type HashKey = string;
/** ISO-8601 timestamp. */
export type Timestamp = string;
/** Identifier of a registered enhanced fan-out consumer. */
export type ConsumerARN = string;
/** Name of a registered enhanced fan-out consumer. */
export type ConsumerName = string;
/** Identifier of a customer-managed KMS key. */
export type KeyId = string;
/** Key of a stream tag. */
export type TagKey = string;
/** Value of a stream tag. */
export type TagValue = string;

/** Lifecycle status of a stream. */
export type StreamStatus = "CREATING" | "DELETING" | "ACTIVE" | "UPDATING";

/** Capacity mode of a stream. */
export type StreamMode = "PROVISIONED" | "ON_DEMAND";

/** Status of an enhanced fan-out consumer. */
export type ConsumerStatus = "CREATING" | "DELETING" | "ACTIVE";

/** Server-side encryption type. */
export type EncryptionType = "NONE" | "KMS";

/** Position in a shard from which to start reading. */
export type ShardIteratorType =
  | "AT_SEQUENCE_NUMBER"
  | "AFTER_SEQUENCE_NUMBER"
  | "TRIM_HORIZON"
  | "LATEST"
  | "AT_TIMESTAMP";

/** Shard-level CloudWatch metrics that can be enabled. */
export type MetricsName =
  | "IncomingBytes"
  | "IncomingRecords"
  | "OutgoingBytes"
  | "OutgoingRecords"
  | "WriteProvisionedThroughputExceeded"
  | "ReadProvisionedThroughputExceeded"
  | "IteratorAgeMilliseconds"
  | "ALL";

/** Filter type accepted by ListShards. */
export type ShardFilterType =
  | "AFTER_SHARD_ID"
  | "AT_TRIM_HORIZON"
  | "FROM_TRIM_HORIZON"
  | "AT_LATEST"
  | "AT_TIMESTAMP"
  | "FROM_TIMESTAMP";

/** Scaling strategy accepted by UpdateShardCount. */
export type ScalingType = "UNIFORM_SCALING";

/** A key-value pair assigned to a stream. */
export interface Tag {
  Key: TagKey;
  Value?: TagValue;
}

/** Map of tag keys to tag values. */
export type TagMap = Record<string, TagValue>;

/** Range of hash key values covered by a shard. */
export interface HashKeyRange {
  StartingHashKey: HashKey;
  EndingHashKey: HashKey;
}

/** Range of sequence numbers covered by a shard. */
export interface SequenceNumberRange {
  StartingSequenceNumber: SequenceNumber;
  EndingSequenceNumber?: SequenceNumber;
}

/** A uniquely identified group of data records in a stream. */
export interface Shard {
  ShardId: ShardId;
  ParentShardId?: ShardId;
  AdjacentParentShardId?: ShardId;
  HashKeyRange: HashKeyRange;
  SequenceNumberRange: SequenceNumberRange;
}

/** Child shard returned by GetRecords when a shard closes. */
export interface ChildShard {
  ShardId: ShardId;
  ParentShards: ShardId[];
  HashKeyRange: HashKeyRange;
}

/** Enhanced monitoring settings of one metrics group. */
export interface EnhancedMetrics {
  ShardLevelMetrics?: MetricsName[];
}

/** Capacity mode configuration of a stream. */
export interface StreamModeDetails {
  StreamMode: StreamMode;
}

/** Filter applied to the ListShards response. */
export interface ShardFilter {
  Type: ShardFilterType;
  ShardId?: ShardId;
  Timestamp?: Timestamp;
}

/** An enhanced fan-out consumer. */
export interface Consumer {
  ConsumerName: ConsumerName;
  ConsumerARN: ConsumerARN;
  ConsumerStatus: ConsumerStatus;
  ConsumerCreationTimestamp: Timestamp;
}

/** A registered consumer with its stream ARN. */
export interface ConsumerDescription extends Consumer {
  StreamARN: StreamARN;
}

/** One data record as returned by GetRecords. */
export interface KinesisRecord {
  SequenceNumber: SequenceNumber;
  ApproximateArrivalTimestamp?: Timestamp;
  Data: Data;
  PartitionKey: PartitionKey;
  EncryptionType?: EncryptionType;
}

/** One entry of a PutRecords request. */
export interface PutRecordsRequestEntry {
  Data: Data;
  ExplicitHashKey?: HashKey;
  PartitionKey: PartitionKey;
}

/** One entry of a PutRecords response. */
export interface PutRecordsResultEntry {
  SequenceNumber?: SequenceNumber;
  ShardId?: ShardId;
  ErrorCode?: string;
  ErrorMessage?: string;
}

/** Summary of a stream returned by ListStreams. */
export interface StreamSummary {
  StreamName: StreamName;
  StreamARN: StreamARN;
  StreamStatus: StreamStatus;
  StreamModeDetails?: StreamModeDetails;
  StreamCreationTimestamp?: Timestamp;
}

/** Detailed description of a stream including its shards. */
export interface StreamDescription {
  StreamName: StreamName;
  StreamARN: StreamARN;
  StreamStatus: StreamStatus;
  StreamModeDetails?: StreamModeDetails;
  Shards: Shard[];
  HasMoreShards: boolean;
  RetentionPeriodHours: number;
  StreamCreationTimestamp: Timestamp;
  EnhancedMonitoring: EnhancedMetrics[];
  EncryptionType?: EncryptionType;
  KeyId?: KeyId;
}

/** Summary description of a stream without its shard list. */
export interface StreamDescriptionSummary {
  StreamName: StreamName;
  StreamARN: StreamARN;
  StreamStatus: StreamStatus;
  StreamModeDetails?: StreamModeDetails;
  RetentionPeriodHours: number;
  StreamCreationTimestamp: Timestamp;
  EnhancedMonitoring: EnhancedMetrics[];
  EncryptionType?: EncryptionType;
  KeyId?: KeyId;
  OpenShardCount: number;
  ConsumerCount?: number;
}

export interface AddTagsToStreamInput extends JsonObject {
  Tags: TagMap;
  StreamName?: StreamName;
  StreamARN?: StreamARN;
}

export interface CreateStreamInput extends JsonObject {
  StreamName: StreamName;
  ShardCount?: number;
  StreamModeDetails?: StreamModeDetails;
}

export interface DecreaseStreamRetentionPeriodInput extends JsonObject {
  RetentionPeriodHours: number;
  StreamName?: StreamName;
  StreamARN?: StreamARN;
}

export interface DeleteStreamInput extends JsonObject {
  StreamName?: StreamName;
  EnforceConsumerDeletion?: boolean;
  StreamARN?: StreamARN;
}

export interface DeregisterStreamConsumerInput extends JsonObject {
  StreamARN?: StreamARN;
  ConsumerName?: ConsumerName;
  ConsumerARN?: ConsumerARN;
}

export interface DescribeLimitsInput extends JsonObject {
  readonly marker?: never;
}

export interface DescribeLimitsOutput extends JsonObject {
  ShardLimit?: number;
  OpenShardCount?: number;
  OnDemandStreamCount?: number;
  OnDemandStreamCountLimit?: number;
}

export interface DescribeStreamInput extends JsonObject {
  StreamName?: StreamName;
  Limit?: number;
  ExclusiveStartShardId?: ShardId;
  StreamARN?: StreamARN;
}

export interface DescribeStreamOutput extends JsonObject {
  StreamDescription?: StreamDescription;
}

export interface DescribeStreamConsumerInput extends JsonObject {
  StreamARN?: StreamARN;
  ConsumerName?: ConsumerName;
  ConsumerARN?: ConsumerARN;
}

export interface DescribeStreamConsumerOutput extends JsonObject {
  ConsumerDescription?: ConsumerDescription;
}

export interface DescribeStreamSummaryInput extends JsonObject {
  StreamName?: StreamName;
  StreamARN?: StreamARN;
}

export interface DescribeStreamSummaryOutput extends JsonObject {
  StreamDescriptionSummary?: StreamDescriptionSummary;
}

export interface EnhancedMonitoringInput extends JsonObject {
  StreamName?: StreamName;
  ShardLevelMetrics: MetricsName[];
  StreamARN?: StreamARN;
}

export interface EnhancedMonitoringOutput extends JsonObject {
  StreamName?: StreamName;
  CurrentShardLevelMetrics?: MetricsName[];
  DesiredShardLevelMetrics?: MetricsName[];
  StreamARN?: StreamARN;
}

export interface GetRecordsInput extends JsonObject {
  ShardIterator: ShardIterator;
  Limit?: number;
  StreamARN?: StreamARN;
}

export interface GetRecordsOutput extends JsonObject {
  Records?: KinesisRecord[];
  NextShardIterator?: ShardIterator;
  MillisBehindLatest?: number;
  ChildShards?: ChildShard[];
}

export interface GetShardIteratorInput extends JsonObject {
  StreamName?: StreamName;
  ShardId: ShardId;
  ShardIteratorType: ShardIteratorType;
  StartingSequenceNumber?: SequenceNumber;
  Timestamp?: Timestamp;
  StreamARN?: StreamARN;
}

export interface GetShardIteratorOutput extends JsonObject {
  ShardIterator?: ShardIterator;
}

export interface IncreaseStreamRetentionPeriodInput extends JsonObject {
  RetentionPeriodHours: number;
  StreamName?: StreamName;
  StreamARN?: StreamARN;
}

export interface ListShardsInput extends JsonObject {
  StreamName?: StreamName;
  NextToken?: NextToken;
  ExclusiveStartShardId?: ShardId;
  MaxResults?: number;
  StreamCreationTimestamp?: Timestamp;
  ShardFilter?: ShardFilter;
  StreamARN?: StreamARN;
}

export interface ListShardsOutput extends JsonObject {
  Shards?: Shard[];
  NextToken?: NextToken;
}

export interface ListStreamConsumersInput extends JsonObject {
  StreamARN: StreamARN;
  NextToken?: NextToken;
  MaxResults?: number;
  StreamCreationTimestamp?: Timestamp;
}

export interface ListStreamConsumersOutput extends JsonObject {
  Consumers?: Consumer[];
  NextToken?: NextToken;
}

export interface ListStreamsInput extends JsonObject {
  Limit?: number;
  ExclusiveStartStreamName?: StreamName;
  NextToken?: NextToken;
}

export interface ListStreamsOutput extends JsonObject {
  StreamNames?: StreamName[];
  HasMoreStreams?: boolean;
  NextToken?: NextToken;
  StreamSummaries?: StreamSummary[];
}

export interface ListTagsForStreamInput extends JsonObject {
  StreamName?: StreamName;
  ExclusiveStartTagKey?: TagKey;
  Limit?: number;
  StreamARN?: StreamARN;
}

export interface ListTagsForStreamOutput extends JsonObject {
  Tags?: Tag[];
  HasMoreTags?: boolean;
}

export interface MergeShardsInput extends JsonObject {
  StreamName?: StreamName;
  ShardToMerge: ShardId;
  AdjacentShardToMerge: ShardId;
  StreamARN?: StreamARN;
}

export interface PutRecordInput extends JsonObject {
  StreamName?: StreamName;
  Data: Data;
  PartitionKey: PartitionKey;
  ExplicitHashKey?: HashKey;
  SequenceNumberForOrdering?: SequenceNumber;
  StreamARN?: StreamARN;
}

export interface PutRecordOutput extends JsonObject {
  ShardId?: ShardId;
  SequenceNumber?: SequenceNumber;
  EncryptionType?: EncryptionType;
}

export interface PutRecordsInput extends JsonObject {
  Records: PutRecordsRequestEntry[];
  StreamName?: StreamName;
  StreamARN?: StreamARN;
}

export interface PutRecordsOutput extends JsonObject {
  FailedRecordCount?: number;
  Records?: PutRecordsResultEntry[];
  EncryptionType?: EncryptionType;
}

export interface RegisterStreamConsumerInput extends JsonObject {
  StreamARN: StreamARN;
  ConsumerName: ConsumerName;
}

export interface RegisterStreamConsumerOutput extends JsonObject {
  Consumer?: Consumer;
}

export interface RemoveTagsFromStreamInput extends JsonObject {
  TagKeys: TagKey[];
  StreamName?: StreamName;
  StreamARN?: StreamARN;
}

export interface SplitShardInput extends JsonObject {
  StreamName?: StreamName;
  ShardToSplit: ShardId;
  NewStartingHashKey: HashKey;
  StreamARN?: StreamARN;
}

export interface StartStreamEncryptionInput extends JsonObject {
  StreamName?: StreamName;
  EncryptionType: EncryptionType;
  KeyId: KeyId;
  StreamARN?: StreamARN;
}

export interface StopStreamEncryptionInput extends JsonObject {
  StreamName?: StreamName;
  EncryptionType: EncryptionType;
  KeyId: KeyId;
  StreamARN?: StreamARN;
}

export interface UpdateShardCountInput extends JsonObject {
  StreamName?: StreamName;
  TargetShardCount: number;
  ScalingType: ScalingType;
  StreamARN?: StreamARN;
}

export interface UpdateShardCountOutput extends JsonObject {
  StreamName?: StreamName;
  CurrentShardCount?: number;
  TargetShardCount?: number;
  StreamARN?: StreamARN;
}

export interface UpdateStreamModeInput extends JsonObject {
  StreamARN: StreamARN;
  StreamModeDetails: StreamModeDetails;
}

/** Result of an operation whose OpenAPI response carries no body. */
export type EmptyResult = JsonObject;

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_IDS = [
  "AddTagsToStream",
  "CreateStream",
  "DecreaseStreamRetentionPeriod",
  "DeleteStream",
  "DeregisterStreamConsumer",
  "DescribeLimits",
  "DescribeStream",
  "DescribeStreamConsumer",
  "DescribeStreamSummary",
  "DisableEnhancedMonitoring",
  "EnableEnhancedMonitoring",
  "GetRecords",
  "GetShardIterator",
  "IncreaseStreamRetentionPeriod",
  "ListShards",
  "ListStreamConsumers",
  "ListStreams",
  "ListTagsForStream",
  "MergeShards",
  "PutRecord",
  "PutRecords",
  "RegisterStreamConsumer",
  "RemoveTagsFromStream",
  "SplitShard",
  "StartStreamEncryption",
  "StopStreamEncryption",
  "UpdateShardCount",
  "UpdateStreamMode",
] as const;

/** Identifier of one operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`,
  operationId,
}));

function parseBody(text: string): unknown {
  if (text.trim().length === 0) {
    return {};
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function errorCode(body: unknown): string | undefined {
  if (body !== null && typeof body === "object" && "__type" in body) {
    const raw = (body as JsonObject)["__type"];
    if (typeof raw === "string") {
      const at = raw.indexOf("#");
      return at < 0 ? raw : raw.slice(at + 1);
    }
  }
  return undefined;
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
 * Client for Amazon Kinesis Data Streams.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class KinesisClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: KinesisClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://kinesis.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/x-amz-json-1.1",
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

  /** Path of one operation, including its `X-Amz-Target` selector. */
  operationPath(operationId: OperationId): string {
    return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`;
  }

  private async invoke<T>(
    operationId: OperationId,
    body: JsonObject | undefined,
    options?: RequestOptions,
    query?: Record<string, string | number | undefined>
  ): Promise<T> {
    const path = appendQuery(this.operationPath(operationId), query ?? {});
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        headers.set("X-Amz-Target", `${SERVICE_TARGET_PREFIX}.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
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
        throw new KinesisApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof KinesisApiError || external?.aborted === true) {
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

  /** Adds or updates tags for the specified Kinesis data stream. */
  addTagsToStream(body: AddTagsToStreamInput, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("AddTagsToStream", body, options);
  }

  /** Creates a Kinesis data stream. */
  createStream(body: CreateStreamInput, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("CreateStream", body, options);
  }

  /** Decreases the stream's retention period, in hours. */
  decreaseStreamRetentionPeriod(
    body: DecreaseStreamRetentionPeriodInput,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DecreaseStreamRetentionPeriod", body, options);
  }

  /** Deletes a Kinesis data stream and all its shards and data. */
  deleteStream(body: DeleteStreamInput, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DeleteStream", body, options);
  }

  /** Deregisters a consumer from an enhanced fan-out stream. */
  deregisterStreamConsumer(
    body: DeregisterStreamConsumerInput,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DeregisterStreamConsumer", body, options);
  }

  /** Describes the shard limits and usage for the account. */
  describeLimits(
    body: DescribeLimitsInput = {},
    options?: RequestOptions
  ): Promise<DescribeLimitsOutput> {
    return this.invoke<DescribeLimitsOutput>("DescribeLimits", body, options);
  }

  /** Describes the specified Kinesis data stream. */
  describeStream(
    body: DescribeStreamInput = {},
    options?: RequestOptions
  ): Promise<DescribeStreamOutput> {
    return this.invoke<DescribeStreamOutput>("DescribeStream", body, options, {
      Limit: body.Limit,
      ExclusiveStartShardId: body.ExclusiveStartShardId,
    });
  }

  /** Describes a registered enhanced fan-out consumer. */
  describeStreamConsumer(
    body: DescribeStreamConsumerInput,
    options?: RequestOptions
  ): Promise<DescribeStreamConsumerOutput> {
    return this.invoke<DescribeStreamConsumerOutput>("DescribeStreamConsumer", body, options);
  }

  /** Summarizes the specified Kinesis data stream without the shard list. */
  describeStreamSummary(
    body: DescribeStreamSummaryInput,
    options?: RequestOptions
  ): Promise<DescribeStreamSummaryOutput> {
    return this.invoke<DescribeStreamSummaryOutput>("DescribeStreamSummary", body, options);
  }

  /** Disables enhanced monitoring for the stream. */
  disableEnhancedMonitoring(
    body: EnhancedMonitoringInput,
    options?: RequestOptions
  ): Promise<EnhancedMonitoringOutput> {
    return this.invoke<EnhancedMonitoringOutput>("DisableEnhancedMonitoring", body, options);
  }

  /** Enables enhanced monitoring for the stream. */
  enableEnhancedMonitoring(
    body: EnhancedMonitoringInput,
    options?: RequestOptions
  ): Promise<EnhancedMonitoringOutput> {
    return this.invoke<EnhancedMonitoringOutput>("EnableEnhancedMonitoring", body, options);
  }

  /** Gets data records from a Kinesis data stream's shard. */
  getRecords(body: GetRecordsInput, options?: RequestOptions): Promise<GetRecordsOutput> {
    return this.invoke<GetRecordsOutput>("GetRecords", body, options);
  }

  /** Gets a shard iterator for reading a shard. */
  getShardIterator(
    body: GetShardIteratorInput,
    options?: RequestOptions
  ): Promise<GetShardIteratorOutput> {
    return this.invoke<GetShardIteratorOutput>("GetShardIterator", body, options);
  }

  /** Increases the stream's retention period, in hours. */
  increaseStreamRetentionPeriod(
    body: IncreaseStreamRetentionPeriodInput,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("IncreaseStreamRetentionPeriod", body, options);
  }

  /** Lists the shards in a stream with information about each shard. */
  listShards(body: ListShardsInput = {}, options?: RequestOptions): Promise<ListShardsOutput> {
    return this.invoke<ListShardsOutput>("ListShards", body, options);
  }

  /** Lists the consumers registered to a stream using enhanced fan-out. */
  listStreamConsumers(
    body: ListStreamConsumersInput,
    options?: RequestOptions
  ): Promise<ListStreamConsumersOutput> {
    return this.invoke<ListStreamConsumersOutput>("ListStreamConsumers", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Lists your Kinesis data streams. */
  listStreams(body: ListStreamsInput = {}, options?: RequestOptions): Promise<ListStreamsOutput> {
    return this.invoke<ListStreamsOutput>("ListStreams", body, options, {
      Limit: body.Limit,
      NextToken: body.NextToken,
    });
  }

  /** Lists the tags for the specified Kinesis data stream. */
  listTagsForStream(
    body: ListTagsForStreamInput = {},
    options?: RequestOptions
  ): Promise<ListTagsForStreamOutput> {
    return this.invoke<ListTagsForStreamOutput>("ListTagsForStream", body, options);
  }

  /** Merges two adjacent shards in a Kinesis data stream. */
  mergeShards(body: MergeShardsInput, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("MergeShards", body, options);
  }

  /** Writes a single data record into a Kinesis data stream. */
  putRecord(body: PutRecordInput, options?: RequestOptions): Promise<PutRecordOutput> {
    return this.invoke<PutRecordOutput>("PutRecord", body, options);
  }

  /** Writes multiple data records into a Kinesis data stream in one call. */
  putRecords(body: PutRecordsInput, options?: RequestOptions): Promise<PutRecordsOutput> {
    return this.invoke<PutRecordsOutput>("PutRecords", body, options);
  }

  /** Registers a consumer with a Kinesis data stream. */
  registerStreamConsumer(
    body: RegisterStreamConsumerInput,
    options?: RequestOptions
  ): Promise<RegisterStreamConsumerOutput> {
    return this.invoke<RegisterStreamConsumerOutput>("RegisterStreamConsumer", body, options);
  }

  /** Removes tags from the specified Kinesis data stream. */
  removeTagsFromStream(
    body: RemoveTagsFromStreamInput,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("RemoveTagsFromStream", body, options);
  }

  /** Splits a shard into two new shards in the Kinesis data stream. */
  splitShard(body: SplitShardInput, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("SplitShard", body, options);
  }

  /** Enables or updates server-side encryption for a stream. */
  startStreamEncryption(
    body: StartStreamEncryptionInput,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("StartStreamEncryption", body, options);
  }

  /** Disables server-side encryption for a stream. */
  stopStreamEncryption(
    body: StopStreamEncryptionInput,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("StopStreamEncryption", body, options);
  }

  /** Updates the shard count of a stream. */
  updateShardCount(
    body: UpdateShardCountInput,
    options?: RequestOptions
  ): Promise<UpdateShardCountOutput> {
    return this.invoke<UpdateShardCountOutput>("UpdateShardCount", body, options);
  }

  /** Updates the capacity mode of a data stream. */
  updateStreamMode(body: UpdateStreamModeInput, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("UpdateStreamMode", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: KinesisClientConfig = {}): KinesisClient {
  return new KinesisClient(config);
}
