/**
 * Zero-dependency TypeScript SDK for the Azure SQL Database management API
 * (`apisguru-apis-azure.com-sql-databases-2019-06-01-preview-swagger`).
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/failover",
    operationId: "Databases_Failover",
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
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/inaccessibleDatabases",
    operationId: "Databases_ListInaccessibleByServer",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** ARM resource envelope shared by every Azure SQL Database resource. */
export interface ArmResource {
  id?: string;
  name?: string;
  type?: string;
}

/** ARM tracked top level resource. */
export interface TrackedResource extends ArmResource {
  location: string;
  tags?: Record<string, string>;
}

/** An ARM Resource SKU. */
export interface Sku {
  name: string;
  capacity?: number;
  family?: string;
  size?: string;
  tier?: string;
}

/** The database's mutable and read-only properties. */
export interface DatabaseProperties {
  autoPauseDelay?: number;
  catalogCollation?: "DATABASE_DEFAULT" | "SQL_Latin1_General_CP1_CI_AS";
  collation?: string;
  createMode?:
    | "Default"
    | "Copy"
    | "Secondary"
    | "PointInTimeRestore"
    | "Restore"
    | "Recovery"
    | "RestoreExternalBackup"
    | "RestoreExternalBackupSecondary"
    | "RestoreLongTermRetentionBackup"
    | "OnlineSecondary";
  creationDate?: string;
  currentServiceObjectiveName?: string;
  currentSku?: Sku;
  databaseId?: string;
  defaultSecondaryLocation?: string;
  earliestRestoreDate?: string;
  elasticPoolId?: string;
  failoverGroupId?: string;
  licenseType?: "LicenseIncluded" | "BasePrice";
  longTermRetentionBackupResourceId?: string;
  maxLogSizeBytes?: number;
  maxSizeBytes?: number;
  minCapacity?: number;
  pausedDate?: string;
  readReplicaCount?: number;
  readScale?: "Enabled" | "Disabled";
  recoverableDatabaseId?: string;
  recoveryServicesRecoveryPointId?: string;
  requestedServiceObjectiveName?: string;
  restorableDroppedDatabaseId?: string;
  restorePointInTime?: string;
  resumedDate?: string;
  sampleName?: "AdventureWorksLT" | "WideWorldImportersStd" | "WideWorldImportersFull";
  sourceDatabaseDeletionDate?: string;
  sourceDatabaseId?: string;
  status?: string;
  storageAccountType?: "GRS" | "LRS" | "ZRS";
  zoneRedundant?: boolean;
}

/** A database resource. */
export interface Database extends TrackedResource {
  kind?: string;
  managedBy?: string;
  properties?: DatabaseProperties;
  sku?: Sku;
}

/** A database resource update payload. */
export interface DatabaseUpdate {
  properties?: DatabaseProperties;
  sku?: Sku;
  tags?: Record<string, string>;
}

/** A list of databases. */
export interface DatabaseListResult {
  nextLink?: string;
  value?: Database[];
}

/** Contains the information necessary to perform a resource move (rename). */
export interface ResourceMoveDefinition {
  id: string;
}

/** The ARM error body returned for failed requests. */
export interface ArmErrorResponseBody {
  code?: string;
  message?: string;
}

/** The ARM error envelope returned for failed requests. */
export interface ArmErrorResponse {
  error?: ArmErrorResponseBody;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** ARM API version, defaults to `2019-06-01-preview`. */
  apiVersion?: string;
  /** Default subscription id used by subscription-scoped operations. */
  subscriptionId?: string;
  /** Default resource group used by resource-group-scoped operations. */
  resourceGroupName?: string;
  /** Default logical server name used by server-scoped operations. */
  serverName?: string;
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

/** Scope shared by every server-scoped operation. */
export interface ServerScope {
  subscriptionId?: string;
  resourceGroupName?: string;
  serverName?: string;
}

/** Scope shared by every database-scoped operation. */
export interface DatabaseScope extends ServerScope {
  databaseName: string;
}

/** Options accepted by `Databases_Failover`. */
export interface FailoverOptions extends DatabaseScope {
  replicaType?: "Primary" | "ReadableSecondary";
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

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (/[\r\n]/.test(raw)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (raw.includes("..") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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
 * const client = new OrchidClient({
 *   subscriptionId: "00000000-0000-0000-0000-000000000000",
 *   resourceGroupName: "my-rg",
 *   serverName: "my-server",
 * });
 * const databases = await client.listByServer();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  readonly resourceGroupName: string | undefined;
  readonly serverName: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.resourceGroupName = options.resourceGroupName;
    this.serverName = options.serverName;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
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

  private required(provided: string | undefined, fallback: string | undefined, name: string): string {
    const resolved = provided ?? fallback;
    if (!resolved) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return resolved;
  }

  private serverPath(scope: ServerScope): string {
    const subscription = this.required(scope.subscriptionId, this.subscriptionId, "subscriptionId");
    const resourceGroup = this.required(scope.resourceGroupName, this.resourceGroupName, "resourceGroupName");
    const server = this.required(scope.serverName, this.serverName, "serverName");
    return `/subscriptions/${encodeSegment(subscription)}/resourceGroups/${encodeSegment(
      resourceGroup
    )}/providers/Microsoft.Sql/servers/${encodeSegment(server)}`;
  }

  private databasePath(scope: DatabaseScope): string {
    return `${this.serverPath(scope)}/databases/${encodeSegment(scope.databaseName)}`;
  }

  /** `GET .../servers/{serverName}/databases` — gets a list of databases. */
  async listByServer(scope: ServerScope = {}, options: RequestOptions = {}): Promise<DatabaseListResult> {
    return this.request<DatabaseListResult>("GET", `${this.serverPath(scope)}/databases`, {}, undefined, options);
  }

  /** `DELETE .../databases/{databaseName}` — deletes the database. */
  async deleteDatabase(scope: DatabaseScope, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.databasePath(scope), {}, undefined, options);
  }

  /** `GET .../databases/{databaseName}` — gets a database. */
  async getDatabase(scope: DatabaseScope, options: RequestOptions = {}): Promise<Database> {
    return this.request<Database>("GET", this.databasePath(scope), {}, undefined, options);
  }

  /** `PATCH .../databases/{databaseName}` — updates an existing database. */
  async updateDatabase(scope: DatabaseScope, body: DatabaseUpdate, options: RequestOptions = {}): Promise<Database> {
    return this.request<Database>("PATCH", this.databasePath(scope), {}, body, options);
  }

  /** `PUT .../databases/{databaseName}` — creates a new database or updates an existing one. */
  async createOrUpdateDatabase(scope: DatabaseScope, body: Database, options: RequestOptions = {}): Promise<Database> {
    return this.request<Database>("PUT", this.databasePath(scope), {}, body, options);
  }

  /** `POST .../databases/{databaseName}/failover` — failovers a database. */
  async failoverDatabase(scope: FailoverOptions, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "POST",
      `${this.databasePath(scope)}/failover`,
      { replicaType: scope.replicaType },
      undefined,
      options
    );
  }

  /** `POST .../databases/{databaseName}/move` — renames a database. */
  async renameDatabase(scope: DatabaseScope, body: ResourceMoveDefinition, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("POST", `${this.databasePath(scope)}/move`, {}, body, options);
  }

  /** `POST .../databases/{databaseName}/pause` — pauses a database. */
  async pauseDatabase(scope: DatabaseScope, options: RequestOptions = {}): Promise<Database | undefined> {
    return this.request<Database | undefined>("POST", `${this.databasePath(scope)}/pause`, {}, undefined, options);
  }

  /** `POST .../databases/{databaseName}/resume` — resumes a database. */
  async resumeDatabase(scope: DatabaseScope, options: RequestOptions = {}): Promise<Database | undefined> {
    return this.request<Database | undefined>("POST", `${this.databasePath(scope)}/resume`, {}, undefined, options);
  }

  /** `POST .../databases/{databaseName}/upgradeDataWarehouse` — upgrades a data warehouse. */
  async upgradeDataWarehouse(scope: DatabaseScope, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("POST", `${this.databasePath(scope)}/upgradeDataWarehouse`, {}, undefined, options);
  }

  /** `GET .../elasticPools/{elasticPoolName}/databases` — list databases in an elastic pool. */
  async listByElasticPool(
    elasticPoolName: string,
    scope: ServerScope = {},
    options: RequestOptions = {}
  ): Promise<DatabaseListResult> {
    return this.request<DatabaseListResult>(
      "GET",
      `${this.serverPath(scope)}/elasticPools/${encodeSegment(elasticPoolName)}/databases`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../servers/{serverName}/inaccessibleDatabases` — list inaccessible databases. */
  async listInaccessibleByServer(scope: ServerScope = {}, options: RequestOptions = {}): Promise<DatabaseListResult> {
    return this.request<DatabaseListResult>(
      "GET",
      `${this.serverPath(scope)}/inaccessibleDatabases`,
      {},
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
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
