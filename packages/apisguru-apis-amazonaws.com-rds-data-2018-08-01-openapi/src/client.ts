/**
 * Zero-dependency TypeScript SDK for Amazon RDS Data Service (2018-08-01).
 *
 * Uses only Web Standards: fetch, URL, Headers, AbortController and
 * URLSearchParams. Each operation is a JSON POST to a fixed path, matching the
 * OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-rds-data-2018-08-01-openapi.json`.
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

/** Configuration for {@link RdsDataClient}. */
export interface RdsDataClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class RdsDataApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "RdsDataApiError";
    this.status = status;
    this.body = body;
  }
}

/** Default regional endpoint of the service. */
export const DEFAULT_BASE_URL = "https://rds-data.us-east-1.amazonaws.com";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Generic string value. */
export type String_ = string;
/** Amazon Resource Name. */
export type Arn = string;
/** Transaction identifier. */
export type Id = string;
/** SQL statement text. */
export type SqlStatement = string;
/** Database name. */
export type DbName = string;

/** A value of one column, as returned by the deprecated ExecuteSql operation. */
export interface Field extends JsonObject {
  isNull?: boolean;
  booleanValue?: boolean;
  longValue?: number;
  doubleValue?: number;
  stringValue?: String_;
  blobValue?: string;
  arrayValue?: ArrayValue;
}

/** An array of values. */
export interface ArrayValue extends JsonObject {
  booleanValues?: boolean[];
  longValues?: number[];
  doubleValues?: number[];
  stringValues?: String_[];
  arrayValues?: ArrayValue[];
}

/** One parameter of a SQL statement. */
export interface SqlParameter extends JsonObject {
  name?: String_;
  value?: Field;
  typeHint?: TypeHint;
}

/** Hint that selects the database type of a string parameter. */
export type TypeHint = "JSON" | "UUID" | "TIMESTAMP" | "DATE" | "TIME" | "DECIMAL";

/** A list of SQL parameters. */
export type SqlParametersList = SqlParameter[];

/** How DECIMAL fields are represented in a response. */
export type DecimalReturnType = "STRING" | "DOUBLE_OR_LONG";

/** How LONG fields are represented in a response. */
export type LongReturnType = "STRING" | "LONG";

/** Result set formatting mode. */
export type RecordsFormatType = "NONE" | "JSON";

/** Options controlling how the result set is returned. */
export interface ResultSetOptions extends JsonObject {
  decimalReturnType?: DecimalReturnType;
  longReturnType?: LongReturnType;
}

/** Metadata of one result column. */
export interface ColumnMetadata extends JsonObject {
  name?: String_;
  type?: number;
  typeName?: String_;
  label?: String_;
  schemaName?: String_;
  tableName?: String_;
  isAutoIncrement?: boolean;
  isSigned?: boolean;
  isCurrency?: boolean;
  isCaseSensitive?: boolean;
  nullable?: number;
  precision?: number;
  scale?: number;
  arrayBaseColumnType?: number;
}

/** Result of one update in a batch execution. */
export interface UpdateResult extends JsonObject {
  generatedFields?: Field[];
}

export interface BatchExecuteStatementRequest extends JsonObject {
  resourceArn: Arn;
  secretArn: Arn;
  sql: SqlStatement;
  database?: DbName;
  schema?: DbName;
  parameterSets?: SqlParametersList[];
  transactionId?: Id;
}

export interface BatchExecuteStatementResponse extends JsonObject {
  updateResults?: UpdateResult[];
}

export interface BeginTransactionRequest extends JsonObject {
  resourceArn: Arn;
  secretArn: Arn;
  database?: DbName;
  schema?: DbName;
}

export interface BeginTransactionResponse extends JsonObject {
  transactionId?: Id;
}

export interface CommitTransactionRequest extends JsonObject {
  resourceArn: Arn;
  secretArn: Arn;
  transactionId: Id;
}

export interface CommitTransactionResponse extends JsonObject {
  transactionStatus?: String_;
}

export interface ExecuteSqlRequest extends JsonObject {
  dbClusterOrInstanceArn: Arn;
  awsSecretStoreArn: Arn;
  sqlStatements: SqlStatement;
  database?: DbName;
  schema?: DbName;
}

export interface ExecuteSqlResponse extends JsonObject {
  sqlStatementResults?: JsonObject[];
}

export interface ExecuteStatementRequest extends JsonObject {
  resourceArn: Arn;
  secretArn: Arn;
  sql: SqlStatement;
  database?: DbName;
  schema?: DbName;
  parameters?: SqlParametersList;
  transactionId?: Id;
  includeResultMetadata?: boolean;
  continueAfterTimeout?: boolean;
  resultSetOptions?: ResultSetOptions;
  formatRecordsAs?: RecordsFormatType;
}

export interface ExecuteStatementResponse extends JsonObject {
  records?: Field[][];
  columnMetadata?: ColumnMetadata[];
  numberOfRecordsUpdated?: number;
  generatedFields?: Field[];
  formattedRecords?: String_;
}

export interface RollbackTransactionRequest extends JsonObject {
  resourceArn: Arn;
  secretArn: Arn;
  transactionId: Id;
}

export interface RollbackTransactionResponse extends JsonObject {
  transactionStatus?: String_;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/BatchExecute", operationId: "BatchExecuteStatement" },
  { method: "POST", path: "/BeginTransaction", operationId: "BeginTransaction" },
  { method: "POST", path: "/CommitTransaction", operationId: "CommitTransaction" },
  { method: "POST", path: "/ExecuteSql", operationId: "ExecuteSql" },
  { method: "POST", path: "/Execute", operationId: "ExecuteStatement" },
  { method: "POST", path: "/RollbackTransaction", operationId: "RollbackTransaction" },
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
 * Client for the Amazon RDS Data Service.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class RdsDataClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: RdsDataClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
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

  /** Resolves an endpoint path against the configured base URL. */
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

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `RdsDataService.${operationId}`);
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
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new RdsDataApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof RdsDataApiError || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(backoffMs(attempt, 50, null));
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
  }

  /** Runs a batch SQL statement over an array of parameter sets. */
  batchExecuteStatement(
    body: BatchExecuteStatementRequest,
    options?: RequestOptions
  ): Promise<BatchExecuteStatementResponse> {
    return this.request<BatchExecuteStatementResponse>(
      "BatchExecuteStatement",
      "/BatchExecute",
      body,
      options
    );
  }

  /** Starts a SQL transaction. */
  beginTransaction(
    body: BeginTransactionRequest,
    options?: RequestOptions
  ): Promise<BeginTransactionResponse> {
    return this.request<BeginTransactionResponse>(
      "BeginTransaction",
      "/BeginTransaction",
      body,
      options
    );
  }

  /** Ends a transaction and commits its changes. */
  commitTransaction(
    body: CommitTransactionRequest,
    options?: RequestOptions
  ): Promise<CommitTransactionResponse> {
    return this.request<CommitTransactionResponse>(
      "CommitTransaction",
      "/CommitTransaction",
      body,
      options
    );
  }

  /** Runs one or more SQL statements (deprecated operation). */
  executeSql(body: ExecuteSqlRequest, options?: RequestOptions): Promise<ExecuteSqlResponse> {
    return this.request<ExecuteSqlResponse>("ExecuteSql", "/ExecuteSql", body, options);
  }

  /** Runs a SQL statement against a database. */
  executeStatement(
    body: ExecuteStatementRequest,
    options?: RequestOptions
  ): Promise<ExecuteStatementResponse> {
    return this.request<ExecuteStatementResponse>(
      "ExecuteStatement",
      "/Execute",
      body,
      options
    );
  }

  /** Rolls back a transaction, cancelling its changes. */
  rollbackTransaction(
    body: RollbackTransactionRequest,
    options?: RequestOptions
  ): Promise<RollbackTransactionResponse> {
    return this.request<RollbackTransactionResponse>(
      "RollbackTransaction",
      "/RollbackTransaction",
      body,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: RdsDataClientConfig = {}): RdsDataClient {
  return new RdsDataClient(config);
}
