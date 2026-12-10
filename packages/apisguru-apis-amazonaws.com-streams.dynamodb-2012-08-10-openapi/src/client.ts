/**
 * Zero-dependency TypeScript SDK for Amazon DynamoDB Streams (API version
 * 2012-08-10).
 *
 * Every operation is a JSON POST to the service root whose `X-Amz-Target`
 * header selects the DynamoDB Streams action, exactly as described by the
 * OpenAPI document. Only Web Standards are used: fetch, URL, URLSearchParams,
 * Headers and AbortController.
 */

/** Loose JSON object shape used for free-form request and response payloads. */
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

/** Configuration for {@link DynamoDbStreamsClient}. */
export interface DynamoDbStreamsClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class DynamoDbStreamsApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string;

  constructor(message: string, status: number, body: unknown, code: string) {
    super(message);
    this.name = "DynamoDbStreamsApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const API_VERSION = "2012-08-10";
export const TARGET_PREFIX = "DynamoDBStreams_20120810";
export const TARGET_PATH = `/#X-Amz-Target=${TARGET_PREFIX}.`;
export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://streams.dynamodb.${DEFAULT_REGION}.amazonaws.com`;

/** Every DynamoDB Streams action described by the OpenAPI document. */
export const OPERATION_IDS = [
  "DescribeStream",
  "GetRecords",
  "GetShardIterator",
  "ListStreams",
] as const;

/** Name of any DynamoDB Streams operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: `${TARGET_PATH}${operationId}`,
  operationId,
}));

/** Amazon Resource Name of a stream (37-1024 characters). */
export type StreamArn = string;

/** Identifier of a shard (28-65 characters). */
export type ShardId = string;

/** Position in a shard from which stream records are read (1-2048 characters). */
export type ShardIterator = string;

/** Sequence number of a stream record (21-40 characters). */
export type SequenceNumber = string;

/** Where a shard iterator starts reading. */
export type ShardIteratorType =
  | "TRIM_HORIZON"
  | "LATEST"
  | "AT_SEQUENCE_NUMBER"
  | "AFTER_SEQUENCE_NUMBER";

/** Current lifecycle state of a stream. */
export type StreamStatus = "ENABLING" | "ENABLED" | "DISABLING" | "DISABLED";

/** Which item images the stream captures. */
export type StreamViewType = "NEW_IMAGE" | "OLD_IMAGE" | "NEW_AND_OLD_IMAGES" | "KEYS_ONLY";

/** Kind of modification recorded by a stream record. */
export type OperationType = "INSERT" | "MODIFY" | "REMOVE";

/** Name of a DynamoDB table. */
export type TableName = string;

/** A single DynamoDB attribute value tagged by its data type. */
export interface AttributeValue {
  S?: string;
  N?: string;
  B?: string;
  SS?: string[];
  NS?: string[];
  BS?: string[];
  M?: { [attributeName: string]: AttributeValue };
  L?: AttributeValue[];
  NULL?: boolean;
  BOOL?: boolean;
}

/** Map of attribute name to attribute value. */
export interface AttributeMap {
  [attributeName: string]: AttributeValue;
}

/** One element of a table key schema. */
export interface KeySchemaElement {
  AttributeName: string;
  KeyType: "HASH" | "RANGE";
}

/** Table key schema. */
export type KeySchema = KeySchemaElement[];

/** Beginning and ending sequence numbers of the records in a shard. */
export interface SequenceNumberRange {
  StartingSequenceNumber?: SequenceNumber;
  EndingSequenceNumber?: SequenceNumber;
}

/** A uniquely identified group of stream records within a stream. */
export interface Shard {
  ShardId?: ShardId;
  SequenceNumberRange?: SequenceNumberRange;
  ParentShardId?: ShardId;
}

/** Full description of a stream. */
export interface StreamDescription {
  StreamArn?: StreamArn;
  StreamLabel?: string;
  StreamStatus?: StreamStatus;
  StreamViewType?: StreamViewType;
  CreationRequestDateTime?: string;
  TableName?: TableName;
  KeySchema?: KeySchema;
  Shards?: Shard[];
  LastEvaluatedShardId?: ShardId;
}

/** Summary entry of a stream returned by ListStreams. */
export interface Stream {
  StreamArn?: StreamArn;
  TableName?: TableName;
  StreamLabel?: string;
}

/** Identity of the entity that made the request recorded in a stream record. */
export interface Identity {
  PrincipalId?: string;
  Type?: string;
}

/** Body of a stream record, holding the DynamoDB-specific fields. */
export interface StreamRecord {
  ApproximateCreationDateTime?: string;
  Keys?: AttributeMap;
  NewImage?: AttributeMap;
  OldImage?: AttributeMap;
  SequenceNumber?: SequenceNumber;
  SizeBytes?: number;
  StreamViewType?: StreamViewType;
}

/** One event within a stream. */
export interface StreamRecordEvent {
  eventID?: string;
  eventName?: OperationType;
  eventVersion?: string;
  eventSource?: string;
  awsRegion?: string;
  dynamodb?: StreamRecord;
  userIdentity?: Identity;
}

/** Input of DescribeStream. */
export interface DescribeStreamInput {
  StreamArn: StreamArn;
  Limit?: number;
  ExclusiveStartShardId?: ShardId;
}

/** Output of DescribeStream. */
export interface DescribeStreamOutput {
  StreamDescription?: StreamDescription;
}

/** Input of GetRecords. */
export interface GetRecordsInput {
  ShardIterator: ShardIterator;
  Limit?: number;
}

/** Output of GetRecords. */
export interface GetRecordsOutput {
  Records?: StreamRecordEvent[];
  NextShardIterator?: ShardIterator;
}

/** Input of GetShardIterator. */
export interface GetShardIteratorInput {
  StreamArn: StreamArn;
  ShardId: ShardId;
  ShardIteratorType: ShardIteratorType;
  SequenceNumber?: SequenceNumber;
}

/** Output of GetShardIterator. */
export interface GetShardIteratorOutput {
  ShardIterator?: ShardIterator;
}

/** Input of ListStreams. */
export interface ListStreamsInput {
  TableName?: TableName;
  Limit?: number;
  ExclusiveStartStreamArn?: StreamArn;
}

/** Output of ListStreams. */
export interface ListStreamsOutput {
  Streams?: Stream[];
  LastEvaluatedStreamArn?: StreamArn;
}

/** Request body sent for a given operation. */
export interface OperationInputs {
  DescribeStream: DescribeStreamInput;
  GetRecords: GetRecordsInput;
  GetShardIterator: GetShardIteratorInput;
  ListStreams: ListStreamsInput;
}

/** Response body received for a given operation. */
export interface OperationOutputs {
  DescribeStream: DescribeStreamOutput;
  GetRecords: GetRecordsOutput;
  GetShardIterator: GetShardIteratorOutput;
  ListStreams: ListStreamsOutput;
}

const RETRYABLE_STATUS = new Set([429, 481, 482, 500, 502, 503, 504]);
const RETRYABLE_CODES = new Set([
  "InternalServerError",
  "InternalServerErrorException",
  "LimitExceededException",
  "ProvisionedThroughputExceededException",
  "RequestLimitExceeded",
  "ServiceUnavailable",
  "ThrottlingException",
  "TransactionInProgressException",
]);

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

function errorCode(parsed: unknown, status: number): string {
  if (parsed !== null && typeof parsed === "object") {
    const record = parsed as Record<string, unknown>;
    const raw = record["__type"] ?? record["code"] ?? record["Code"];
    if (typeof raw === "string" && raw.length > 0) {
      const parts = raw.split("#");
      return parts[parts.length - 1] ?? raw;
    }
  }
  return `HttpStatus${status}`;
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
  return Math.min(25 * 2 ** attempt, 1000);
}

/**
 * Resolves `path` against the origin of `baseUrl`, refusing protocol-relative,
 * absolute or backslash-smuggled paths that would escape it (SSRF guard).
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

/**
 * Appends query parameters to `path`, preserving any fragment. `undefined`
 * and empty values are dropped.
 */
export function appendQuery(
  path: string,
  params: Record<string, string | number | undefined>
): string {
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
  const separator = head.includes("?") ? "&" : "?";
  return `${head}${separator}${qs}${tail}`;
}

/**
 * Client for Amazon DynamoDB Streams (2012-08-10).
 *
 * URL origin locking, timeouts, abort signals and retry with exponential
 * backoff live in {@link DynamoDbStreamsClient.call} so each operation method
 * stays a thin, typed wrapper.
 */
export class DynamoDbStreamsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: DynamoDbStreamsClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://streams.dynamodb.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/x-amz-json-1.0",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves an operation path against the configured base URL, locked to its origin. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Invokes any DynamoDB Streams action by its operation id. */
  async call<Id extends OperationId>(
    operationId: Id,
    body: OperationInputs[Id],
    options?: RequestOptions
  ): Promise<OperationOutputs[Id]> {
    const url = this.buildUrl(`${TARGET_PATH}${operationId}`);
    const payload = JSON.stringify(body ?? {});
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `${TARGET_PREFIX}.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as OperationOutputs[Id];
        }
        const code = errorCode(parsed, response.status);
        const retryable = RETRYABLE_STATUS.has(response.status) || RETRYABLE_CODES.has(code);
        if (retryable && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new DynamoDbStreamsApiError(
          `HTTP ${response.status} ${code} for ${operationId}`,
          response.status,
          parsed,
          code
        );
      } catch (error) {
        lastError = error;
        if (error instanceof DynamoDbStreamsApiError) {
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

  /** Returns the shards, key schema and status of a stream. */
  describeStream(
    body: DescribeStreamInput,
    options?: RequestOptions
  ): Promise<DescribeStreamOutput> {
    return this.call("DescribeStream", body, options);
  }

  /** Reads up to 1 MB or 1000 stream records from a shard iterator. */
  getRecords(body: GetRecordsInput, options?: RequestOptions): Promise<GetRecordsOutput> {
    return this.call("GetRecords", body, options);
  }

  /** Returns a shard iterator positioned by sequence number or horizon. */
  getShardIterator(
    body: GetShardIteratorInput,
    options?: RequestOptions
  ): Promise<GetShardIteratorOutput> {
    return this.call("GetShardIterator", body, options);
  }

  /** Lists the stream ARNs of the account, optionally filtered by table. */
  listStreams(body: ListStreamsInput = {}, options?: RequestOptions): Promise<ListStreamsOutput> {
    return this.call("ListStreams", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: DynamoDbStreamsClientConfig = {}
): DynamoDbStreamsClient {
  return new DynamoDbStreamsClient(config);
}
