/**
 * Zero-dependency TypeScript SDK for the Azure SQL Managed Databases API
 * (`apisguru-apis-azure.com-sql-manageddatabases-2017-03-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const INSTANCE_DATABASES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/databases";
const DATABASE_PATH = `${INSTANCE_DATABASES_PATH}/{databaseName}`;
const COMPLETE_RESTORE_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationName}/managedDatabaseRestoreAzureAsyncOperation/{operationId}/completeRestore";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: COMPLETE_RESTORE_PATH, operationId: "ManagedDatabases_CompleteRestore" },
  { method: "GET", path: INSTANCE_DATABASES_PATH, operationId: "ManagedDatabases_ListByInstance" },
  { method: "DELETE", path: DATABASE_PATH, operationId: "ManagedDatabases_Delete" },
  { method: "GET", path: DATABASE_PATH, operationId: "ManagedDatabases_Get" },
  { method: "PATCH", path: DATABASE_PATH, operationId: "ManagedDatabases_Update" },
  { method: "PUT", path: DATABASE_PATH, operationId: "ManagedDatabases_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** ARM base resource fields shared by every tracked resource. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** ARM tracked top level resource. */
export interface TrackedResource extends Resource {
  readonly location: string;
  readonly tags?: Record<string, string>;
}

/** Managed database create mode. */
export type ManagedDatabaseCreateMode =
  | "Default"
  | "RestoreExternalBackup"
  | "PointInTimeRestore"
  | "Recovery";

/** Status of the managed database. */
export type ManagedDatabaseStatus =
  | "Online"
  | "Offline"
  | "Shutdown"
  | "Creating"
  | "Inaccessible"
  | "Updating";

/** Collation of the metadata catalog. */
export type CatalogCollationType = "DATABASE_DEFAULT" | "SQL_Latin1_General_CP1_CI_AS";

/** The managed database's properties. */
export interface ManagedDatabaseProperties {
  readonly catalogCollation?: CatalogCollationType;
  readonly collation?: string;
  readonly createMode?: ManagedDatabaseCreateMode;
  readonly creationDate?: string;
  readonly defaultSecondaryLocation?: string;
  readonly earliestRestorePoint?: string;
  readonly failoverGroupId?: string;
  readonly recoverableDatabaseId?: string;
  readonly restorableDroppedDatabaseId?: string;
  readonly restorePointInTime?: string;
  readonly sourceDatabaseId?: string;
  readonly status?: ManagedDatabaseStatus;
  readonly storageContainerSasToken?: string;
  readonly storageContainerUri?: string;
}

/** A managed database resource. */
export interface ManagedDatabase extends TrackedResource {
  readonly properties?: ManagedDatabaseProperties;
}

/** An managed database update. */
export interface ManagedDatabaseUpdate {
  readonly properties?: ManagedDatabaseProperties;
  readonly tags?: Record<string, string>;
}

/** A list of managed databases. */
export interface ManagedDatabaseListResult {
  readonly nextLink?: string;
  readonly value?: readonly ManagedDatabase[];
}

/** Contains the information necessary to perform a complete database restore operation. */
export interface CompleteDatabaseRestoreDefinition {
  readonly lastBackupName: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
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

/** Options accepted by `ManagedDatabases_CompleteRestore`. */
export interface CompleteRestoreParams {
  subscriptionId: string;
  locationName: string;
  operationId: string;
  body: CompleteDatabaseRestoreDefinition;
  apiVersion?: string;
}

/** Options accepted by `ManagedDatabases_ListByInstance`. */
export interface ListByInstanceParams {
  subscriptionId: string;
  resourceGroupName: string;
  managedInstanceName: string;
  apiVersion?: string;
}

/** Options accepted by the per-database operations. */
export interface DatabaseParams {
  subscriptionId: string;
  resourceGroupName: string;
  managedInstanceName: string;
  databaseName: string;
  apiVersion?: string;
}

/** Options accepted by `ManagedDatabases_CreateOrUpdate`. */
export interface CreateOrUpdateParams extends DatabaseParams {
  body: ManagedDatabase;
}

/** Options accepted by `ManagedDatabases_Update`. */
export interface UpdateParams extends DatabaseParams {
  body: ManagedDatabaseUpdate;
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
 * Typed client for the Azure SQL Managed Databases API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const databases = await client.managedDatabasesListByInstance({ ...ids });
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

  /**
   * `POST /subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationName}/managedDatabaseRestoreAzureAsyncOperation/{operationId}/completeRestore`
   * — completes the restore operation on a managed database.
   */
  async managedDatabasesCompleteRestore(
    params: CompleteRestoreParams,
    options: RequestOptions = {}
  ): Promise<void> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/providers/Microsoft.Sql/locations/${encodeSegment(params.locationName, "locationName")}` +
      `/managedDatabaseRestoreAzureAsyncOperation/${encodeSegment(params.operationId, "operationId")}` +
      "/completeRestore";
    await this.request<void>(
      "POST",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET .../managedInstances/{managedInstanceName}/databases` — gets a list of managed databases. */
  async managedDatabasesListByInstance(
    params: ListByInstanceParams,
    options: RequestOptions = {}
  ): Promise<ManagedDatabaseListResult> {
    return this.request<ManagedDatabaseListResult>(
      "GET",
      this.instanceDatabasesPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../databases/{databaseName}` — gets a managed database. */
  async managedDatabasesGet(
    params: DatabaseParams,
    options: RequestOptions = {}
  ): Promise<ManagedDatabase> {
    return this.request<ManagedDatabase>(
      "GET",
      this.databasePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../databases/{databaseName}` — creates a new database or updates an existing database. */
  async managedDatabasesCreateOrUpdate(
    params: CreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<ManagedDatabase> {
    return this.request<ManagedDatabase>(
      "PUT",
      this.databasePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PATCH .../databases/{databaseName}` — updates an existing database. */
  async managedDatabasesUpdate(
    params: UpdateParams,
    options: RequestOptions = {}
  ): Promise<ManagedDatabase> {
    return this.request<ManagedDatabase>(
      "PATCH",
      this.databasePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE .../databases/{databaseName}` — deletes a managed database. */
  async managedDatabasesDelete(
    params: DatabaseParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<void>(
      "DELETE",
      this.databasePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private instanceDatabasesPath(params: ListByInstanceParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      `/providers/Microsoft.Sql/managedInstances/${encodeSegment(params.managedInstanceName, "managedInstanceName")}` +
      "/databases"
    );
  }

  private databasePath(params: DatabaseParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      `/providers/Microsoft.Sql/managedInstances/${encodeSegment(params.managedInstanceName, "managedInstanceName")}` +
      `/databases/${encodeSegment(params.databaseName, "databaseName")}`
    );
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
