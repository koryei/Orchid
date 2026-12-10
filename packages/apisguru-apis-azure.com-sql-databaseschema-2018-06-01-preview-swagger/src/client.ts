/**
 * Zero-dependency TypeScript SDK for the Azure SQL Database Schema API
 * (`apisguru-apis-azure.com-sql-databaseschema-2018-06-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** HTTP verbs used by the operations of this API. */
export type HttpMethod = "GET" | "HEAD" | "PUT" | "PATCH" | "DELETE" | "POST";

/** Root of the database-scoped resource collection. */
export const DATABASE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}";

/** Path of the database schema collection. */
export const SCHEMAS_PATH = `${DATABASE_PATH}/schemas`;

/** Path of a single database schema. */
export const SCHEMA_PATH = `${SCHEMAS_PATH}/{schemaName}`;

/** Path of the table collection of a schema. */
export const TABLES_PATH = `${SCHEMA_PATH}/tables`;

/** Path of a single database table. */
export const TABLE_PATH = `${TABLES_PATH}/{tableName}`;

/** Path of the column collection of a table. */
export const COLUMNS_PATH = `${TABLE_PATH}/columns`;

/** Path of a single database column. */
export const COLUMN_PATH = `${COLUMNS_PATH}/{columnName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SCHEMAS_PATH, operationId: "DatabaseSchemas_ListByDatabase" },
  { method: "GET", path: SCHEMA_PATH, operationId: "DatabaseSchemas_Get" },
  { method: "GET", path: TABLES_PATH, operationId: "DatabaseTables_ListBySchema" },
  { method: "GET", path: TABLE_PATH, operationId: "DatabaseTables_Get" },
  { method: "GET", path: COLUMNS_PATH, operationId: "DatabaseColumns_ListByTable" },
  { method: "GET", path: COLUMN_PATH, operationId: "DatabaseColumns_Get" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** ARM resource envelope shared by every entity of this API. */
export interface Resource {
  /** Resource ID. */
  readonly id?: string;
  /** Resource name. */
  readonly name?: string;
  /** Resource type. */
  readonly type?: string;
}

/** ARM proxy resource. */
export type ProxyResource = Resource;

/** A database schema resource. */
export type DatabaseSchema = ProxyResource;

/** A database table resource. */
export type DatabaseTable = ProxyResource;

/** Supported column data types. */
export type ColumnDataType =
  | "image"
  | "text"
  | "uniqueidentifier"
  | "date"
  | "time"
  | "datetime2"
  | "datetimeoffset"
  | "tinyint"
  | "smallint"
  | "int"
  | "smalldatetime"
  | "real"
  | "money"
  | "datetime"
  | "float"
  | "sql_variant"
  | "ntext"
  | "bit"
  | "decimal"
  | "numeric"
  | "smallmoney"
  | "bigint"
  | "hierarchyid"
  | "geometry"
  | "geography"
  | "varbinary"
  | "varchar"
  | "binary"
  | "char"
  | "timestamp"
  | "nvarchar"
  | "nchar"
  | "xml"
  | "sysname";

/** Database column properties. */
export interface DatabaseColumnProperties {
  /** The column data type. */
  readonly columnType?: ColumnDataType;
}

/** A database column resource. */
export interface DatabaseColumn extends ProxyResource {
  /** Database column properties. */
  readonly properties?: DatabaseColumnProperties;
}

/** A list of database schemas. */
export interface DatabaseSchemaListResult {
  /** Array of results. */
  readonly value?: readonly DatabaseSchema[];
  /** Link to retrieve next page of results. */
  readonly nextLink?: string;
}

/** A list of database tables. */
export interface DatabaseTableListResult {
  /** Array of results. */
  readonly value?: readonly DatabaseTable[];
  /** Link to retrieve next page of results. */
  readonly nextLink?: string;
}

/** A list of database columns. */
export interface DatabaseColumnListResult {
  /** Array of results. */
  readonly value?: readonly DatabaseColumn[];
  /** Link to retrieve next page of results. */
  readonly nextLink?: string;
}

/** Details of an error returned by the service. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error body contract. */
export interface ErrorBodyContract {
  readonly code?: string;
  readonly message?: string;
  readonly details?: readonly ErrorFieldContract[];
}

/** Error response describing why the operation failed. */
export interface ErrorResponse {
  readonly error?: ErrorBodyContract;
}

/** Parameters shared by every operation. */
export interface RequestParams {
  /** The API version to use for the request (default `2018-06-01-preview`). */
  readonly apiVersion?: string;
}

/** Parameters identifying a database inside a server. */
export interface DatabaseParams extends RequestParams {
  /** The name of the resource group that contains the resource. */
  readonly resourceGroupName: string;
  /** The name of the server. */
  readonly serverName: string;
  /** The name of the database. */
  readonly databaseName: string;
}

/** Parameters of the schema-scoped operations. */
export interface SchemaParams extends DatabaseParams {
  /** The name of the schema. */
  readonly schemaName: string;
}

/** Parameters of the table-scoped operations. */
export interface TableParams extends SchemaParams {
  /** The name of the table. */
  readonly tableName: string;
}

/** Parameters of the column-scoped operations. */
export interface ColumnParams extends TableParams {
  /** The name of the column. */
  readonly columnName: string;
}

/** Parameters of the paged collection operations. */
export interface ListParams extends DatabaseParams {
  /** An OData filter expression that filters elements in the collection. */
  readonly filter?: string;
}

/** Parameters of `DatabaseTables_ListBySchema`. */
export interface ListTablesParams extends SchemaParams {
  /** An OData filter expression that filters elements in the collection. */
  readonly filter?: string;
}

/** Parameters of `DatabaseColumns_ListByTable`. */
export interface ListColumnsParams extends TableParams {
  /** An OData filter expression that filters elements in the collection. */
  readonly filter?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  readonly baseUrl?: string;
  /** Azure subscription id used to fill `{subscriptionId}`. */
  readonly subscriptionId?: string;
  /** Bearer token sent in the `Authorization` header. */
  readonly accessToken?: string;
  /** Default `api-version` query value (default `2018-06-01-preview`). */
  readonly apiVersion?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  /** Caller abort signal forwarded to the request. */
  readonly signal?: AbortSignal;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** Raw response data kept for header/status inspection. */
interface RawResult {
  readonly status: number;
  readonly etag: string | undefined;
  readonly data: unknown;
}

/** Extra request configuration of a single operation call. */
interface SendInit {
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-06-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

function segment(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Path parameter ${name} must not be empty`);
  }
  if (value.includes("..") || value.includes("\\")) {
    throw new Error(`Unsafe path parameter ${name}: ${value}`);
  }
  return encodeURIComponent(value);
}

/**
 * Typed client for the Azure SQL Database Schema API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken });
 * const page = await client.databaseSchemasListByDatabase({
 *   resourceGroupName: "myRG",
 *   serverName: "serverName",
 *   databaseName: "myDatabase",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.accessToken = options.accessToken;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Fill `{placeholder}` segments of an OpenAPI path template. */
  resolvePath(template: string, values: Record<string, string>): string {
    return template.replace(/\{([A-Za-z0-9_]+)\}/g, (match: string, key: string): string => {
      const value = values[key];
      return value === undefined ? match : segment(key, value);
    });
  }

  /** `GET .../schemas` (`DatabaseSchemas_ListByDatabase`) - list database schemas. */
  async databaseSchemasListByDatabase(
    params: ListParams,
    options: RequestOptions = {}
  ): Promise<DatabaseSchemaListResult> {
    const path = this.resolvePath(SCHEMAS_PATH, this.databaseValues(params));
    const result = await this.send("GET", path, this.query(params.filter, params), options);
    return (result.data ?? {}) as DatabaseSchemaListResult;
  }

  /** `GET .../schemas/{schemaName}` (`DatabaseSchemas_Get`) - get a database schema. */
  async databaseSchemasGet(
    params: SchemaParams,
    options: RequestOptions = {}
  ): Promise<DatabaseSchema> {
    const path = this.resolvePath(SCHEMA_PATH, this.schemaValues(params));
    const result = await this.send("GET", path, this.query(undefined, params), options);
    return (result.data ?? {}) as DatabaseSchema;
  }

  /** `GET .../schemas/{schemaName}/tables` (`DatabaseTables_ListBySchema`) - list database tables. */
  async databaseTablesListBySchema(
    params: ListTablesParams,
    options: RequestOptions = {}
  ): Promise<DatabaseTableListResult> {
    const path = this.resolvePath(TABLES_PATH, this.schemaValues(params));
    const result = await this.send("GET", path, this.query(params.filter, params), options);
    return (result.data ?? {}) as DatabaseTableListResult;
  }

  /** `GET .../tables/{tableName}` (`DatabaseTables_Get`) - get a database table. */
  async databaseTablesGet(params: TableParams, options: RequestOptions = {}): Promise<DatabaseTable> {
    const path = this.resolvePath(TABLE_PATH, this.tableValues(params));
    const result = await this.send("GET", path, this.query(undefined, params), options);
    return (result.data ?? {}) as DatabaseTable;
  }

  /** `GET .../tables/{tableName}/columns` (`DatabaseColumns_ListByTable`) - list database columns. */
  async databaseColumnsListByTable(
    params: ListColumnsParams,
    options: RequestOptions = {}
  ): Promise<DatabaseColumnListResult> {
    const path = this.resolvePath(COLUMNS_PATH, this.tableValues(params));
    const result = await this.send("GET", path, this.query(params.filter, params), options);
    return (result.data ?? {}) as DatabaseColumnListResult;
  }

  /** `GET .../columns/{columnName}` (`DatabaseColumns_Get`) - get a database column. */
  async databaseColumnsGet(
    params: ColumnParams,
    options: RequestOptions = {}
  ): Promise<DatabaseColumn> {
    const path = this.resolvePath(COLUMN_PATH, this.columnValues(params));
    const result = await this.send("GET", path, this.query(undefined, params), options);
    return (result.data ?? {}) as DatabaseColumn;
  }

  private databaseValues(params: DatabaseParams): Record<string, string> {
    return {
      subscriptionId: this.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serverName: params.serverName,
      databaseName: params.databaseName,
    };
  }

  private schemaValues(params: SchemaParams): Record<string, string> {
    return { ...this.databaseValues(params), schemaName: params.schemaName };
  }

  private tableValues(params: TableParams): Record<string, string> {
    return { ...this.schemaValues(params), tableName: params.tableName };
  }

  private columnValues(params: ColumnParams): Record<string, string> {
    return { ...this.tableValues(params), columnName: params.columnName };
  }

  private query(filter: string | undefined, params: RequestParams): Record<string, QueryValue> {
    return {
      "$filter": filter,
      "api-version": params.apiVersion ?? this.apiVersion,
    };
  }

  private async send(
    method: HttpMethod,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    init: SendInit = {}
  ): Promise<RawResult> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(init.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let payload: string | undefined;
        if (init.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(init.body);
        }

        const requestInit: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          requestInit.body = payload;
        }
        const response = await this.fetchFn(url, requestInit);
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return {
            status: response.status,
            etag: response.headers.get("ETag") ?? undefined,
            data: parsed,
          };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
