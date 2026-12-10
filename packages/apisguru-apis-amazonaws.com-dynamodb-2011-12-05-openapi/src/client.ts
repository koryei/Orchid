/**
 * Zero-dependency TypeScript SDK for Amazon DynamoDB (2011-12-05).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a JSON POST whose `X-Amz-Target`
 * header selects the DynamoDB action, matching the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-dynamodb-2011-12-05-openapi.json`.
 */
import { appendQuery, resolveSameOrigin } from "./url";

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

/** Configuration for {@link DynamoDbClient}. */
export interface DynamoDbClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class DynamoDbApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string;

  constructor(message: string, status: number, body: unknown, code: string) {
    super(message);
    this.name = "DynamoDbApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const API_VERSION = "2011-12-05";
export const TARGET_PREFIX = "DynamoDB_20111205";
export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://dynamodb.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 480, 482, 483, 500, 502, 503, 504]);
const RETRYABLE_CODES = new Set([
  "ProvisionedThroughputExceededException",
  "RequestLimitExceeded",
  "InternalServerError",
  "ThrottlingException",
  "ServiceUnavailable",
]);

/** Name of a DynamoDB table: 3-255 chars of `a-zA-Z0-9_.-`. */
export type TableName = string;

/** DynamoDB attribute value union: string, number, binary or a set of them. */
export interface AttributeValue {
  S?: string;
  N?: string;
  B?: string;
  SS?: string[];
  NS?: string[];
  BS?: string[];
}

/** Map of attribute name to attribute value. */
export interface AttributeMap {
  [attributeName: string]: AttributeValue;
}

/** Primary key of an item: hash key plus an optional range key. */
export interface Key {
  HashKeyElement: AttributeValue;
  RangeKeyElement?: AttributeValue;
}

/** Comparison operator used by conditions. */
export type ComparisonOperator =
  | "EQ"
  | "NE"
  | "IN"
  | "LE"
  | "LT"
  | "GE"
  | "GT"
  | "BETWEEN"
  | "NOT_NULL"
  | "NULL"
  | "CONTAINS"
  | "NOT_CONTAINS"
  | "BEGINS_WITH";

/** Attribute values plus a comparison operator. */
export interface Condition {
  AttributeValueList?: AttributeValue[];
  ComparisonOperator: ComparisonOperator;
}

/** How an attribute update is applied. */
export type AttributeAction = "ADD" | "PUT" | "DELETE";

/** One attribute update instruction. */
export interface AttributeValueUpdate {
  Value?: AttributeValue;
  Action?: AttributeAction;
}

/** Map of attribute name to its update instruction. */
export interface AttributeUpdates {
  [attributeName: string]: AttributeValueUpdate;
}

/** Expected attribute state for a conditional write. */
export interface ExpectedAttributeValue {
  Value?: AttributeValue;
  Exists?: boolean;
}

/** Map of attribute name to its expected state. */
export interface ExpectedAttributeMap {
  [attributeName: string]: ExpectedAttributeValue;
}

/** Values returned by a write operation. */
export type ReturnValue = "NONE" | "ALL_OLD" | "UPDATED_OLD" | "ALL_NEW" | "UPDATED_NEW";

/** Scalar key attribute type. */
export type ScalarAttributeType = "S" | "N" | "B";

/** One element of a table key schema. */
export interface KeySchemaElement {
  AttributeName: string;
  AttributeType: ScalarAttributeType;
}

/** Hash-and-range key schema of a table. */
export interface KeySchema {
  HashKeyElement: KeySchemaElement;
  RangeKeyElement?: KeySchemaElement;
}

/** Provisioned read/write capacity for a table. */
export interface ProvisionedThroughput {
  ReadCapacityUnits: number;
  WriteCapacityUnits: number;
}

/** Current provisioned throughput of a table. */
export interface ProvisionedThroughputDescription {
  LastIncreaseDateTime?: string;
  LastDecreaseDateTime?: string;
  NumberOfDecreasesToday?: number;
  ReadCapacityUnits?: number;
  WriteCapacityUnits?: number;
}

/** Lifecycle status of a table. */
export type TableStatus = "CREATING" | "UPDATING" | "DELETING" | "ACTIVE";

/** Full description of a table. */
export interface TableDescription {
  TableName?: string;
  KeySchema?: KeySchema;
  TableStatus?: TableStatus;
  CreationDateTime?: string;
  ProvisionedThroughput?: ProvisionedThroughputDescription;
  TableSizeBytes?: number;
  ItemCount?: number;
}

/** Keys to fetch from one table in a batch get. */
export interface KeysAndAttributes {
  Keys: Key[];
  AttributesToGet?: string[];
  ConsistentRead?: boolean;
}

/** Response slice for one table in a batch get. */
export interface BatchResponse {
  Items?: AttributeMap[];
  ConsumedCapacityUnits?: number;
}

/** A put request inside a batch write. */
export interface PutRequest {
  Item: AttributeMap;
}

/** A delete request inside a batch write. */
export interface DeleteRequest {
  Key: Key;
}

/** One write operation: exactly one of put or delete. */
export interface WriteRequest {
  PutRequest?: PutRequest;
  DeleteRequest?: DeleteRequest;
}

/** Map of table name to keys to fetch. */
export interface BatchGetRequestMap {
  [tableName: string]: KeysAndAttributes;
}

/** Map of table name to fetched items. */
export interface BatchGetResponseMap {
  [tableName: string]: BatchResponse;
}

/** Map of table name to write requests. */
export interface BatchWriteItemRequestMap {
  [tableName: string]: WriteRequest[];
}

/** Map of table name to consumed capacity. */
export interface BatchWriteResponseMap {
  [tableName: string]: { ConsumedCapacityUnits?: number };
}

export interface BatchGetItemInput extends JsonObject {
  RequestItems: BatchGetRequestMap;
}

export interface BatchGetItemOutput extends JsonObject {
  Responses?: BatchGetResponseMap;
  UnprocessedKeys?: BatchGetRequestMap;
}

export interface BatchWriteItemInput extends JsonObject {
  RequestItems: BatchWriteItemRequestMap;
}

export interface BatchWriteItemOutput extends JsonObject {
  Responses?: BatchWriteResponseMap;
  UnprocessedItems?: BatchWriteItemRequestMap;
}

export interface CreateTableInput extends JsonObject {
  TableName: TableName;
  KeySchema: KeySchema;
  ProvisionedThroughput: ProvisionedThroughput;
}

export interface CreateTableOutput extends JsonObject {
  TableDescription?: TableDescription;
}

export interface DeleteItemInput extends JsonObject {
  TableName: TableName;
  Key: Key;
  Expected?: ExpectedAttributeMap;
  ReturnValues?: ReturnValue;
}

export interface DeleteItemOutput extends JsonObject {
  Attributes?: AttributeMap;
  ConsumedCapacityUnits?: number;
}

export interface DeleteTableInput extends JsonObject {
  TableName: TableName;
}

export interface DeleteTableOutput extends JsonObject {
  TableDescription?: TableDescription;
}

export interface DescribeTableInput extends JsonObject {
  TableName: TableName;
}

export interface DescribeTableOutput extends JsonObject {
  Table?: TableDescription;
}

export interface GetItemInput extends JsonObject {
  TableName: TableName;
  Key: Key;
  AttributesToGet?: string[];
  ConsistentRead?: boolean;
}

export interface GetItemOutput extends JsonObject {
  Item?: AttributeMap;
  ConsumedCapacityUnits?: number;
}

export interface ListTablesInput extends JsonObject {
  ExclusiveStartTableName?: TableName;
  Limit?: number;
}

export interface ListTablesOutput extends JsonObject {
  TableNames?: TableName[];
  LastEvaluatedTableName?: TableName;
}

export interface PutItemInput extends JsonObject {
  TableName: TableName;
  Item: AttributeMap;
  Expected?: ExpectedAttributeMap;
  ReturnValues?: ReturnValue;
}

export interface PutItemOutput extends JsonObject {
  Attributes?: AttributeMap;
  ConsumedCapacityUnits?: number;
}

export interface QueryInput extends JsonObject {
  TableName: TableName;
  HashKeyValue: AttributeValue;
  AttributesToGet?: string[];
  Limit?: number;
  ConsistentRead?: boolean;
  Count?: boolean;
  RangeKeyCondition?: Condition;
  ScanIndexForward?: boolean;
  ExclusiveStartKey?: Key;
}

export interface QueryOutput extends JsonObject {
  Items?: AttributeMap[];
  Count?: number;
  LastEvaluatedKey?: Key;
  ConsumedCapacityUnits?: number;
}

export interface ScanInput extends JsonObject {
  TableName: TableName;
  AttributesToGet?: string[];
  Limit?: number;
  Count?: boolean;
  ScanFilter?: { [attributeName: string]: Condition };
  ExclusiveStartKey?: Key;
}

export interface ScanOutput extends JsonObject {
  Items?: AttributeMap[];
  Count?: number;
  ScannedCount?: number;
  LastEvaluatedKey?: Key;
  ConsumedCapacityUnits?: number;
}

export interface UpdateItemInput extends JsonObject {
  TableName: TableName;
  Key: Key;
  AttributeUpdates: AttributeUpdates;
  Expected?: ExpectedAttributeMap;
  ReturnValues?: ReturnValue;
}

export interface UpdateItemOutput extends JsonObject {
  Attributes?: AttributeMap;
  ConsumedCapacityUnits?: number;
}

export interface UpdateTableInput extends JsonObject {
  TableName: TableName;
  ProvisionedThroughput: ProvisionedThroughput;
}

export interface UpdateTableOutput extends JsonObject {
  TableDescription?: TableDescription;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  {
    method: "POST",
    path: "/#X-Amz-Target=DynamoDB_20111205.BatchGetItem",
    operationId: "BatchGetItem",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=DynamoDB_20111205.BatchWriteItem",
    operationId: "BatchWriteItem",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=DynamoDB_20111205.CreateTable",
    operationId: "CreateTable",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=DynamoDB_20111205.DeleteItem",
    operationId: "DeleteItem",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=DynamoDB_20111205.DeleteTable",
    operationId: "DeleteTable",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=DynamoDB_20111205.DescribeTable",
    operationId: "DescribeTable",
  },
  { method: "POST", path: "/#X-Amz-Target=DynamoDB_20111205.GetItem", operationId: "GetItem" },
  {
    method: "POST",
    path: "/#X-Amz-Target=DynamoDB_20111205.ListTables",
    operationId: "ListTables",
  },
  { method: "POST", path: "/#X-Amz-Target=DynamoDB_20111205.PutItem", operationId: "PutItem" },
  { method: "POST", path: "/#X-Amz-Target=DynamoDB_20111205.Query", operationId: "Query" },
  { method: "POST", path: "/#X-Amz-Target=DynamoDB_20111205.Scan", operationId: "Scan" },
  {
    method: "POST",
    path: "/#X-Amz-Target=DynamoDB_20111205.UpdateItem",
    operationId: "UpdateItem",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=DynamoDB_20111205.UpdateTable",
    operationId: "UpdateTable",
  },
] as const;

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
 * Client for Amazon DynamoDB (2011-12-05).
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * exponential backoff) live in one place so each operation method stays a
 * thin, typed wrapper.
 */
export class DynamoDbClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: DynamoDbClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://dynamodb.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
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

  /** Resolves an endpoint path against the configured base URL, locked to its origin. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async request<T>(
    operationId: string,
    path: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = JSON.stringify(body);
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
          return parsed as T;
        }
        const code = errorCode(parsed, response.status);
        const retryable = RETRYABLE_STATUS.has(response.status) || RETRYABLE_CODES.has(code);
        if (retryable && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new DynamoDbApiError(
          `HTTP ${response.status} ${code} for ${operationId}`,
          response.status,
          parsed,
          code
        );
      } catch (error) {
        lastError = error;
        if (error instanceof DynamoDbApiError) {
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

  /** Retrieves attributes for multiple items from multiple tables by primary key. */
  batchGetItem(body: BatchGetItemInput, options?: RequestOptions): Promise<BatchGetItemOutput> {
    return this.request<BatchGetItemOutput>(
      "BatchGetItem",
      "/#X-Amz-Target=DynamoDB_20111205.BatchGetItem",
      body,
      options
    );
  }

  /** Executes a batch of put and delete requests across many tables. */
  batchWriteItem(
    body: BatchWriteItemInput,
    options?: RequestOptions
  ): Promise<BatchWriteItemOutput> {
    return this.request<BatchWriteItemOutput>(
      "BatchWriteItem",
      "/#X-Amz-Target=DynamoDB_20111205.BatchWriteItem",
      body,
      options
    );
  }

  /** Adds a new table to the account with the given key schema and throughput. */
  createTable(body: CreateTableInput, options?: RequestOptions): Promise<CreateTableOutput> {
    return this.request<CreateTableOutput>(
      "CreateTable",
      "/#X-Amz-Target=DynamoDB_20111205.CreateTable",
      body,
      options
    );
  }

  /** Deletes a single item in a table by primary key. */
  deleteItem(body: DeleteItemInput, options?: RequestOptions): Promise<DeleteItemOutput> {
    return this.request<DeleteItemOutput>(
      "DeleteItem",
      "/#X-Amz-Target=DynamoDB_20111205.DeleteItem",
      body,
      options
    );
  }

  /** Deletes a table and all of its items. */
  deleteTable(body: DeleteTableInput, options?: RequestOptions): Promise<DeleteTableOutput> {
    return this.request<DeleteTableOutput>(
      "DeleteTable",
      "/#X-Amz-Target=DynamoDB_20111205.DeleteTable",
      body,
      options
    );
  }

  /** Retrieves table status, key schema and creation time. */
  describeTable(
    body: DescribeTableInput,
    options?: RequestOptions
  ): Promise<DescribeTableOutput> {
    return this.request<DescribeTableOutput>(
      "DescribeTable",
      "/#X-Amz-Target=DynamoDB_20111205.DescribeTable",
      body,
      options
    );
  }

  /** Retrieves attributes for the item matching the primary key. */
  getItem(body: GetItemInput, options?: RequestOptions): Promise<GetItemOutput> {
    return this.request<GetItemOutput>(
      "GetItem",
      "/#X-Amz-Target=DynamoDB_20111205.GetItem",
      body,
      options
    );
  }

  /** Lists table names owned by the caller in the region, paginated. */
  listTables(body: ListTablesInput = {}, options?: RequestOptions): Promise<ListTablesOutput> {
    const path = appendQuery("/#X-Amz-Target=DynamoDB_20111205.ListTables", {
      Limit: body.Limit,
      ExclusiveStartTableName: body.ExclusiveStartTableName,
    });
    return this.request<ListTablesOutput>("ListTables", path, body, options);
  }

  /** Creates a new item or replaces an existing one entirely. */
  putItem(body: PutItemInput, options?: RequestOptions): Promise<PutItemOutput> {
    return this.request<PutItemOutput>(
      "PutItem",
      "/#X-Amz-Target=DynamoDB_20111205.PutItem",
      body,
      options
    );
  }

  /** Reads items by composite primary key, optionally narrowing by range key. */
  query(body: QueryInput, options?: RequestOptions): Promise<QueryOutput> {
    const path = appendQuery("/#X-Amz-Target=DynamoDB_20111205.Query", {
      Limit: body.Limit,
      ExclusiveStartKey: body.ExclusiveStartKey === undefined ? undefined : "page",
    });
    return this.request<QueryOutput>("Query", path, body, options);
  }

  /** Performs a full table scan, optionally filtered. */
  scan(body: ScanInput, options?: RequestOptions): Promise<ScanOutput> {
    const path = appendQuery("/#X-Amz-Target=DynamoDB_20111205.Scan", {
      Limit: body.Limit,
      ExclusiveStartKey: body.ExclusiveStartKey === undefined ? undefined : "page",
    });
    return this.request<ScanOutput>("Scan", path, body, options);
  }

  /** Edits an existing item's attributes, optionally conditionally. */
  updateItem(body: UpdateItemInput, options?: RequestOptions): Promise<UpdateItemOutput> {
    return this.request<UpdateItemOutput>(
      "UpdateItem",
      "/#X-Amz-Target=DynamoDB_20111205.UpdateItem",
      body,
      options
    );
  }

  /** Updates the provisioned throughput for a table. */
  updateTable(body: UpdateTableInput, options?: RequestOptions): Promise<UpdateTableOutput> {
    return this.request<UpdateTableOutput>(
      "UpdateTable",
      "/#X-Amz-Target=DynamoDB_20111205.UpdateTable",
      body,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: DynamoDbClientConfig = {}): DynamoDbClient {
  return new DynamoDbClient(config);
}
