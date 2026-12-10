/**
 * Zero-dependency TypeScript SDK for the Azure SQL Database management API
 * (`apisguru-apis-azure.com-sql-databases-2017-03-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases",
    operationId: "Databases_ListByServer",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}",
    operationId: "Databases_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}",
    operationId: "Databases_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}",
    operationId: "Databases_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}",
    operationId: "Databases_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/export",
    operationId: "Databases_Export",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/pause",
    operationId: "Databases_Pause",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/resume",
    operationId: "Databases_Resume",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/elasticPools/{elasticPoolName}/databases",
    operationId: "Databases_ListByElasticPool",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** An ARM Resource SKU. */
export interface Sku {
  /** Capacity of the particular SKU. */
  readonly capacity?: number;
  /** Hardware generation identifier. */
  readonly family?: string;
  /** The name of the SKU, typically a letter plus number code, e.g. P3. */
  readonly name: string;
  /** Size of the particular SKU. */
  readonly size?: string;
  /** The tier or edition of the particular SKU, e.g. Basic, Premium. */
  readonly tier?: string;
}

/** The database status values defined by the service. */
export type DatabaseStatus =
  | "Online"
  | "Restoring"
  | "RecoveryPending"
  | "Recovering"
  | "Suspect"
  | "Offline"
  | "Standby"
  | "Shutdown"
  | "EmergencyMode"
  | "AutoClosed"
  | "Copying"
  | "Creating"
  | "Inaccessible"
  | "OfflineSecondary"
  | "Pausing"
  | "Paused"
  | "Resuming"
  | "Scaling";

/** The mode of database creation. */
export type CreateMode =
  | "Default"
  | "Copy"
  | "Secondary"
  | "OnlineSecondary"
  | "PointInTimeRestore"
  | "Restore"
  | "Recovery"
  | "RestoreExternalBackup"
  | "RestoreExternalBackupSecondary"
  | "RestoreLongTermRetentionBackup";

/** The database's properties. */
export interface DatabaseProperties {
  readonly catalogCollation?: "DATABASE_DEFAULT" | "SQL_Latin1_General_CP1_CI_AS";
  readonly collation?: string;
  readonly createMode?: CreateMode;
  readonly creationDate?: string;
  readonly currentServiceObjectiveName?: string;
  readonly databaseId?: string;
  readonly defaultSecondaryLocation?: string;
  readonly elasticPoolId?: string;
  readonly failoverGroupId?: string;
  readonly longTermRetentionBackupResourceId?: string;
  readonly maxSizeBytes?: number;
  readonly recoverableDatabaseId?: string;
  readonly recoveryServicesRecoveryPointId?: string;
  readonly restorableDroppedDatabaseId?: string;
  readonly restorePointInTime?: string;
  readonly sampleName?: "AdventureWorksLT" | "WideWorldImportersStd" | "WideWorldImportersFull";
  readonly sourceDatabaseDeletionDate?: string;
  readonly sourceDatabaseId?: string;
  readonly status?: DatabaseStatus;
  readonly zoneRedundant?: boolean;
}

/** A database resource. */
export interface Database {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location: string;
  readonly tags?: Record<string, string>;
  readonly kind?: string;
  readonly properties?: DatabaseProperties;
  readonly sku?: Sku;
}

/** A database resource update payload. */
export interface DatabaseUpdate {
  readonly properties?: DatabaseProperties;
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
}

/** A list of databases. */
export interface DatabaseListResult {
  readonly nextLink?: string;
  readonly value?: readonly Database[];
}

/** Contains the information necessary to perform an import/export operation. */
export interface ImportExportDatabaseDefinition {
  readonly administratorLogin: string;
  readonly administratorLoginPassword: string;
  readonly authenticationType?: string;
  readonly databaseName?: string;
  readonly edition?: string;
  readonly maxSizeBytes?: string;
  readonly serviceObjectiveName?: string;
  readonly storageKey: string;
  readonly storageKeyType: string;
  readonly storageUri: string;
}

/** Contains the operation result properties for an import/export operation. */
export interface ImportExportOperationResultProperties {
  readonly blobUri?: string;
  readonly databaseName?: string;
  readonly errorMessage?: string;
  readonly lastModifiedTime?: string;
  readonly queuedTime?: string;
  readonly requestId?: string;
  readonly requestType?: string;
  readonly serverName?: string;
  readonly status?: string;
}

/** An import/export operation result resource. */
export interface ImportExportOperationResult {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: ImportExportOperationResultProperties;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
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
  signal?: AbortSignal;
}

/** Path parameters shared by the server-scoped database operations. */
export interface ServerPathParams {
  subscriptionId: string;
  resourceGroupName: string;
  serverName: string;
}

/** Path parameters shared by the database-scoped operations. */
export interface DatabasePathParams extends ServerPathParams {
  databaseName: string;
}

/** Path parameters of the elastic pool database listing. */
export interface ElasticPoolPathParams extends ServerPathParams {
  elasticPoolName: string;
}

/** Options accepted by the list operations. */
export interface ListDatabasesParams extends ServerPathParams {
  apiVersion?: string;
}

/** Options accepted by `Databases_ListByElasticPool`. */
export interface ListByElasticPoolParams extends ElasticPoolPathParams {
  apiVersion?: string;
}

/** Options accepted by the single-database read/delete/pause/resume operations. */
export interface DatabaseParams extends DatabasePathParams {
  apiVersion?: string;
}

/** Options accepted by `Databases_CreateOrUpdate`. */
export interface CreateOrUpdateParams extends DatabasePathParams {
  body: Database;
  apiVersion?: string;
}

/** Options accepted by `Databases_Update`. */
export interface UpdateParams extends DatabasePathParams {
  body: DatabaseUpdate;
  apiVersion?: string;
}

/** Options accepted by `Databases_Export`. */
export interface ExportParams extends DatabasePathParams {
  body: ImportExportDatabaseDefinition;
  apiVersion?: string;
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
const DEFAULT_API_VERSION = "2017-03-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const SQL_SERVERS_PREFIX = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure SQL Database management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const databases = await client.databasesListByServer({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serverName: "srv",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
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

  /** `GET .../servers/{serverName}/databases` — gets a list of databases. */
  async databasesListByServer(
    params: ListDatabasesParams,
    options: RequestOptions = {}
  ): Promise<DatabaseListResult> {
    return this.request<DatabaseListResult>(
      "GET",
      `${this.serverPath(params)}/databases`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../elasticPools/{elasticPoolName}/databases` — lists databases in an elastic pool. */
  async databasesListByElasticPool(
    params: ListByElasticPoolParams,
    options: RequestOptions = {}
  ): Promise<DatabaseListResult> {
    return this.request<DatabaseListResult>(
      "GET",
      `${this.serverPath(params)}/elasticPools/${encodeSegment(params.elasticPoolName, "elasticPoolName")}/databases`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../databases/{databaseName}` — gets a database. */
  async databasesGet(params: DatabaseParams, options: RequestOptions = {}): Promise<Database> {
    return this.request<Database>(
      "GET",
      this.databasePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../databases/{databaseName}` — creates a new database or updates an existing one. */
  async databasesCreateOrUpdate(
    params: CreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<Database> {
    return this.request<Database>(
      "PUT",
      this.databasePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PATCH .../databases/{databaseName}` — updates an existing database. */
  async databasesUpdate(params: UpdateParams, options: RequestOptions = {}): Promise<Database> {
    return this.request<Database>(
      "PATCH",
      this.databasePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE .../databases/{databaseName}` — deletes the database. */
  async databasesDelete(params: DatabaseParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.databasePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../databases/{databaseName}/export` — exports a database. */
  async databasesExport(
    params: ExportParams,
    options: RequestOptions = {}
  ): Promise<ImportExportOperationResult> {
    return this.request<ImportExportOperationResult>(
      "POST",
      `${this.databasePath(params)}/export`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `POST .../databases/{databaseName}/pause` — pauses a database. */
  async databasesPause(params: DatabaseParams, options: RequestOptions = {}): Promise<Database> {
    return this.request<Database>(
      "POST",
      `${this.databasePath(params)}/pause`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../databases/{databaseName}/resume` — resumes a database. */
  async databasesResume(params: DatabaseParams, options: RequestOptions = {}): Promise<Database> {
    return this.request<Database>(
      "POST",
      `${this.databasePath(params)}/resume`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private serverPath(params: ServerPathParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      `/providers/Microsoft.Sql/servers/${encodeSegment(params.serverName, "serverName")}`
    );
  }

  private databasePath(params: DatabasePathParams): string {
    return `${this.serverPath(params)}/databases/${encodeSegment(params.databaseName, "databaseName")}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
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
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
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

/** The path prefix shared by every operation of this document. */
export const SQL_SERVERS_PATH_PREFIX = SQL_SERVERS_PREFIX;
