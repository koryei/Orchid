/**
 * Zero-dependency TypeScript SDK for the Amazon Redshift Data API
 * (2019-12-20).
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

/** Configuration for {@link RedshiftDataClient}. */
export interface RedshiftDataClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class RedshiftDataApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "RedshiftDataApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://redshift-data.${DEFAULT_REGION}.amazonaws.com`;
export const SERVICE_TARGET_PREFIX = "RedshiftData";
export const CONTENT_TYPE = "application/x-amz-json-1.1";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Region endpoint suffix used by the commercial and GovCloud partitions. */
export type Region = string;
/** Cluster identifier, e.g. `my-cluster`. */
export type Location = string;
/** Generic string member. */
export type String_ = string;
/** Name or ARN of a Secrets Manager secret. */
export type SecretArn = string;
/** Universally unique statement identifier, optionally suffixed with `:N`. */
export type StatementId = string;
/** SQL statement text. */
export type StatementString = string;
/** Name given to a SQL statement. */
export type StatementNameString = string;
/** Serverless workgroup name or ARN. */
export type WorkgroupNameString = string;
/** Case-sensitive idempotency token. */
export type ClientToken = string;
/** ISO-8601 timestamp. */
export type Timestamp = string;
/** Maximum number of entries returned by one page. */
export type PageSize = number;
/** Maximum number of statements returned by one page. */
export type ListStatementsLimit = number;
/** 64-bit integer member. */
export type Long = number;
/** Name of a SQL parameter. */
export type ParameterName = string;
/** Value of a SQL parameter. */
export type ParameterValue = string;

/** Lifecycle status of a SQL statement. */
export type StatusString =
  | "SUBMITTED"
  | "PICKED"
  | "STARTED"
  | "FINISHED"
  | "ABORTED"
  | "FAILED"
  | "ALL";

/** Lifecycle status of a sub-statement. */
export type StatementStatusString =
  | "SUBMITTED"
  | "PICKED"
  | "STARTED"
  | "FINISHED"
  | "ABORTED"
  | "FAILED";

/** One named parameter bound into a SQL statement. */
export interface SqlParameter {
  name: ParameterName;
  value: ParameterValue;
}

/** List of SQL parameters; at least one entry is required. */
export type SqlParametersList = SqlParameter[];

/** One or more SQL statements executed as a single transaction. */
export type SqlList = StatementString[];

/** A single data value inside a result row. */
export interface Field {
  blobValue?: string;
  booleanValue?: boolean;
  doubleValue?: number;
  isNull?: boolean;
  longValue?: number;
  stringValue?: string;
}

/** One result row: an ordered list of fields. */
export type FieldList = Field[];

/** Every result row returned by GetStatementResult. */
export type SqlRecords = FieldList[];

/** Metadata describing one column of a result set. */
export interface ColumnMetadata {
  columnDefault?: string;
  isCaseSensitive?: boolean;
  isCurrency?: boolean;
  isSigned?: boolean;
  label?: string;
  length?: number;
  name?: string;
  nullable?: number;
  precision?: number;
  scale?: number;
  schemaName?: string;
  tableName?: string;
  typeName?: string;
}

/** Metadata of every column of a result set. */
export type ColumnMetadataList = ColumnMetadata[];

/** One column of a described table. */
export type ColumnList = ColumnMetadata[];

/** Names of databases. */
export type DatabaseList = string[];

/** Names of schemas. */
export type SchemaList = string[];

/** One table entry returned by ListTables. */
export interface TableMember {
  name?: string;
  schema?: string;
  type?: string;
}

/** Tables that match the request pattern. */
export type TableList = TableMember[];

/** Metadata of one sub-statement of a batch run. */
export interface SubStatementData {
  Id: StatementId;
  CreatedAt?: Timestamp;
  Duration?: Long;
  Error?: string;
  HasResultSet?: boolean;
  QueryString?: StatementString;
  RedshiftQueryId?: Long;
  ResultRows?: Long;
  ResultSize?: Long;
  Status?: StatementStatusString;
  UpdatedAt?: Timestamp;
}

/** Sub-statements of a batch run. */
export type SubStatementList = SubStatementData[];

/** Metadata of one SQL statement returned by ListStatements. */
export interface StatementData {
  Id: StatementId;
  CreatedAt?: Timestamp;
  IsBatchStatement?: boolean;
  QueryParameters?: SqlParametersList;
  QueryString?: StatementString;
  QueryStrings?: StatementString[];
  SecretArn?: SecretArn;
  StatementName?: StatementNameString;
  Status?: StatusString;
  UpdatedAt?: Timestamp;
}

/** SQL statements returned by ListStatements. */
export type StatementList = StatementData[];

export interface BatchExecuteStatementInput extends JsonObject {
  Database: string;
  Sqls: SqlList;
  ClientToken?: ClientToken;
  ClusterIdentifier?: Location;
  DbUser?: string;
  SecretArn?: SecretArn;
  StatementName?: StatementNameString;
  WithEvent?: boolean;
  WorkgroupName?: WorkgroupNameString;
}

export interface BatchExecuteStatementOutput extends JsonObject {
  ClusterIdentifier?: Location;
  CreatedAt?: Timestamp;
  Database?: string;
  DbUser?: string;
  Id?: StatementId;
  SecretArn?: SecretArn;
  WorkgroupName?: WorkgroupNameString;
}

export interface CancelStatementRequest extends JsonObject {
  Id: StatementId;
}

export interface CancelStatementResponse extends JsonObject {
  Status?: boolean;
}

export interface DescribeStatementRequest extends JsonObject {
  Id: StatementId;
}

export interface DescribeStatementResponse extends JsonObject {
  Id: StatementId;
  ClusterIdentifier?: string;
  CreatedAt?: Timestamp;
  Database?: string;
  DbUser?: string;
  Duration?: Long;
  Error?: string;
  HasResultSet?: boolean;
  QueryParameters?: SqlParametersList;
  QueryString?: StatementString;
  RedshiftPid?: Long;
  RedshiftQueryId?: Long;
  ResultRows?: Long;
  ResultSize?: Long;
  SecretArn?: SecretArn;
  Status?: StatusString;
  SubStatements?: SubStatementList;
  UpdatedAt?: Timestamp;
  WorkgroupName?: WorkgroupNameString;
}

export interface DescribeTableRequest extends JsonObject {
  Database: string;
  ClusterIdentifier?: Location;
  ConnectedDatabase?: string;
  DbUser?: string;
  MaxResults?: PageSize;
  NextToken?: string;
  Schema?: string;
  SecretArn?: SecretArn;
  Table?: string;
  WorkgroupName?: WorkgroupNameString;
}

export interface DescribeTableResponse extends JsonObject {
  ColumnList?: ColumnList;
  NextToken?: string;
  TableName?: string;
}

export interface ExecuteStatementInput extends JsonObject {
  Database: string;
  Sql: StatementString;
  ClientToken?: ClientToken;
  ClusterIdentifier?: Location;
  DbUser?: string;
  Parameters?: SqlParametersList;
  SecretArn?: SecretArn;
  StatementName?: StatementNameString;
  WithEvent?: boolean;
  WorkgroupName?: WorkgroupNameString;
}

export interface ExecuteStatementOutput extends JsonObject {
  ClusterIdentifier?: Location;
  CreatedAt?: Timestamp;
  Database?: string;
  DbUser?: string;
  Id?: StatementId;
  SecretArn?: SecretArn;
  WorkgroupName?: WorkgroupNameString;
}

export interface GetStatementResultRequest extends JsonObject {
  Id: StatementId;
  NextToken?: string;
}

export interface GetStatementResultResponse extends JsonObject {
  Records: SqlRecords;
  ColumnMetadata?: ColumnMetadataList;
  NextToken?: string;
  TotalNumRows?: Long;
}

export interface ListDatabasesRequest extends JsonObject {
  Database: string;
  ClusterIdentifier?: Location;
  DbUser?: string;
  MaxResults?: PageSize;
  NextToken?: string;
  SecretArn?: SecretArn;
  WorkgroupName?: WorkgroupNameString;
}

export interface ListDatabasesResponse extends JsonObject {
  Databases?: DatabaseList;
  NextToken?: string;
}

export interface ListSchemasRequest extends JsonObject {
  Database: string;
  ClusterIdentifier?: Location;
  ConnectedDatabase?: string;
  DbUser?: string;
  MaxResults?: PageSize;
  NextToken?: string;
  SchemaPattern?: string;
  SecretArn?: SecretArn;
  WorkgroupName?: WorkgroupNameString;
}

export interface ListSchemasResponse extends JsonObject {
  NextToken?: string;
  Schemas?: SchemaList;
}

export interface ListStatementsRequest extends JsonObject {
  MaxResults?: ListStatementsLimit;
  NextToken?: string;
  RoleLevel?: boolean;
  StatementName?: StatementNameString;
  Status?: StatusString;
}

export interface ListStatementsResponse extends JsonObject {
  Statements: StatementList;
  NextToken?: string;
}

export interface ListTablesRequest extends JsonObject {
  Database: string;
  ClusterIdentifier?: Location;
  ConnectedDatabase?: string;
  DbUser?: string;
  MaxResults?: PageSize;
  NextToken?: string;
  SchemaPattern?: string;
  SecretArn?: SecretArn;
  TablePattern?: string;
  WorkgroupName?: WorkgroupNameString;
}

export interface ListTablesResponse extends JsonObject {
  NextToken?: string;
  Tables?: TableList;
}

/** Result of an operation whose OpenAPI response carries no body. */
export type EmptyResult = JsonObject;

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_IDS = [
  "BatchExecuteStatement",
  "CancelStatement",
  "DescribeStatement",
  "DescribeTable",
  "ExecuteStatement",
  "GetStatementResult",
  "ListDatabases",
  "ListSchemas",
  "ListStatements",
  "ListTables",
] as const;

/** Identifier of one operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Path of the given operation, including its `X-Amz-Target` selector. */
export function operationPath(operationId: OperationId): string {
  return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: operationPath(operationId),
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
 * Client for the Amazon Redshift Data API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class RedshiftDataClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: RedshiftDataClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://redshift-data.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = {
      "Content-Type": CONTENT_TYPE,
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
    return operationPath(operationId);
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
        throw new RedshiftDataApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof RedshiftDataApiError || external?.aborted === true) {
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

  /** Runs one or more SQL statements as a single transaction. */
  batchExecuteStatement(
    body: BatchExecuteStatementInput,
    options?: RequestOptions
  ): Promise<BatchExecuteStatementOutput> {
    return this.invoke<BatchExecuteStatementOutput>("BatchExecuteStatement", body, options);
  }

  /** Cancels a running query. */
  cancelStatement(
    body: CancelStatementRequest,
    options?: RequestOptions
  ): Promise<CancelStatementResponse> {
    return this.invoke<CancelStatementResponse>("CancelStatement", body, options);
  }

  /** Describes a specific statement previously run through the Data API. */
  describeStatement(
    body: DescribeStatementRequest,
    options?: RequestOptions
  ): Promise<DescribeStatementResponse> {
    return this.invoke<DescribeStatementResponse>("DescribeStatement", body, options);
  }

  /** Describes the columns of a table in the cluster metadata. */
  describeTable(
    body: DescribeTableRequest,
    options?: RequestOptions
  ): Promise<DescribeTableResponse> {
    return this.invoke<DescribeTableResponse>("DescribeTable", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Runs a single SQL statement. */
  executeStatement(
    body: ExecuteStatementInput,
    options?: RequestOptions
  ): Promise<ExecuteStatementOutput> {
    return this.invoke<ExecuteStatementOutput>("ExecuteStatement", body, options);
  }

  /** Fetches the temporarily cached result of a SQL statement. */
  getStatementResult(
    body: GetStatementResultRequest,
    options?: RequestOptions
  ): Promise<GetStatementResultResponse> {
    return this.invoke<GetStatementResultResponse>("GetStatementResult", body, options, {
      NextToken: body.NextToken,
    });
  }

  /** Lists the databases in a cluster. */
  listDatabases(
    body: ListDatabasesRequest,
    options?: RequestOptions
  ): Promise<ListDatabasesResponse> {
    return this.invoke<ListDatabasesResponse>("ListDatabases", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Lists the schemas in a database. */
  listSchemas(body: ListSchemasRequest, options?: RequestOptions): Promise<ListSchemasResponse> {
    return this.invoke<ListSchemasResponse>("ListSchemas", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Lists SQL statements, finished ones by default. */
  listStatements(
    body: ListStatementsRequest = {},
    options?: RequestOptions
  ): Promise<ListStatementsResponse> {
    return this.invoke<ListStatementsResponse>("ListStatements", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Lists the tables in a database. */
  listTables(body: ListTablesRequest, options?: RequestOptions): Promise<ListTablesResponse> {
    return this.invoke<ListTablesResponse>("ListTables", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: RedshiftDataClientConfig = {}): RedshiftDataClient {
  return new RedshiftDataClient(config);
}
