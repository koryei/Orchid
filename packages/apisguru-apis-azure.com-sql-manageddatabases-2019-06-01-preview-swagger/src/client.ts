/**
 * Zero-dependency TypeScript SDK for the Azure SQL Managed Databases API
 * (`apisguru-apis-azure.com-sql-manageddatabases-2019-06-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const INSTANCE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `${INSTANCE_BASE}/databases`, operationId: "ManagedDatabases_ListByInstance" },
  { method: "DELETE", path: `${INSTANCE_BASE}/databases/{databaseName}`, operationId: "ManagedDatabases_Delete" },
  { method: "GET", path: `${INSTANCE_BASE}/databases/{databaseName}`, operationId: "ManagedDatabases_Get" },
  { method: "PATCH", path: `${INSTANCE_BASE}/databases/{databaseName}`, operationId: "ManagedDatabases_Update" },
  {
    method: "PUT",
    path: `${INSTANCE_BASE}/databases/{databaseName}`,
    operationId: "ManagedDatabases_CreateOrUpdate",
  },
  {
    method: "POST",
    path: `${INSTANCE_BASE}/databases/{databaseName}/completeRestore`,
    operationId: "ManagedDatabases_CompleteRestore",
  },
  {
    method: "GET",
    path: `${INSTANCE_BASE}/inaccessibleManagedDatabases`,
    operationId: "ManagedDatabases_ListInaccessibleByInstance",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated routes. */
export type PathValue = string | number | boolean;

/** Managed database create mode. */
export type ManagedDatabaseCreateMode =
  | "Default"
  | "RestoreExternalBackup"
  | "PointInTimeRestore"
  | "Recovery";

/** Status of a managed database. */
export type ManagedDatabaseStatus =
  | "Online"
  | "Offline"
  | "Shutdown"
  | "Creating"
  | "Inaccessible"
  | "Restoring"
  | "Updating";

/** Collation of the metadata catalog. */
export type CatalogCollationType = "DATABASE_DEFAULT" | "SQL_Latin1_General_CP1_CI_AS";

/** ARM resource. */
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

/** A managed database update payload. */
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
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  readonly apiVersion?: string;
}

/** Subscription + resource group + managed instance scoped parameters. */
export interface InstanceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly managedInstanceName: string;
}

/** Subscription + resource group + managed instance + database scoped parameters. */
export interface DatabaseParams extends InstanceParams {
  readonly databaseName: string;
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
const DEFAULT_API_VERSION = "2019-06-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_TRAVERSAL = /(^|[\\/])\.\.([\\/]|$)/;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (PATH_TRAVERSAL.test(raw) || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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

/**
 * Typed client for the Azure SQL Managed Databases API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const databases = await client.managedDatabasesListByInstance({
 *   subscriptionId,
 *   resourceGroupName,
 *   managedInstanceName,
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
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

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../managedInstances/{managedInstanceName}/databases` — gets a list of managed databases. */
  async managedDatabasesListByInstance(
    params: InstanceParams,
    options: RequestOptions = {}
  ): Promise<ManagedDatabaseListResult> {
    return this.request<ManagedDatabaseListResult>(
      "GET",
      `${INSTANCE_BASE}/databases`,
      this.instancePath(params),
      {},
      options
    );
  }

  /** `DELETE .../databases/{databaseName}` — deletes a managed database. */
  async managedDatabasesDelete(params: DatabaseParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      `${INSTANCE_BASE}/databases/{databaseName}`,
      this.databasePath(params),
      {},
      options
    );
  }

  /** `GET .../databases/{databaseName}` — gets a managed database. */
  async managedDatabasesGet(params: DatabaseParams, options: RequestOptions = {}): Promise<ManagedDatabase> {
    return this.request<ManagedDatabase>(
      "GET",
      `${INSTANCE_BASE}/databases/{databaseName}`,
      this.databasePath(params),
      {},
      options
    );
  }

  /** `PATCH .../databases/{databaseName}` — updates an existing database. */
  async managedDatabasesUpdate(
    params: DatabaseParams,
    body: ManagedDatabaseUpdate,
    options: RequestOptions = {}
  ): Promise<ManagedDatabase> {
    return this.request<ManagedDatabase>(
      "PATCH",
      `${INSTANCE_BASE}/databases/{databaseName}`,
      this.databasePath(params),
      {},
      options,
      body
    );
  }

  /** `PUT .../databases/{databaseName}` — creates a new database or updates an existing database. */
  async managedDatabasesCreateOrUpdate(
    params: DatabaseParams,
    body: ManagedDatabase,
    options: RequestOptions = {}
  ): Promise<ManagedDatabase> {
    return this.request<ManagedDatabase>(
      "PUT",
      `${INSTANCE_BASE}/databases/{databaseName}`,
      this.databasePath(params),
      {},
      options,
      body
    );
  }

  /** `POST .../databases/{databaseName}/completeRestore` — completes the restore operation. */
  async managedDatabasesCompleteRestore(
    params: DatabaseParams,
    body: CompleteDatabaseRestoreDefinition,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      `${INSTANCE_BASE}/databases/{databaseName}/completeRestore`,
      this.databasePath(params),
      {},
      options,
      body
    );
  }

  /** `GET .../managedInstances/{managedInstanceName}/inaccessibleManagedDatabases` — inaccessible databases. */
  async managedDatabasesListInaccessibleByInstance(
    params: InstanceParams,
    options: RequestOptions = {}
  ): Promise<ManagedDatabaseListResult> {
    return this.request<ManagedDatabaseListResult>(
      "GET",
      `${INSTANCE_BASE}/inaccessibleManagedDatabases`,
      this.instancePath(params),
      {},
      options
    );
  }

  private instancePath(params: InstanceParams): Record<string, PathValue> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      managedInstanceName: params.managedInstanceName,
    };
  }

  private databasePath(params: DatabaseParams): Record<string, PathValue> {
    return {
      ...this.instancePath(params),
      databaseName: params.databaseName,
    };
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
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
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
