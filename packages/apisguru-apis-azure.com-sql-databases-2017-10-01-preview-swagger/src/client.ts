/**
 * Zero-dependency TypeScript SDK for the Azure SQL Database management API
 * (`apisguru-apis-azure.com-sql-databases-2017-10-01-preview-swagger`).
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/move",
    operationId: "Databases_Rename",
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
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/upgradeDataWarehouse",
    operationId: "Databases_UpgradeDataWarehouse",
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
  readonly name: string;
  readonly tier?: string;
  readonly size?: string;
  readonly family?: string;
  readonly capacity?: number;
}

/** Properties of a database resource. */
export interface DatabaseProperties {
  readonly collation?: string;
  readonly catalogCollation?: string;
  readonly createMode?: string;
  readonly creationDate?: string;
  readonly currentServiceObjectiveName?: string;
  readonly currentSku?: Sku;
  readonly databaseId?: string;
  readonly defaultSecondaryLocation?: string;
  readonly earliestRestoreDate?: string;
  readonly elasticPoolId?: string;
  readonly failoverGroupId?: string;
  readonly licenseType?: string;
  readonly longTermRetentionBackupResourceId?: string;
  readonly maxLogSizeBytes?: number;
  readonly maxSizeBytes?: number;
  readonly minCapacity?: number;
  readonly pausedDate?: string;
  readonly readReplicaCount?: number;
  readonly readScale?: string;
  readonly recoverableDatabaseId?: string;
  readonly recoveryServicesRecoveryPointId?: string;
  readonly requestedServiceObjectiveName?: string;
  readonly restorableDroppedDatabaseId?: string;
  readonly restorePointInTime?: string;
  readonly resumedDate?: string;
  readonly sampleName?: string;
  readonly sourceDatabaseDeletionDate?: string;
  readonly sourceDatabaseId?: string;
  readonly status?: string;
  readonly zoneRedundant?: boolean;
  readonly autoPauseDelay?: number;
}

/** A database resource. */
export interface Database {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location: string;
  readonly tags?: Record<string, string>;
  readonly kind?: string;
  readonly managedBy?: string;
  readonly sku?: Sku;
  readonly properties?: DatabaseProperties;
}

/** A database resource as accepted by `PATCH`. */
export interface DatabaseUpdate {
  readonly tags?: Record<string, string>;
  readonly sku?: Sku;
  readonly properties?: DatabaseProperties;
}

/** A list of databases. */
export interface DatabaseListResult {
  readonly value?: readonly Database[];
  readonly nextLink?: string;
}

/** Contains the information necessary to perform a resource move (rename). */
export interface ResourceMoveDefinition {
  readonly id: string;
}

/** Path parameters shared by every operation of the API. */
export interface ResourceGroupScope {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serverName: string;
}

/** Path parameters identifying a single database. */
export interface DatabaseScope extends ResourceGroupScope {
  readonly databaseName: string;
}

/** Path parameters identifying an elastic pool. */
export interface ElasticPoolScope extends ResourceGroupScope {
  readonly elasticPoolName: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query parameter (default `2017-10-01-preview`). */
  apiVersion?: string;
  /** Optional bearer token sent as `Authorization: Bearer <token>`. */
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
const DEFAULT_API_VERSION = "2017-10-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM = /\{([A-Za-z0-9_]+)\}/g;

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

function expandPath(template: string, params: Record<string, string>): string {
  return template.replace(PATH_PARAM, (match, name: string) => {
    const value = params[name];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter "${name}" for ${template}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure SQL Database management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN, subscriptionId: "..." });
 * const databases = await client.databasesListByServer({ subscriptionId, resourceGroupName, serverName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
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
    scope: ResourceGroupScope,
    options: RequestOptions = {}
  ): Promise<DatabaseListResult> {
    return this.request<DatabaseListResult>(
      "GET",
      expandPath(SDK_ENDPOINTS[0]?.path ?? "", { ...scope }),
      {},
      options
    );
  }

  /** `DELETE .../databases/{databaseName}` — deletes the database. */
  async databasesDelete(scope: DatabaseScope, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", expandPath(SDK_ENDPOINTS[1]?.path ?? "", { ...scope }), {}, options);
  }

  /** `GET .../databases/{databaseName}` — gets a database. */
  async databasesGet(scope: DatabaseScope, options: RequestOptions = {}): Promise<Database> {
    return this.request<Database>("GET", expandPath(SDK_ENDPOINTS[2]?.path ?? "", { ...scope }), {}, options);
  }

  /** `PATCH .../databases/{databaseName}` — updates an existing database. */
  async databasesUpdate(
    scope: DatabaseScope,
    body: DatabaseUpdate,
    options: RequestOptions = {}
  ): Promise<Database> {
    return this.request<Database>(
      "PATCH",
      expandPath(SDK_ENDPOINTS[3]?.path ?? "", { ...scope }),
      {},
      options,
      body
    );
  }

  /** `PUT .../databases/{databaseName}` — creates or updates a database. */
  async databasesCreateOrUpdate(
    scope: DatabaseScope,
    body: Database,
    options: RequestOptions = {}
  ): Promise<Database> {
    return this.request<Database>(
      "PUT",
      expandPath(SDK_ENDPOINTS[4]?.path ?? "", { ...scope }),
      {},
      options,
      body
    );
  }

  /** `POST .../databases/{databaseName}/move` — renames a database. */
  async databasesRename(
    scope: DatabaseScope,
    body: ResourceMoveDefinition,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "POST",
      expandPath(SDK_ENDPOINTS[5]?.path ?? "", { ...scope }),
      {},
      options,
      body
    );
  }

  /** `POST .../databases/{databaseName}/pause` — pauses a database. */
  async databasesPause(scope: DatabaseScope, options: RequestOptions = {}): Promise<Database> {
    return this.request<Database>("POST", expandPath(SDK_ENDPOINTS[6]?.path ?? "", { ...scope }), {}, options);
  }

  /** `POST .../databases/{databaseName}/resume` — resumes a database. */
  async databasesResume(scope: DatabaseScope, options: RequestOptions = {}): Promise<Database> {
    return this.request<Database>("POST", expandPath(SDK_ENDPOINTS[7]?.path ?? "", { ...scope }), {}, options);
  }

  /** `POST .../databases/{databaseName}/upgradeDataWarehouse` — upgrades a data warehouse. */
  async databasesUpgradeDataWarehouse(scope: DatabaseScope, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "POST",
      expandPath(SDK_ENDPOINTS[8]?.path ?? "", { ...scope }),
      {},
      options
    );
  }

  /** `GET .../elasticPools/{elasticPoolName}/databases` — lists databases in an elastic pool. */
  async databasesListByElasticPool(
    scope: ElasticPoolScope,
    options: RequestOptions = {}
  ): Promise<DatabaseListResult> {
    return this.request<DatabaseListResult>(
      "GET",
      expandPath(SDK_ENDPOINTS[9]?.path ?? "", { ...scope }),
      {},
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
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
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
        });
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
