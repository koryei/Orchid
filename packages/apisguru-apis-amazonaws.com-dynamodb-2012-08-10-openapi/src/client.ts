/**
 * Zero-dependency TypeScript SDK for Amazon DynamoDB (API version 2012-08-10).
 *
 * Every operation is a JSON POST to the service root whose `X-Amz-Target`
 * header selects the DynamoDB action, exactly as described by the OpenAPI
 * document. Only Web Standards are used: fetch, URL, URLSearchParams, Headers
 * and AbortController.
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

export const API_VERSION = "2012-08-10";
export const TARGET_PREFIX = "DynamoDB_20120810";
export const TARGET_PATH = `/#X-Amz-Target=${TARGET_PREFIX}.`;
export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://dynamodb.${DEFAULT_REGION}.amazonaws.com`;

/** Every DynamoDB action described by the OpenAPI document. */
export const OPERATION_IDS = [
  "BatchExecuteStatement",
  "BatchGetItem",
  "BatchWriteItem",
  "CreateBackup",
  "CreateGlobalTable",
  "CreateTable",
  "DeleteBackup",
  "DeleteItem",
  "DeleteTable",
  "DescribeBackup",
  "DescribeContinuousBackups",
  "DescribeContributorInsights",
  "DescribeEndpoints",
  "DescribeExport",
  "DescribeGlobalTable",
  "DescribeGlobalTableSettings",
  "DescribeImport",
  "DescribeKinesisStreamingDestination",
  "DescribeLimits",
  "DescribeTable",
  "DescribeTableReplicaAutoScaling",
  "DescribeTimeToLive",
  "DisableKinesisStreamingDestination",
  "EnableKinesisStreamingDestination",
  "ExecuteStatement",
  "ExecuteTransaction",
  "ExportTableToPointInTime",
  "GetItem",
  "ImportTable",
  "ListBackups",
  "ListContributorInsights",
  "ListExports",
  "ListGlobalTables",
  "ListImports",
  "ListTables",
  "ListTagsOfResource",
  "PutItem",
  "Query",
  "RestoreTableFromBackup",
  "RestoreTableToPointInTime",
  "Scan",
  "TagResource",
  "TransactGetItems",
  "TransactWriteItems",
  "UntagResource",
  "UpdateContinuousBackups",
  "UpdateContributorInsights",
  "UpdateGlobalTable",
  "UpdateGlobalTableSettings",
  "UpdateItem",
  "UpdateTable",
  "UpdateTableReplicaAutoScaling",
  "UpdateTimeToLive",
] as const;

/** Name of any DynamoDB operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: `${TARGET_PATH}${operationId}`,
  operationId,
}));

/** Name of a DynamoDB table: 3-255 chars of `a-zA-Z0-9_.-`. */
export type TableName = string;

/** DynamoDB attribute value union. */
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

/** Primary key attributes of an item. */
export interface Key {
  [attributeName: string]: AttributeValue;
}

/** Capacity consumed by an operation. */
export interface ConsumedCapacity {
  TableName?: string;
  CapacityUnits?: number;
  ReadCapacityUnits?: number;
  WriteCapacityUnits?: number;
}

/** Item collection size metrics for a table with local secondary indexes. */
export interface ItemCollectionMetrics {
  ItemCollectionKey?: AttributeMap;
  SizeEstimateRangeGB?: number[];
}

/** Description of a table returned by create/describe/update/delete. */
export interface TableDescription {
  TableName?: string;
  TableStatus?: string;
  ItemCount?: number;
  TableSizeBytes?: number;
  CreationDateTime?: string | number;
  KeySchema?: AttributeMap;
  ProvisionedThroughput?: JsonObject;
}

/** Description of a backup returned by the backup operations. */
export interface BackupDescription {
  BackupArn?: string;
  BackupName?: string;
  BackupStatus?: string;
  BackupSizeBytes?: number;
}

/** One resource tag. */
export interface Tag {
  Key: string;
  Value: string;
}

const RETRYABLE_STATUS = new Set([429, 480, 482, 483, 500, 502, 503, 504]);
const RETRYABLE_CODES = new Set([
  "ProvisionedThroughputExceededException",
  "RequestLimitExceeded",
  "InternalServerError",
  "ThrottlingException",
  "ServiceUnavailable",
  "TransactionInProgressException",
]);

/** Query parameters documented per operation, forwarded from the request body. */
const QUERY_PARAMS: Record<string, string[]> = {
  BatchGetItem: ["RequestItems"],
  ListContributorInsights: ["MaxResults", "NextToken"],
  ListExports: ["MaxResults", "NextToken"],
  ListImports: ["PageSize", "NextToken"],
  ListTables: ["Limit", "ExclusiveStartTableName"],
  Query: ["Limit", "ExclusiveStartKey"],
  Scan: ["Limit", "ExclusiveStartKey"],
};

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

function queryValue(value: unknown): string | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return JSON.stringify(value);
}

function pickQuery(operationId: string, body: unknown): Record<string, string | undefined> {
  const names = QUERY_PARAMS[operationId];
  if (names === undefined) {
    return {};
  }
  const record =
    body !== null && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const out: Record<string, string | undefined> = {};
  for (const name of names) {
    out[name] = queryValue(record[name]);
  }
  return out;
}

/**
 * Client for Amazon DynamoDB (2012-08-10).
 *
 * URL origin locking, timeouts, abort signals and retry with exponential
 * backoff live in {@link DynamoDbClient.call} so each operation method stays a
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

  /** Resolves an operation path against the configured base URL, locked to its origin. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Invokes any DynamoDB action by its operation id. */
  async call<T = JsonObject>(
    operationId: string,
    body: unknown = {},
    options?: RequestOptions
  ): Promise<T> {
    const path = appendQuery(`${TARGET_PATH}${operationId}`, pickQuery(operationId, body));
    const url = this.buildUrl(path);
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

  /** Runs a batch of PartiQL statements (all reads or all writes). */
  batchExecuteStatement(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("BatchExecuteStatement", body, options);
  }

  /** Retrieves attributes for multiple items from multiple tables by primary key. */
  batchGetItem(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("BatchGetItem", body, options);
  }

  /** Executes a batch of put and delete requests across many tables. */
  batchWriteItem(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("BatchWriteItem", body, options);
  }

  /** Creates an on-demand backup of a table. */
  createBackup(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateBackup", body, options);
  }

  /** Creates a global table from an existing table. */
  createGlobalTable(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateGlobalTable", body, options);
  }

  /** Adds a new table to the account. */
  createTable(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateTable", body, options);
  }

  /** Deletes an existing backup of a table. */
  deleteBackup(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteBackup", body, options);
  }

  /** Deletes a single item in a table by primary key. */
  deleteItem(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteItem", body, options);
  }

  /** Deletes a table and all of its items. */
  deleteTable(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteTable", body, options);
  }

  /** Describes an existing backup of a table. */
  describeBackup(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeBackup", body, options);
  }

  /** Checks continuous backups and point in time recovery status on a table. */
  describeContinuousBackups(
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("DescribeContinuousBackups", body, options);
  }

  /** Returns contributor insights information for a table or index. */
  describeContributorInsights(
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("DescribeContributorInsights", body, options);
  }

  /** Returns the regional endpoint information. */
  describeEndpoints(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeEndpoints", body, options);
  }

  /** Describes an existing table export. */
  describeExport(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeExport", body, options);
  }

  /** Returns information about the specified global table. */
  describeGlobalTable(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeGlobalTable", body, options);
  }

  /** Describes Region-specific settings for a global table. */
  describeGlobalTableSettings(
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("DescribeGlobalTableSettings", body, options);
  }

  /** Represents the properties of an import. */
  describeImport(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeImport", body, options);
  }

  /** Returns the status of Kinesis streaming to a table. */
  describeKinesisStreamingDestination(
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("DescribeKinesisStreamingDestination", body, options);
  }

  /** Returns provisioned-capacity quotas for the account and a table. */
  describeLimits(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeLimits", body, options);
  }

  /** Returns information about the table, including its current status. */
  describeTable(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeTable", body, options);
  }

  /** Describes auto scaling settings across replicas of a global table. */
  describeTableReplicaAutoScaling(
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("DescribeTableReplicaAutoScaling", body, options);
  }

  /** Gives a description of the Time to Live status on the specified table. */
  describeTimeToLive(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeTimeToLive", body, options);
  }

  /** Stops replication from a table to a Kinesis data stream. */
  disableKinesisStreamingDestination(
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("DisableKinesisStreamingDestination", body, options);
  }

  /** Starts table data replication to a Kinesis data stream. */
  enableKinesisStreamingDestination(
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("EnableKinesisStreamingDestination", body, options);
  }

  /** Performs reads and singleton writes on data stored in DynamoDB using PartiQL. */
  executeStatement(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ExecuteStatement", body, options);
  }

  /** Performs transactional reads or writes on data stored in DynamoDB using PartiQL. */
  executeTransaction(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ExecuteTransaction", body, options);
  }

  /** Exports table data to an S3 bucket. */
  exportTableToPointInTime(
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("ExportTableToPointInTime", body, options);
  }

  /** Returns a set of attributes for the item with the given primary key. */
  getItem(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("GetItem", body, options);
  }

  /** Imports table data from an S3 bucket. */
  importTable(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ImportTable", body, options);
  }

  /** Lists backups associated with the account, optionally for one table. */
  listBackups(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ListBackups", body, options);
  }

  /** Lists contributor insights summaries for a table and its indexes. */
  listContributorInsights(
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("ListContributorInsights", body, options);
  }

  /** Lists completed exports within the past 90 days. */
  listExports(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ListExports", body, options);
  }

  /** Lists all global tables that have a replica in the specified Region. */
  listGlobalTables(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ListGlobalTables", body, options);
  }

  /** Lists completed imports within the past 90 days. */
  listImports(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ListImports", body, options);
  }

  /** Returns a paginated array of table names for the account and endpoint. */
  listTables(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ListTables", body, options);
  }

  /** Lists all tags on a DynamoDB resource. */
  listTagsOfResource(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ListTagsOfResource", body, options);
  }

  /** Creates a new item, or replaces an old item with a new one. */
  putItem(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("PutItem", body, options);
  }

  /** Finds items by partition key and optional sort key conditions. */
  query(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("Query", body, options);
  }

  /** Creates a new table from an existing backup. */
  restoreTableFromBackup(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("RestoreTableFromBackup", body, options);
  }

  /** Restores a table to a point in time within the recovery window. */
  restoreTableToPointInTime(
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("RestoreTableToPointInTime", body, options);
  }

  /** Returns one or more items and item attributes by scanning a table or index. */
  scan(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("Scan", body, options);
  }

  /** Associates a set of tags with a DynamoDB resource. */
  tagResource(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("TagResource", body, options);
  }

  /** Atomically retrieves multiple items from one or more tables. */
  transactGetItems(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("TransactGetItems", body, options);
  }

  /** Atomically groups up to 100 write action requests. */
  transactWriteItems(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("TransactWriteItems", body, options);
  }

  /** Removes the association of tags from a DynamoDB resource. */
  untagResource(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UntagResource", body, options);
  }

  /** Enables or disables point in time recovery for a table. */
  updateContinuousBackups(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateContinuousBackups", body, options);
  }

  /** Updates contributor insights status for a table or index. */
  updateContributorInsights(
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("UpdateContributorInsights", body, options);
  }

  /** Adds or removes replicas in the specified global table. */
  updateGlobalTable(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateGlobalTable", body, options);
  }

  /** Updates settings for a global table. */
  updateGlobalTableSettings(
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("UpdateGlobalTableSettings", body, options);
  }

  /** Edits an existing item's attributes, or adds a new item. */
  updateItem(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateItem", body, options);
  }

  /** Modifies the provisioned throughput, indexes or streams of a table. */
  updateTable(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateTable", body, options);
  }

  /** Updates auto scaling settings on global table replicas at once. */
  updateTableReplicaAutoScaling(
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("UpdateTableReplicaAutoScaling", body, options);
  }

  /** Enables or disables Time to Live for a table. */
  updateTimeToLive(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateTimeToLive", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: DynamoDbClientConfig = {}): DynamoDbClient {
  return new DynamoDbClient(config);
}
