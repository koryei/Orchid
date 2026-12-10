/**
 * Zero-dependency TypeScript SDK for Amazon Keyspaces (2022-02-10).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a JSON POST whose path selects the
 * operation, matching the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-keyspaces-2022-02-10-openapi.json`.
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

/** Configuration for {@link KeyspacesClient}. */
export interface KeyspacesClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class KeyspacesApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "KeyspacesApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://cassandra.${DEFAULT_REGION}.amazonaws.com`;
export const SERVICE_TARGET_PREFIX = "KeyspacesService";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Amazon Resource Name of a keyspace or table. */
export type ARN = string;
/** Name of a keyspace. */
export type KeyspaceName = string;
/** Name of a table. */
export type TableName = string;
/** Opaque pagination token. */
export type NextToken = string;
/** Maximum number of results in one page. */
export type MaxResults = number;
/** ISO-8601 timestamp. */
export type Timestamp = string;
/** Read/write throughput mode of a table. */
export type ThroughputMode = "PAY_PER_REQUEST" | "PROVISIONED";
/** Status of a table. */
export type TableStatus =
  | "ACTIVE"
  | "CREATING"
  | "UPDATING"
  | "DELETING"
  | "DELETED"
  | "RESTORING"
  | "INACCESSIBLE_ENCRYPTION_CREDENTIALS";
/** Point-in-time recovery status. */
export type PointInTimeRecoveryStatus = "ENABLED" | "DISABLED";
/** Encryption key ownership type. */
export type EncryptionType = "CUSTOMER_MANAGED_KMS_KEY" | "AWS_OWNED_KMS_KEY";
/** Replication strategy of a keyspace. */
export type ReplicationStrategy = "SINGLE_REGION" | "MULTI_REGION";

/** A key/value tag attached to an Amazon Keyspaces resource. */
export interface Tag {
  key: string;
  value: string;
}

/** A column with its CQL data type. */
export interface ColumnDefinition {
  name: string;
  type: string;
}

/** A partition key column. */
export interface PartitionKey {
  name: string;
}

/** A clustering key column with its sort order. */
export interface ClusteringKey {
  name: string;
  orderBy: "ASC" | "DESC";
}

/** A static column. */
export interface StaticColumn {
  name: string;
}

/** Schema of a table. */
export interface SchemaDefinition {
  allColumns: ColumnDefinition[];
  partitionKeys: PartitionKey[];
  clusteringKeys?: ClusteringKey[];
  staticColumns?: StaticColumn[];
}

/** Read/write capacity settings of a table. */
export interface CapacitySpecification {
  throughputMode: ThroughputMode;
  readCapacityUnits?: number;
  writeCapacityUnits?: number;
}

/** Capacity summary returned by GetTable. */
export interface CapacitySpecificationSummary extends CapacitySpecification {
  lastUpdateToPayPerRequestTimestamp?: Timestamp;
}

/** Encryption settings of a table. */
export interface EncryptionSpecification {
  type: EncryptionType;
  kmsKeyIdentifier?: string;
}

/** Point-in-time recovery settings. */
export interface PointInTimeRecovery {
  status: PointInTimeRecoveryStatus;
}

/** Point-in-time recovery summary returned by GetTable. */
export interface PointInTimeRecoverySummary extends PointInTimeRecovery {
  earliestRestorableTimestamp?: Timestamp;
}

/** Time to live settings of a table. */
export interface TimeToLive {
  status: "ENABLED";
}

/** Client-side timestamp settings of a table. */
export interface ClientSideTimestamps {
  status: "ENABLED";
}

/** Replication specification of a keyspace. */
export interface ReplicationSpecification {
  replicationStrategy: ReplicationStrategy;
  regionList?: string[];
}

/** Optional comment describing a table. */
export interface Comment {
  message: string;
}

/** Summary of a keyspace. */
export interface KeyspaceSummary {
  keyspaceName: KeyspaceName;
  resourceArn: ARN;
  replicationStrategy: ReplicationStrategy;
  replicationRegions?: string[];
}

/** Summary of a table. */
export interface TableSummary {
  keyspaceName: KeyspaceName;
  tableName: TableName;
  resourceArn: ARN;
}

export interface CreateKeyspaceRequest extends JsonObject {
  keyspaceName: KeyspaceName;
  tags?: Tag[];
  replicationSpecification?: ReplicationSpecification;
}

export interface CreateKeyspaceResponse extends JsonObject {
  resourceArn: ARN;
}

export interface CreateTableRequest extends JsonObject {
  keyspaceName: KeyspaceName;
  tableName: TableName;
  schemaDefinition: SchemaDefinition;
  comment?: Comment;
  capacitySpecification?: CapacitySpecification;
  encryptionSpecification?: EncryptionSpecification;
  pointInTimeRecovery?: PointInTimeRecovery;
  ttl?: TimeToLive;
  defaultTimeToLive?: number;
  tags?: Tag[];
  clientSideTimestamps?: ClientSideTimestamps;
}

export interface CreateTableResponse extends JsonObject {
  resourceArn: ARN;
}

export interface DeleteKeyspaceRequest extends JsonObject {
  keyspaceName: KeyspaceName;
}

export type DeleteKeyspaceResponse = JsonObject;

export interface DeleteTableRequest extends JsonObject {
  keyspaceName: KeyspaceName;
  tableName: TableName;
}

export type DeleteTableResponse = JsonObject;

export interface GetKeyspaceRequest extends JsonObject {
  keyspaceName: KeyspaceName;
}

export interface GetKeyspaceResponse extends JsonObject {
  keyspaceName: KeyspaceName;
  resourceArn: ARN;
  replicationStrategy: ReplicationStrategy;
  replicationRegions?: string[];
}

export interface GetTableRequest extends JsonObject {
  keyspaceName: KeyspaceName;
  tableName: TableName;
}

export interface GetTableResponse extends JsonObject {
  keyspaceName: KeyspaceName;
  tableName: TableName;
  resourceArn: ARN;
  creationTimestamp?: Timestamp;
  status?: TableStatus;
  schemaDefinition?: SchemaDefinition;
  capacitySpecification?: CapacitySpecificationSummary;
  encryptionSpecification?: EncryptionSpecification;
  pointInTimeRecovery?: PointInTimeRecoverySummary;
  ttl?: TimeToLive;
  defaultTimeToLive?: number;
  comment?: Comment;
  clientSideTimestamps?: ClientSideTimestamps;
}

export interface ListKeyspacesRequest extends JsonObject {
  nextToken?: NextToken;
  maxResults?: MaxResults;
}

export interface ListKeyspacesResponse extends JsonObject {
  nextToken?: NextToken;
  keyspaces: KeyspaceSummary[];
}

export interface ListTablesRequest extends JsonObject {
  keyspaceName: KeyspaceName;
  nextToken?: NextToken;
  maxResults?: MaxResults;
}

export interface ListTablesResponse extends JsonObject {
  nextToken?: NextToken;
  tables?: TableSummary[];
}

export interface ListTagsForResourceRequest extends JsonObject {
  resourceArn: ARN;
  nextToken?: NextToken;
  maxResults?: MaxResults;
}

export interface ListTagsForResourceResponse extends JsonObject {
  nextToken?: NextToken;
  tags?: Tag[];
}

export interface RestoreTableRequest extends JsonObject {
  sourceKeyspaceName: KeyspaceName;
  sourceTableName: TableName;
  targetKeyspaceName: KeyspaceName;
  targetTableName: TableName;
  restoreTimestamp?: Timestamp;
  capacitySpecificationOverride?: CapacitySpecification;
  encryptionSpecificationOverride?: EncryptionSpecification;
  pointInTimeRecoveryOverride?: PointInTimeRecovery;
  tagsOverride?: Tag[];
}

export interface RestoreTableResponse extends JsonObject {
  restoredTableARN: ARN;
}

export interface TagResourceRequest extends JsonObject {
  resourceArn: ARN;
  tags: Tag[];
}

export type TagResourceResponse = JsonObject;

export interface UntagResourceRequest extends JsonObject {
  resourceArn: ARN;
  tags: Tag[];
}

export type UntagResourceResponse = JsonObject;

export interface UpdateTableRequest extends JsonObject {
  keyspaceName: KeyspaceName;
  tableName: TableName;
  addColumns?: ColumnDefinition[];
  capacitySpecification?: CapacitySpecification;
  encryptionSpecification?: EncryptionSpecification;
  pointInTimeRecovery?: PointInTimeRecovery;
  ttl?: TimeToLive;
  defaultTimeToLive?: number;
  clientSideTimestamps?: ClientSideTimestamps;
}

export interface UpdateTableResponse extends JsonObject {
  resourceArn: ARN;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  {
    method: "POST",
    path: "/#X-Amz-Target=KeyspacesService.CreateKeyspace",
    operationId: "CreateKeyspace",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=KeyspacesService.CreateTable",
    operationId: "CreateTable",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=KeyspacesService.DeleteKeyspace",
    operationId: "DeleteKeyspace",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=KeyspacesService.DeleteTable",
    operationId: "DeleteTable",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=KeyspacesService.GetKeyspace",
    operationId: "GetKeyspace",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=KeyspacesService.GetTable",
    operationId: "GetTable",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=KeyspacesService.ListKeyspaces",
    operationId: "ListKeyspaces",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=KeyspacesService.ListTables",
    operationId: "ListTables",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=KeyspacesService.ListTagsForResource",
    operationId: "ListTagsForResource",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=KeyspacesService.RestoreTable",
    operationId: "RestoreTable",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=KeyspacesService.TagResource",
    operationId: "TagResource",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=KeyspacesService.UntagResource",
    operationId: "UntagResource",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=KeyspacesService.UpdateTable",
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
 * Client for the Amazon Keyspaces DDL API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class KeyspacesClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: KeyspacesClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://cassandra.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/json",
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
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new KeyspacesApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof KeyspacesApiError) {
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

  /** Adds a new keyspace to the account. */
  createKeyspace(
    body: CreateKeyspaceRequest,
    options?: RequestOptions
  ): Promise<CreateKeyspaceResponse> {
    return this.request<CreateKeyspaceResponse>(
      "CreateKeyspace",
      "/#X-Amz-Target=KeyspacesService.CreateKeyspace",
      body,
      options
    );
  }

  /** Adds a new table to the specified keyspace. */
  createTable(body: CreateTableRequest, options?: RequestOptions): Promise<CreateTableResponse> {
    return this.request<CreateTableResponse>(
      "CreateTable",
      "/#X-Amz-Target=KeyspacesService.CreateTable",
      body,
      options
    );
  }

  /** Deletes a keyspace and all of its tables. */
  deleteKeyspace(
    body: DeleteKeyspaceRequest,
    options?: RequestOptions
  ): Promise<DeleteKeyspaceResponse> {
    return this.request<DeleteKeyspaceResponse>(
      "DeleteKeyspace",
      "/#X-Amz-Target=KeyspacesService.DeleteKeyspace",
      body,
      options
    );
  }

  /** Deletes a table and all of its data. */
  deleteTable(body: DeleteTableRequest, options?: RequestOptions): Promise<DeleteTableResponse> {
    return this.request<DeleteTableResponse>(
      "DeleteTable",
      "/#X-Amz-Target=KeyspacesService.DeleteTable",
      body,
      options
    );
  }

  /** Returns the name and ARN of the specified keyspace. */
  getKeyspace(body: GetKeyspaceRequest, options?: RequestOptions): Promise<GetKeyspaceResponse> {
    return this.request<GetKeyspaceResponse>(
      "GetKeyspace",
      "/#X-Amz-Target=KeyspacesService.GetKeyspace",
      body,
      options
    );
  }

  /** Returns information about a table, including status and settings. */
  getTable(body: GetTableRequest, options?: RequestOptions): Promise<GetTableResponse> {
    return this.request<GetTableResponse>(
      "GetTable",
      "/#X-Amz-Target=KeyspacesService.GetTable",
      body,
      options
    );
  }

  /** Returns a list of keyspaces. */
  listKeyspaces(
    body: ListKeyspacesRequest = {},
    options?: RequestOptions
  ): Promise<ListKeyspacesResponse> {
    const path = appendQuery("/#X-Amz-Target=KeyspacesService.ListKeyspaces", {
      maxResults: body.maxResults,
      nextToken: body.nextToken,
    });
    return this.request<ListKeyspacesResponse>("ListKeyspaces", path, body, options);
  }

  /** Returns a list of tables for a specified keyspace. */
  listTables(body: ListTablesRequest, options?: RequestOptions): Promise<ListTablesResponse> {
    const path = appendQuery("/#X-Amz-Target=KeyspacesService.ListTables", {
      maxResults: body.maxResults,
      nextToken: body.nextToken,
    });
    return this.request<ListTablesResponse>("ListTables", path, body, options);
  }

  /** Returns all tags associated with the specified resource. */
  listTagsForResource(
    body: ListTagsForResourceRequest,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    const path = appendQuery("/#X-Amz-Target=KeyspacesService.ListTagsForResource", {
      maxResults: body.maxResults,
      nextToken: body.nextToken,
    });
    return this.request<ListTagsForResourceResponse>(
      "ListTagsForResource",
      path,
      body,
      options
    );
  }

  /** Restores a table to a point in time into a new table. */
  restoreTable(
    body: RestoreTableRequest,
    options?: RequestOptions
  ): Promise<RestoreTableResponse> {
    return this.request<RestoreTableResponse>(
      "RestoreTable",
      "/#X-Amz-Target=KeyspacesService.RestoreTable",
      body,
      options
    );
  }

  /** Associates a set of tags with an Amazon Keyspaces resource. */
  tagResource(body: TagResourceRequest, options?: RequestOptions): Promise<TagResourceResponse> {
    return this.request<TagResourceResponse>(
      "TagResource",
      "/#X-Amz-Target=KeyspacesService.TagResource",
      body,
      options
    );
  }

  /** Removes the association of tags from an Amazon Keyspaces resource. */
  untagResource(
    body: UntagResourceRequest,
    options?: RequestOptions
  ): Promise<UntagResourceResponse> {
    return this.request<UntagResourceResponse>(
      "UntagResource",
      "/#X-Amz-Target=KeyspacesService.UntagResource",
      body,
      options
    );
  }

  /** Adds columns to a table or updates one of its settings. */
  updateTable(body: UpdateTableRequest, options?: RequestOptions): Promise<UpdateTableResponse> {
    return this.request<UpdateTableResponse>(
      "UpdateTable",
      "/#X-Amz-Target=KeyspacesService.UpdateTable",
      body,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: KeyspacesClientConfig = {}): KeyspacesClient {
  return new KeyspacesClient(config);
}
