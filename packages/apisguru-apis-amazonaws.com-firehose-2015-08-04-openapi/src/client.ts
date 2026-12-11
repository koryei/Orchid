/**
 * Zero-dependency TypeScript SDK for Amazon Kinesis Data Firehose
 * (2015-08-04).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Requests
 * follow the AWS JSON 1.1 protocol: every operation is a POST to the service
 * root with an `X-Amz-Target` header naming the operation and a JSON body.
 */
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

/** Configuration for {@link FirehoseClient}. */
export interface FirehoseClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class FirehoseApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "FirehoseApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://firehose.${DEFAULT_REGION}.amazonaws.com`;
export const SERVICE_TARGET_PREFIX = "Firehose_20150804";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Name of a delivery stream. */
export type DeliveryStreamName = string;
/** Amazon Resource Name of a delivery stream. */
export type DeliveryStreamARN = string;
/** IAM role Amazon Resource Name. */
export type RoleARN = string;
/** S3 bucket Amazon Resource Name. */
export type BucketARN = string;
/** AWS KMS key Amazon Resource Name. */
export type AWSKMSKeyARN = string;
/** Identifier of one destination inside a delivery stream. */
export type DestinationId = string;
/** Monotonic version of a delivery stream configuration. */
export type DeliveryStreamVersionId = string;
/** Identifier assigned to one written record. */
export type PutResponseRecordId = string;
/** Base64-encoded record payload. */
export type Data = string;
/** Key of a delivery stream tag. */
export type TagKey = string;
/** Value of a delivery stream tag. */
export type TagValue = string;
/** ISO-8601 timestamp. */
export type Timestamp = string;

/** Lifecycle status of a delivery stream. */
export type DeliveryStreamStatus =
  | "CREATING"
  | "CREATING_FAILED"
  | "DELETING"
  | "DELETING_FAILED"
  | "ACTIVE";

/** Source type of a delivery stream. */
export type DeliveryStreamType = "DirectPut" | "KinesisStreamAsSource";

/** Compression applied to delivered objects. */
export type CompressionFormat = "UNCOMPRESSED" | "GZIP" | "ZIP" | "Snappy" | "HADOOP_SNAPPY";

/** Content encoding used when calling an HTTP endpoint destination. */
export type ContentEncoding = "NONE" | "GZIP";

/** Type of customer master key used for server-side encryption. */
export type KeyType = "AWS_OWNED_CMK" | "CUSTOMER_MANAGED_CMK";

/** Server-side encryption status of a delivery stream. */
export type DeliveryStreamEncryptionStatus =
  | "ENABLED"
  | "ENABLING"
  | "ENABLING_FAILED"
  | "DISABLED"
  | "DISABLING"
  | "DISABLING_FAILED";

/** Index rotation period of an OpenSearch destination. */
export type IndexRotationPeriod = "NoRotation" | "OneHour" | "OneDay" | "OneWeek" | "OneMonth";

/** Metadata assigned to a delivery stream. */
export interface Tag {
  Key: TagKey;
  Value?: TagValue;
}

/** Buffering hints applied before delivering data. */
export interface BufferingHints {
  SizeInMBs?: number;
  IntervalInSeconds?: number;
}

/** CloudWatch logging options of a destination. */
export interface CloudWatchLoggingOptions {
  Enabled?: boolean;
  LogGroupName?: string;
  LogStreamName?: string;
}

/** Encryption configuration of an S3 destination. */
export interface EncryptionConfiguration {
  NoEncryptionConfig?: "NoEncryption";
  KMSEncryptionConfig?: { AWSKMSKeyARN: AWSKMSKeyARN };
}

/** One processor applied to records before delivery. */
export interface Processor {
  Type:
    | "RecordDeAggregation"
    | "Lambda"
    | "MetadataExtraction"
    | "AppendDelimiterToRecord";
  Parameters?: Array<{ ParameterName: string; ParameterValue: string }>;
}

/** Data processing configuration of a destination. */
export interface ProcessingConfiguration {
  Enabled?: boolean;
  Processors?: Processor[];
}

/** Retry options of an S3 destination. */
export interface RetryOptions {
  DurationInSeconds?: number;
}

/** Dynamic partitioning configuration of an S3 destination. */
export interface DynamicPartitioningConfiguration {
  RetryOptions?: RetryOptions;
  Enabled?: boolean;
}

/** VPC configuration of an OpenSearch destination. */
export interface VpcConfiguration {
  SubnetIds: string[];
  RoleARN: RoleARN;
  SecurityGroupIds: string[];
}

/** Deserializer used during record format conversion. */
export interface Deserializer {
  OpenXJsonSerDe?: {
    ConvertDotsInJsonKeysToUnderscores?: boolean;
    CaseInsensitive?: boolean;
    ColumnToJsonKeyMappings?: Record<string, string>;
  };
  HiveJsonSerDe?: { TimestampFormats?: string[] };
}

/** Serializer used during record format conversion. */
export interface Serializer {
  ParquetSerDe?: {
    BlockSizeBytes?: number;
    PageSizeBytes?: number;
    Compression?: "UNCOMPRESSED" | "GZIP" | "SNAPPY";
    EnableDictionaryCompression?: boolean;
    MaxPaddingBytes?: number;
    WriterVersion?: "V1" | "V2";
  };
  OrcSerDe?: {
    StripeSizeBytes?: number;
    BlockSizeBytes?: number;
    RowIndexStride?: number;
    EnablePadding?: boolean;
    PaddingTolerance?: number;
    Compression?: "NONE" | "ZLIB" | "SNAPPY";
    BloomFilterColumns?: string[];
    BloomFilterFalsePositiveProbability?: number;
    DictionaryKeyThreshold?: number;
    FormatVersion?: "V0_11" | "V0_12";
  };
}

/** Glue table schema used for record format conversion. */
export interface SchemaConfiguration {
  RoleARN?: string;
  CatalogId?: string;
  DatabaseName?: string;
  TableName?: string;
  Region?: string;
  VersionId?: string;
}

/** Record format conversion configuration. */
export interface DataFormatConversionConfiguration {
  SchemaConfiguration?: SchemaConfiguration;
  InputFormatConfiguration?: { Deserializer?: Deserializer };
  OutputFormatConfiguration?: { Serializer?: Serializer };
  Enabled?: boolean;
}

/** Describes the configuration of a destination in Amazon S3. */
export interface S3DestinationConfiguration {
  RoleARN: RoleARN;
  BucketARN: BucketARN;
  Prefix?: string;
  ErrorOutputPrefix?: string;
  BufferingHints?: BufferingHints;
  CompressionFormat?: CompressionFormat;
  EncryptionConfiguration?: EncryptionConfiguration;
  CloudWatchLoggingOptions?: CloudWatchLoggingOptions;
}

/** Describes the configuration of a destination in Amazon S3 with extras. */
export interface ExtendedS3DestinationConfiguration extends S3DestinationConfiguration {
  ProcessingConfiguration?: ProcessingConfiguration;
  S3BackupMode?: "Disabled" | "Enabled";
  S3BackupConfiguration?: S3DestinationConfiguration;
  DataFormatConversionConfiguration?: DataFormatConversionConfiguration;
  DynamicPartitioningConfiguration?: DynamicPartitioningConfiguration;
}

/** The `COPY` command used by an Amazon Redshift destination. */
export interface CopyCommand {
  DataTableName: string;
  DataTableColumns?: string;
  CopyOptions?: string;
}

/** Describes the configuration of a destination in Amazon Redshift. */
export interface RedshiftDestinationConfiguration {
  RoleARN: RoleARN;
  ClusterJDBCURL: string;
  CopyCommand: CopyCommand;
  Username: string;
  Password: string;
  RetryOptions?: RetryOptions;
  S3Configuration: S3DestinationConfiguration;
  ProcessingConfiguration?: ProcessingConfiguration;
  S3BackupMode?: "Disabled" | "Enabled";
  S3BackupConfiguration?: S3DestinationConfiguration;
  CloudWatchLoggingOptions?: CloudWatchLoggingOptions;
}

/** Describes the configuration of a destination in Amazon OpenSearch Service. */
export interface OpenSearchDestinationConfiguration {
  RoleARN: RoleARN;
  DomainARN?: string;
  ClusterEndpoint?: string;
  IndexName: string;
  TypeName?: string;
  IndexRotationPeriod?: IndexRotationPeriod;
  BufferingHints?: BufferingHints;
  RetryOptions?: RetryOptions;
  S3BackupMode?: "FailedDocumentsOnly" | "AllDocuments";
  S3Configuration: S3DestinationConfiguration;
  ProcessingConfiguration?: ProcessingConfiguration;
  CloudWatchLoggingOptions?: CloudWatchLoggingOptions;
  VpcConfiguration?: VpcConfiguration;
}

/** Describes the configuration of a destination in Splunk. */
export interface SplunkDestinationConfiguration {
  HECEndpoint: string;
  HECEndpointType: "Raw" | "Event";
  HECToken: string;
  HECAcknowledgmentTimeoutInSeconds?: number;
  RetryOptions?: RetryOptions;
  S3BackupMode?: "FailedEventsOnly" | "AllEvents";
  S3Configuration: S3DestinationConfiguration;
  ProcessingConfiguration?: ProcessingConfiguration;
  CloudWatchLoggingOptions?: CloudWatchLoggingOptions;
}

/** Describes the configuration of an HTTP endpoint destination. */
export interface HttpEndpointDestinationConfiguration {
  EndpointConfiguration: { Url: string; Name?: string; AccessKey?: string };
  BufferingHints?: { SizeInMBs?: number; IntervalInSeconds?: number };
  CloudWatchLoggingOptions?: CloudWatchLoggingOptions;
  RequestConfiguration?: {
    ContentEncoding?: ContentEncoding;
    CommonAttributes?: Array<{ AttributeName: string; AttributeValue: string }>;
  };
  ProcessingConfiguration?: ProcessingConfiguration;
  RoleARN?: RoleARN;
  RetryOptions?: RetryOptions;
  S3BackupMode?: "FailedDataOnly" | "AllData";
  S3Configuration: S3DestinationConfiguration;
}

/** Type and ARN of the CMK used for server-side encryption. */
export interface DeliveryStreamEncryptionConfigurationInput {
  KeyARN?: AWSKMSKeyARN;
  KeyType: KeyType;
}

/** Kinesis data stream used as the source of a delivery stream. */
export interface KinesisStreamSourceConfiguration {
  KinesisStreamARN: string;
  RoleARN: RoleARN;
}

/** Description of one delivery stream destination. */
export interface DestinationDescription extends JsonObject {
  DestinationId: DestinationId;
  S3DestinationDescription?: JsonObject;
  ExtendedS3DestinationDescription?: JsonObject;
  RedshiftDestinationDescription?: JsonObject;
  ElasticsearchDestinationDescription?: JsonObject;
  AmazonopensearchserviceDestinationDescription?: JsonObject;
  SplunkDestinationDescription?: JsonObject;
  HttpEndpointDestinationDescription?: JsonObject;
  AmazonOpenSearchServerlessDestinationDescription?: JsonObject;
}

/** Detailed information about a delivery stream. */
export interface DeliveryStreamDescription extends JsonObject {
  DeliveryStreamName: DeliveryStreamName;
  DeliveryStreamARN: DeliveryStreamARN;
  DeliveryStreamStatus: DeliveryStreamStatus;
  DeliveryStreamType: DeliveryStreamType;
  VersionId: DeliveryStreamVersionId;
  Destinations: DestinationDescription[];
  HasMoreDestinations: boolean;
  CreateTimestamp?: Timestamp;
  LastUpdateTimestamp?: Timestamp;
}

export interface CreateDeliveryStreamInput extends JsonObject {
  DeliveryStreamName: DeliveryStreamName;
  DeliveryStreamType?: DeliveryStreamType;
  KinesisStreamSourceConfiguration?: KinesisStreamSourceConfiguration;
  DeliveryStreamEncryptionConfigurationInput?: DeliveryStreamEncryptionConfigurationInput;
  S3DestinationConfiguration?: S3DestinationConfiguration;
  ExtendedS3DestinationConfiguration?: ExtendedS3DestinationConfiguration;
  RedshiftDestinationConfiguration?: RedshiftDestinationConfiguration;
  ElasticsearchDestinationConfiguration?: OpenSearchDestinationConfiguration;
  AmazonopensearchserviceDestinationConfiguration?: OpenSearchDestinationConfiguration;
  SplunkDestinationConfiguration?: SplunkDestinationConfiguration;
  HttpEndpointDestinationConfiguration?: HttpEndpointDestinationConfiguration;
  Tags?: Tag[];
}

export interface CreateDeliveryStreamOutput extends JsonObject {
  DeliveryStreamARN?: DeliveryStreamARN;
}

export interface DeleteDeliveryStreamInput extends JsonObject {
  DeliveryStreamName: DeliveryStreamName;
  AllowForceDelete?: boolean;
}

export interface DeleteDeliveryStreamOutput extends JsonObject {
  readonly deleted?: never;
}

export interface DescribeDeliveryStreamInput extends JsonObject {
  DeliveryStreamName: DeliveryStreamName;
  Limit?: number;
  ExclusiveStartDestinationId?: DestinationId;
}

export interface DescribeDeliveryStreamOutput extends JsonObject {
  DeliveryStreamDescription?: DeliveryStreamDescription;
}

export interface ListDeliveryStreamsInput extends JsonObject {
  Limit?: number;
  DeliveryStreamType?: DeliveryStreamType;
  ExclusiveStartDeliveryStreamName?: DeliveryStreamName;
}

export interface ListDeliveryStreamsOutput extends JsonObject {
  DeliveryStreamNames?: DeliveryStreamName[];
  HasMoreDeliveryStreams?: boolean;
}

export interface ListTagsForDeliveryStreamInput extends JsonObject {
  DeliveryStreamName: DeliveryStreamName;
  ExclusiveStartTagKey?: TagKey;
  Limit?: number;
}

export interface ListTagsForDeliveryStreamOutput extends JsonObject {
  Tags?: Tag[];
  HasMoreTags?: boolean;
}

export interface PutRecordInput extends JsonObject {
  DeliveryStreamName: DeliveryStreamName;
  Record: { Data: Data };
}

export interface PutRecordOutput extends JsonObject {
  RecordId?: PutResponseRecordId;
  Encrypted?: boolean;
}

export interface PutRecordBatchInput extends JsonObject {
  DeliveryStreamName: DeliveryStreamName;
  Records: Array<{ Data: Data }>;
}

export interface PutRecordBatchOutput extends JsonObject {
  FailedPutCount?: number;
  Encrypted?: boolean;
  RequestResponses?: Array<{
    RecordId?: PutResponseRecordId;
    ErrorCode?: string;
    ErrorMessage?: string;
  }>;
}

export interface StartDeliveryStreamEncryptionInput extends JsonObject {
  DeliveryStreamName: DeliveryStreamName;
  DeliveryStreamEncryptionConfigurationInput?: DeliveryStreamEncryptionConfigurationInput;
}

export interface StartDeliveryStreamEncryptionOutput extends JsonObject {
  readonly started?: never;
}

export interface StopDeliveryStreamEncryptionInput extends JsonObject {
  DeliveryStreamName: DeliveryStreamName;
}

export interface StopDeliveryStreamEncryptionOutput extends JsonObject {
  readonly stopped?: never;
}

export interface TagDeliveryStreamInput extends JsonObject {
  DeliveryStreamName: DeliveryStreamName;
  Tags: Tag[];
}

export interface TagDeliveryStreamOutput extends JsonObject {
  readonly tagged?: never;
}

export interface UntagDeliveryStreamInput extends JsonObject {
  DeliveryStreamName: DeliveryStreamName;
  TagKeys: TagKey[];
}

export interface UntagDeliveryStreamOutput extends JsonObject {
  readonly untagged?: never;
}

export interface UpdateDestinationInput extends JsonObject {
  DeliveryStreamName: DeliveryStreamName;
  CurrentDeliveryStreamVersionId: DeliveryStreamVersionId;
  DestinationId: DestinationId;
  S3DestinationUpdate?: JsonObject;
  ExtendedS3DestinationUpdate?: JsonObject;
  RedshiftDestinationUpdate?: JsonObject;
  ElasticsearchDestinationUpdate?: JsonObject;
  AmazonopensearchserviceDestinationUpdate?: JsonObject;
  SplunkDestinationUpdate?: JsonObject;
  HttpEndpointDestinationUpdate?: JsonObject;
  AmazonOpenSearchServerlessDestinationUpdate?: JsonObject;
}

export interface UpdateDestinationOutput extends JsonObject {
  readonly updated?: never;
}

/** Result of an operation whose OpenAPI response carries no body. */
export type EmptyResult = JsonObject;

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_IDS = [
  "CreateDeliveryStream",
  "DeleteDeliveryStream",
  "DescribeDeliveryStream",
  "ListDeliveryStreams",
  "ListTagsForDeliveryStream",
  "PutRecord",
  "PutRecordBatch",
  "StartDeliveryStreamEncryption",
  "StopDeliveryStreamEncryption",
  "TagDeliveryStream",
  "UntagDeliveryStream",
  "UpdateDestination",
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
 * Client for Amazon Kinesis Data Firehose.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class FirehoseClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: FirehoseClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://firehose.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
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
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(this.operationPath(operationId));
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
        throw new FirehoseApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof FirehoseApiError || external?.aborted === true) {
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

  /** Creates a Kinesis Data Firehose delivery stream. */
  createDeliveryStream(
    body: CreateDeliveryStreamInput,
    options?: RequestOptions
  ): Promise<CreateDeliveryStreamOutput> {
    return this.invoke<CreateDeliveryStreamOutput>("CreateDeliveryStream", body, options);
  }

  /** Deletes a delivery stream and its data. */
  deleteDeliveryStream(
    body: DeleteDeliveryStreamInput,
    options?: RequestOptions
  ): Promise<DeleteDeliveryStreamOutput> {
    return this.invoke<DeleteDeliveryStreamOutput>("DeleteDeliveryStream", body, options);
  }

  /** Describes the specified delivery stream and its status. */
  describeDeliveryStream(
    body: DescribeDeliveryStreamInput,
    options?: RequestOptions
  ): Promise<DescribeDeliveryStreamOutput> {
    return this.invoke<DescribeDeliveryStreamOutput>("DescribeDeliveryStream", body, options);
  }

  /** Lists delivery streams in alphabetical order of their names. */
  listDeliveryStreams(
    body: ListDeliveryStreamsInput = {},
    options?: RequestOptions
  ): Promise<ListDeliveryStreamsOutput> {
    return this.invoke<ListDeliveryStreamsOutput>("ListDeliveryStreams", body, options);
  }

  /** Lists the tags for the specified delivery stream. */
  listTagsForDeliveryStream(
    body: ListTagsForDeliveryStreamInput,
    options?: RequestOptions
  ): Promise<ListTagsForDeliveryStreamOutput> {
    return this.invoke<ListTagsForDeliveryStreamOutput>("ListTagsForDeliveryStream", body, options);
  }

  /** Writes a single data record into a delivery stream. */
  putRecord(body: PutRecordInput, options?: RequestOptions): Promise<PutRecordOutput> {
    return this.invoke<PutRecordOutput>("PutRecord", body, options);
  }

  /** Writes multiple data records into a delivery stream in a single call. */
  putRecordBatch(
    body: PutRecordBatchInput,
    options?: RequestOptions
  ): Promise<PutRecordBatchOutput> {
    return this.invoke<PutRecordBatchOutput>("PutRecordBatch", body, options);
  }

  /** Enables server-side encryption for the delivery stream. */
  startDeliveryStreamEncryption(
    body: StartDeliveryStreamEncryptionInput,
    options?: RequestOptions
  ): Promise<StartDeliveryStreamEncryptionOutput> {
    return this.invoke<StartDeliveryStreamEncryptionOutput>(
      "StartDeliveryStreamEncryption",
      body,
      options
    );
  }

  /** Disables server-side encryption for the delivery stream. */
  stopDeliveryStreamEncryption(
    body: StopDeliveryStreamEncryptionInput,
    options?: RequestOptions
  ): Promise<StopDeliveryStreamEncryptionOutput> {
    return this.invoke<StopDeliveryStreamEncryptionOutput>(
      "StopDeliveryStreamEncryption",
      body,
      options
    );
  }

  /** Adds or updates tags for the specified delivery stream. */
  tagDeliveryStream(
    body: TagDeliveryStreamInput,
    options?: RequestOptions
  ): Promise<TagDeliveryStreamOutput> {
    return this.invoke<TagDeliveryStreamOutput>("TagDeliveryStream", body, options);
  }

  /** Removes tags from the specified delivery stream. */
  untagDeliveryStream(
    body: UntagDeliveryStreamInput,
    options?: RequestOptions
  ): Promise<UntagDeliveryStreamOutput> {
    return this.invoke<UntagDeliveryStreamOutput>("UntagDeliveryStream", body, options);
  }

  /** Updates the specified destination of the specified delivery stream. */
  updateDestination(
    body: UpdateDestinationInput,
    options?: RequestOptions
  ): Promise<UpdateDestinationOutput> {
    return this.invoke<UpdateDestinationOutput>("UpdateDestination", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: FirehoseClientConfig = {}): FirehoseClient {
  return new FirehoseClient(config);
}
