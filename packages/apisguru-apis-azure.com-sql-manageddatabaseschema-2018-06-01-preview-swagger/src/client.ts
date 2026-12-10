/**
 * Zero-dependency TypeScript SDK for the Azure SQL managed database schema API
 * (`apisguru-apis-azure.com-sql-manageddatabaseschema-2018-06-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the managed database schema OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/databases/{databaseName}/schemas",
    operationId: "ManagedDatabaseSchemas_ListByDatabase",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/databases/{databaseName}/schemas/{schemaName}",
    operationId: "ManagedDatabaseSchemas_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/databases/{databaseName}/schemas/{schemaName}/tables",
    operationId: "ManagedDatabaseTables_ListBySchema",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}",
    operationId: "ManagedDatabaseTables_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}/columns",
    operationId: "ManagedDatabaseColumns_ListByTable",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}/columns/{columnName}",
    operationId: "ManagedDatabaseColumns_Get",
  },
];

/** Every column data type enumerated by the OpenAPI document. */
export const COLUMN_DATA_TYPES = [
  "image",
  "text",
  "uniqueidentifier",
  "date",
  "time",
  "datetime2",
  "datetimeoffset",
  "tinyint",
  "smallint",
  "int",
  "smalldatetime",
  "real",
  "money",
  "datetime",
  "float",
  "sql_variant",
  "ntext",
  "bit",
  "decimal",
  "numeric",
  "smallmoney",
  "bigint",
  "hierarchyid",
  "geometry",
  "geography",
  "varbinary",
  "varchar",
  "binary",
  "char",
  "timestamp",
  "nvarchar",
  "nchar",
  "xml",
  "sysname",
] as const;

/** SQL column data type. */
export type ColumnDataType = (typeof COLUMN_DATA_TYPES)[number];

/** ARM resource envelope shared by every entity in this API. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** ARM proxy resource envelope. */
export interface ProxyResource extends Resource {}

/** Database column properties. */
export interface DatabaseColumnProperties {
  readonly columnType?: ColumnDataType;
}

/** A database column resource. */
export interface DatabaseColumn extends ProxyResource {
  readonly properties?: DatabaseColumnProperties;
}

/** A database schema resource. */
export interface DatabaseSchema extends ProxyResource {}

/** A database table resource. */
export interface DatabaseTable extends ProxyResource {}

/** A page of database schemas. */
export interface DatabaseSchemaListResult {
  readonly nextLink?: string;
  readonly value?: readonly DatabaseSchema[];
}

/** A page of database tables. */
export interface DatabaseTableListResult {
  readonly nextLink?: string;
  readonly value?: readonly DatabaseTable[];
}

/** A page of database columns. */
export interface DatabaseColumnListResult {
  readonly nextLink?: string;
  readonly value?: readonly DatabaseColumn[];
}

/** An error response body returned by Azure Resource Manager. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly message?: string;
}

/** An error response from Azure Resource Manager. */
export interface CloudError {
  readonly error?: CloudErrorBody;
}

/** Path parameters shared by every operation of this API. */
export interface ScopeParams {
  /** The subscription ID that identifies an Azure subscription. */
  readonly subscriptionId: string;
  /** The resource group that contains the resource. */
  readonly resourceGroupName: string;
  /** The name of the managed instance. */
  readonly managedInstanceName: string;
  /** The name of the database. */
  readonly databaseName: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link SqlManagedDatabaseSchemaClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-06-01-preview`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Options accepted by the listing operations. */
export interface ListOptions extends RequestOptions {
  /** OData filter expression that filters elements in the collection. */
  readonly filter?: string;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-06-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly signal?: AbortSignal;
}

function rejectUnsafe(value: string, what: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in ${what}`);
  }
  if (value.split(/[/\\]/).includes("..")) {
    throw new Error(`Path traversal segment rejected in ${what}`);
  }
  return value;
}

function requiredSegment(value: string, name: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  return encodeURIComponent(rejectUnsafe(value, `path parameter ${name}`));
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function asPage<T>(data: unknown): { readonly nextLink?: string; readonly value?: readonly T[] } {
  if (data === null || typeof data !== "object") {
    return {};
  }
  const record = data as Record<string, unknown>;
  const rawValue = record["value"];
  const value = Array.isArray(rawValue) ? (rawValue as readonly T[]) : undefined;
  const nextLink = typeof record["nextLink"] === "string" ? record["nextLink"] : undefined;
  return { nextLink, value };
}

/**
 * Typed client for the Azure SQL managed database schema API.
 *
 * @example
 * const client = new SqlManagedDatabaseSchemaClient({ token });
 * const schemas = await client.listDatabaseSchemas({
 *   subscriptionId, resourceGroupName, managedInstanceName, databaseName,
 * });
 */
export class SqlManagedDatabaseSchemaClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = rejectUnsafe(path.startsWith("/") ? path : `/${path}`, "path");
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, rejectUnsafe(String(value), "query"));
      }
    }
    return url;
  }

  /** `GET .../schemas` - list managed database schemas. */
  async listDatabaseSchemas(
    params: ScopeParams,
    options: ListOptions = {}
  ): Promise<DatabaseSchemaListResult> {
    const data = await this.send("GET", databaseBase(params) + "/schemas", {
      query: { $filter: options.filter },
      signal: options.signal,
    });
    return asPage<DatabaseSchema>(data);
  }

  /** `GET .../schemas/{schemaName}` - get a managed database schema. */
  async getDatabaseSchema(
    params: ScopeParams & { readonly schemaName: string },
    options: RequestOptions = {}
  ): Promise<DatabaseSchema> {
    const path = `${databaseBase(params)}/schemas/${requiredSegment(params.schemaName, "schemaName")}`;
    return this.send<DatabaseSchema>("GET", path, { signal: options.signal });
  }

  /** `GET .../schemas/{schemaName}/tables` - list managed database tables. */
  async listDatabaseTables(
    params: ScopeParams & { readonly schemaName: string },
    options: ListOptions = {}
  ): Promise<DatabaseTableListResult> {
    const path = `${databaseBase(params)}/schemas/${requiredSegment(params.schemaName, "schemaName")}/tables`;
    const data = await this.send("GET", path, {
      query: { $filter: options.filter },
      signal: options.signal,
    });
    return asPage<DatabaseTable>(data);
  }

  /** `GET .../schemas/{schemaName}/tables/{tableName}` - get a managed database table. */
  async getDatabaseTable(
    params: ScopeParams & { readonly schemaName: string; readonly tableName: string },
    options: RequestOptions = {}
  ): Promise<DatabaseTable> {
    const path = `${tableBase(params)}/${requiredSegment(params.tableName, "tableName")}`;
    return this.send<DatabaseTable>("GET", path, { signal: options.signal });
  }

  /** `GET .../tables/{tableName}/columns` - list managed database columns. */
  async listDatabaseColumns(
    params: ScopeParams & { readonly schemaName: string; readonly tableName: string },
    options: ListOptions = {}
  ): Promise<DatabaseColumnListResult> {
    const path = `${tableBase(params)}/${requiredSegment(params.tableName, "tableName")}/columns`;
    const data = await this.send("GET", path, {
      query: { $filter: options.filter },
      signal: options.signal,
    });
    return asPage<DatabaseColumn>(data);
  }

  /** `GET .../tables/{tableName}/columns/{columnName}` - get a managed database column. */
  async getDatabaseColumn(
    params: ScopeParams & {
      readonly schemaName: string;
      readonly tableName: string;
      readonly columnName: string;
    },
    options: RequestOptions = {}
  ): Promise<DatabaseColumn> {
    const path = `${tableBase(params)}/${requiredSegment(params.tableName, "tableName")}/columns/${requiredSegment(
      params.columnName,
      "columnName"
    )}`;
    return this.send<DatabaseColumn>("GET", path, { signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, rejectUnsafe(value, "header"));
        }
        headers.set("Accept", "application/json");
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${rejectUnsafe(this.token, "header")}`);
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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

function databaseBase(params: ScopeParams): string {
  return `/subscriptions/${requiredSegment(params.subscriptionId, "subscriptionId")}/resourceGroups/${requiredSegment(
    params.resourceGroupName,
    "resourceGroupName"
  )}/providers/Microsoft.Sql/managedInstances/${requiredSegment(
    params.managedInstanceName,
    "managedInstanceName"
  )}/databases/${requiredSegment(params.databaseName, "databaseName")}`;
}

function tableBase(params: ScopeParams & { readonly schemaName: string }): string {
  return `${databaseBase(params)}/schemas/${requiredSegment(params.schemaName, "schemaName")}/tables`;
}

/** Convenience factory mirroring `new SqlManagedDatabaseSchemaClient(options)`. */
export function createClient(options: ClientOptions = {}): SqlManagedDatabaseSchemaClient {
  return new SqlManagedDatabaseSchemaClient(options);
}
