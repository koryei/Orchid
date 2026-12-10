/**
 * Zero-dependency TypeScript SDK for the Amazon Athena API (2017-05-18).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every Athena operation is a JSON POST whose path selects the
 * operation, matching the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-athena-2017-05-18-openapi.json`.
 */
import { SDK_ENDPOINTS, operationPath, type EndpointSpec, type OperationId } from "./endpoints";
import { appendQuery, resolveSameOrigin } from "./url";

export { SDK_ENDPOINTS, operationPath } from "./endpoints";
export type { EndpointSpec, OperationId } from "./endpoints";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link AthenaClient}. */
export interface AthenaClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class AthenaApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "AthenaApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://athena.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Opaque pagination token returned by truncated responses. */
export type NextToken = string;
/** A key/value tag attached to an Athena resource. */
export type Tag = JsonObject & { Key?: string; Value?: string };
/** A single result cell. */
export type Datum = JsonObject & { VarCharValue?: string };
/** One row of a result set. */
export type Row = JsonObject & { Data?: Datum[] };
/** A column in a table. */
export type Column = JsonObject & { Name?: string; Type?: string; Comment?: string };
/** Metadata for a column in a query result. */
export type ColumnInfo = JsonObject & {
  CatalogName?: string;
  SchemaName?: string;
  TableName?: string;
  Name?: string;
  Label?: string;
  Type?: string;
  Precision?: number;
  Scale?: number;
  Nullable?: string;
  CaseSensitive?: boolean;
};
/** Metadata and rows of a query result. */
export type ResultSet = JsonObject & {
  Rows?: Row[];
  ResultSetMetadata?: JsonObject & { ColumnInfo?: ColumnInfo[] };
};
/** A saved named query. */
export type NamedQuery = JsonObject & {
  Name?: string;
  Description?: string;
  Database?: string;
  QueryString?: string;
  NamedQueryId?: string;
  WorkGroup?: string;
};
/** A prepared SQL statement. */
export type PreparedStatement = JsonObject & {
  StatementName?: string;
  QueryStatement?: string;
  WorkGroupName?: string;
  Description?: string;
  LastModifiedTime?: string;
};
/** Summary of a prepared statement. */
export type PreparedStatementSummary = JsonObject & {
  StatementName?: string;
  LastModifiedTime?: string;
};
/** An Athena engine version pair. */
export type EngineVersion = JsonObject & {
  SelectedEngineVersion?: string;
  EffectiveEngineVersion?: string;
};
/** A single query execution. */
export type QueryExecution = JsonObject & {
  QueryExecutionId?: string;
  Query?: string;
  StatementType?: string;
  ResultConfiguration?: JsonObject;
  QueryExecutionContext?: JsonObject;
  Status?: JsonObject & {
    State?: string;
    StateChangeReason?: string;
    SubmissionDateTime?: string;
    CompletionDateTime?: string;
  };
  Statistics?: JsonObject;
  WorkGroup?: string;
  EngineVersion?: EngineVersion;
};
/** A workgroup definition. */
export type WorkGroup = JsonObject & {
  Name?: string;
  State?: string;
  Configuration?: JsonObject;
  Description?: string;
  CreationTime?: string;
};
/** Summary of a workgroup. */
export type WorkGroupSummary = JsonObject & {
  Name?: string;
  State?: string;
  Description?: string;
  CreationTime?: string;
  EngineVersion?: EngineVersion;
};
/** A data catalog definition. */
export type DataCatalog = JsonObject & {
  Name?: string;
  Description?: string;
  Type?: string;
  Parameters?: Record<string, string>;
};
/** Summary of a data catalog. */
export type DataCatalogSummary = JsonObject & { CatalogName?: string; Type?: string };
/** A database in a data catalog. */
export type Database = JsonObject & {
  Name?: string;
  Description?: string;
  Parameters?: Record<string, string>;
};
/** Metadata for a table. */
export type TableMetadata = JsonObject & {
  Name?: string;
  CreateTime?: string;
  LastAccessTime?: string;
  TableType?: string;
  Columns?: Column[];
  PartitionKeys?: Column[];
  Parameters?: Record<string, string>;
};
/** A capacity reservation. */
export type CapacityReservation = JsonObject & {
  Name?: string;
  Status?: string;
  TargetDpus?: number;
  AllocatedDpus?: number;
  CreationTime?: string;
  LastSuccessfulAllocationTime?: string;
  LastAllocation?: JsonObject;
};
/** A mapping between workgroups and a capacity reservation. */
export type CapacityAssignment = JsonObject & { WorkGroupNames?: string[] };
/** A capacity assignment configuration. */
export type CapacityAssignmentConfiguration = JsonObject & {
  CapacityReservationName?: string;
  CapacityAssignments?: CapacityAssignment[];
};
/** A notebook metadata record. */
export type NotebookMetadata = JsonObject & {
  NotebookId?: string;
  Name?: string;
  WorkGroup?: string;
  CreationTime?: string;
  Type?: string;
  LastModifiedTime?: string;
};
/** Summary of a notebook session. */
export type NotebookSessionSummary = JsonObject & {
  SessionId?: string;
  CreationTime?: string;
};
/** Summary of a session. */
export type SessionSummary = JsonObject & {
  SessionId?: string;
  Description?: string;
  EngineVersion?: EngineVersion;
  NotebookVersion?: string;
  Status?: JsonObject;
};
/** Summary of a calculation execution. */
export type CalculationSummary = JsonObject & {
  CalculationExecutionId?: string;
  Description?: string;
  Status?: JsonObject;
};
/** Summary of an executor. */
export type ExecutorsSummary = JsonObject & {
  ExecutorId?: string;
  ExecutorType?: string;
  StartDateTime?: number;
  TerminationDateTime?: number;
  ExecutorState?: string;
  ExecutorSize?: number;
};
/** A named query ID that could not be processed. */
export type UnprocessedNamedQueryId = JsonObject & {
  NamedQueryId?: string;
  ErrorCode?: string;
  ErrorMessage?: string;
};
/** A query execution ID that could not be processed. */
export type UnprocessedQueryExecutionId = JsonObject & {
  QueryExecutionId?: string;
  ErrorCode?: string;
  ErrorMessage?: string;
};
/** A prepared statement name that could not be processed. */
export type UnprocessedPreparedStatementName = JsonObject & {
  StatementName?: string;
  ErrorCode?: string;
  ErrorMessage?: string;
};

/** Converts an operation ID such as `GetSession` to its method name `getSession`. */
export type MethodName<S extends string> = S extends `${infer H}${infer T}`
  ? `${Lowercase<H>}${T}`
  : S;

/** One typed method per OpenAPI operation, keyed by camel-cased operation ID. */
export type AthenaOperations = {
  [K in OperationId as MethodName<K>]: (
    body?: JsonObject,
    options?: RequestOptions
  ) => Promise<JsonObject>;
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

/** Extracts the pagination query parameters that Athena accepts on a request. */
function page(body: JsonObject): Record<string, string | number | undefined> {
  const { MaxResults, NextToken } = body as { MaxResults?: string | number; NextToken?: string };
  return { MaxResults, NextToken };
}

/** Operation IDs whose payload is echoed back as `MaxResults`/`NextToken` query params. */
function isPaged(operationId: string): boolean {
  return (
    operationId === "GetQueryResults" ||
    operationId.startsWith("List") ||
    operationId.startsWith("BatchGet")
  );
}

/**
 * Client for the Amazon Athena API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint stays a thin, typed wrapper.
 */
export class AthenaClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: AthenaClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://athena.${region}.amazonaws.com`).replace(/\/+$/, "");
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

  /** Executes one Athena JSON operation with retry, timeout and abort support. */
  async call<T = JsonObject>(
    operationId: string,
    body: JsonObject = {},
    options?: RequestOptions,
    query?: Record<string, string | number | undefined>
  ): Promise<T> {
    const rawPath = operationPath(operationId);
    const url = this.buildUrl(query === undefined ? rawPath : appendQuery(rawPath, query));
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
        headers.set("X-Amz-Target", `AmazonAthena.${operationId}`);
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
        throw new AthenaApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof AthenaApiError) {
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

  /** Executes an operation using its {@link SDK_ENDPOINTS} descriptor. */
  invoke(
    endpoint: EndpointSpec,
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call(endpoint.operationId, body, options);
  }
}

export interface AthenaClient extends AthenaOperations {}

for (const endpoint of SDK_ENDPOINTS) {
  const method = `${endpoint.operationId.charAt(0).toLowerCase()}${endpoint.operationId.slice(1)}`;
  Object.defineProperty(AthenaClient.prototype, method, {
    value: function (
      this: AthenaClient,
      body: JsonObject = {},
      options?: RequestOptions
    ): Promise<JsonObject> {
      const { operationId } = endpoint;
      return this.call(
        operationId,
        body,
        options,
        isPaged(operationId) ? page(body) : undefined
      );
    },
    writable: true,
    configurable: true,
    enumerable: false,
  });
}

/** Creates a client with the given configuration. */
export function createClient(config: AthenaClientConfig = {}): AthenaClient {
  return new AthenaClient(config);
}
