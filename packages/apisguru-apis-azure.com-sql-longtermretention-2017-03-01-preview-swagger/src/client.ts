/**
 * Zero-dependency TypeScript SDK for the Azure SQL long-term retention
 * management API (`apisguru-apis-azure.com-sql-longtermretention-2017-03-01-preview-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationName}/longTermRetentionBackups",
    operationId: "LongTermRetentionBackups_ListByLocation",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationName}/longTermRetentionServers/{longTermRetentionServerName}/longTermRetentionBackups",
    operationId: "LongTermRetentionBackups_ListByServer",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationName}/longTermRetentionServers/{longTermRetentionServerName}/longTermRetentionDatabases/{longTermRetentionDatabaseName}/longTermRetentionBackups",
    operationId: "LongTermRetentionBackups_ListByDatabase",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationName}/longTermRetentionServers/{longTermRetentionServerName}/longTermRetentionDatabases/{longTermRetentionDatabaseName}/longTermRetentionBackups/{backupName}",
    operationId: "LongTermRetentionBackups_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationName}/longTermRetentionServers/{longTermRetentionServerName}/longTermRetentionDatabases/{longTermRetentionDatabaseName}/longTermRetentionBackups/{backupName}",
    operationId: "LongTermRetentionBackups_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/locations/{locationName}/longTermRetentionBackups",
    operationId: "LongTermRetentionBackups_ListByResourceGroupLocation",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/locations/{locationName}/longTermRetentionServers/{longTermRetentionServerName}/longTermRetentionBackups",
    operationId: "LongTermRetentionBackups_ListByResourceGroupServer",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/locations/{locationName}/longTermRetentionServers/{longTermRetentionServerName}/longTermRetentionDatabases/{longTermRetentionDatabaseName}/longTermRetentionBackups",
    operationId: "LongTermRetentionBackups_ListByResourceGroupDatabase",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/locations/{locationName}/longTermRetentionServers/{longTermRetentionServerName}/longTermRetentionDatabases/{longTermRetentionDatabaseName}/longTermRetentionBackups/{backupName}",
    operationId: "LongTermRetentionBackups_DeleteByResourceGroup",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/locations/{locationName}/longTermRetentionServers/{longTermRetentionServerName}/longTermRetentionDatabases/{longTermRetentionDatabaseName}/longTermRetentionBackups/{backupName}",
    operationId: "LongTermRetentionBackups_GetByResourceGroup",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/backupLongTermRetentionPolicies",
    operationId: "BackupLongTermRetentionPolicies_ListByDatabase",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/backupLongTermRetentionPolicies/{policyName}",
    operationId: "BackupLongTermRetentionPolicies_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/backupLongTermRetentionPolicies/{policyName}",
    operationId: "BackupLongTermRetentionPolicies_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Database state filter accepted by the backup listing operations. */
export type DatabaseState = "All" | "Live" | "Deleted";

/** Properties of a long term retention backup. */
export interface LongTermRetentionBackupProperties {
  readonly backupExpirationTime?: string;
  readonly backupTime?: string;
  readonly databaseDeletionTime?: string;
  readonly databaseName?: string;
  readonly serverCreateTime?: string;
  readonly serverName?: string;
}

/** A long term retention backup. */
export interface LongTermRetentionBackup {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: LongTermRetentionBackupProperties;
}

/** A page of long term retention backups. */
export interface LongTermRetentionBackupListResult {
  readonly value?: readonly LongTermRetentionBackup[];
  readonly nextLink?: string;
}

/** Properties of a long term retention policy. */
export interface LongTermRetentionPolicyProperties {
  readonly monthlyRetention?: string;
  readonly weekOfYear?: number;
  readonly weeklyRetention?: string;
  readonly yearlyRetention?: string;
}

/** A database backup long term retention policy resource. */
export interface BackupLongTermRetentionPolicy {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: LongTermRetentionPolicyProperties;
}

/** Optional filters shared by every backup listing operation. */
export interface ListBackupsOptions {
  onlyLatestPerDatabase?: boolean;
  databaseState?: DatabaseState;
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription id used when a method does not receive one. */
  subscriptionId?: string;
  /** `api-version` query value (default `2017-03-01-preview`). */
  apiVersion?: string;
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
const DEFAULT_API_VERSION = "2017-03-01-preview";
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

function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => {
    const value = values[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure SQL long term retention management API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "0000..." });
 * const backups = await client.listByLocation("japaneast");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId;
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

  private sub(explicit: string | undefined): string {
    const value = explicit ?? this.subscriptionId;
    if (value === undefined || value.length === 0) {
      throw new Error("Missing subscriptionId");
    }
    return value;
  }

  private listQuery(options: ListBackupsOptions): Record<string, QueryValue> {
    return {
      onlyLatestPerDatabase: options.onlyLatestPerDatabase,
      databaseState: options.databaseState,
      "api-version": this.apiVersion,
    };
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationName}/longTermRetentionBackups` */
  listByLocation(
    locationName: string,
    options: ListBackupsOptions = {},
    subscriptionId?: string
  ): Promise<LongTermRetentionBackupListResult> {
    const path = fillPath(SDK_ENDPOINTS[0]?.path ?? "", { subscriptionId: this.sub(subscriptionId), locationName });
    return this.request<LongTermRetentionBackupListResult>("GET", path, this.listQuery(options), options.signal);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationName}/longTermRetentionServers/{longTermRetentionServerName}/longTermRetentionBackups` */
  listByServer(
    locationName: string,
    longTermRetentionServerName: string,
    options: ListBackupsOptions = {},
    subscriptionId?: string
  ): Promise<LongTermRetentionBackupListResult> {
    const path = fillPath(SDK_ENDPOINTS[1]?.path ?? "", {
      subscriptionId: this.sub(subscriptionId),
      locationName,
      longTermRetentionServerName,
    });
    return this.request<LongTermRetentionBackupListResult>("GET", path, this.listQuery(options), options.signal);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationName}/longTermRetentionServers/{longTermRetentionServerName}/longTermRetentionDatabases/{longTermRetentionDatabaseName}/longTermRetentionBackups` */
  listByDatabase(
    locationName: string,
    longTermRetentionServerName: string,
    longTermRetentionDatabaseName: string,
    options: ListBackupsOptions = {},
    subscriptionId?: string
  ): Promise<LongTermRetentionBackupListResult> {
    const path = fillPath(SDK_ENDPOINTS[2]?.path ?? "", {
      subscriptionId: this.sub(subscriptionId),
      locationName,
      longTermRetentionServerName,
      longTermRetentionDatabaseName,
    });
    return this.request<LongTermRetentionBackupListResult>("GET", path, this.listQuery(options), options.signal);
  }

  /** `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationName}/longTermRetentionServers/{longTermRetentionServerName}/longTermRetentionDatabases/{longTermRetentionDatabaseName}/longTermRetentionBackups/{backupName}` */
  async delete(
    locationName: string,
    longTermRetentionServerName: string,
    longTermRetentionDatabaseName: string,
    backupName: string,
    options: RequestOptions = {},
    subscriptionId?: string
  ): Promise<void> {
    const path = fillPath(SDK_ENDPOINTS[3]?.path ?? "", {
      subscriptionId: this.sub(subscriptionId),
      locationName,
      longTermRetentionServerName,
      longTermRetentionDatabaseName,
      backupName,
    });
    await this.request<unknown>("DELETE", path, { "api-version": this.apiVersion }, options.signal);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationName}/longTermRetentionServers/{longTermRetentionServerName}/longTermRetentionDatabases/{longTermRetentionDatabaseName}/longTermRetentionBackups/{backupName}` */
  get(
    locationName: string,
    longTermRetentionServerName: string,
    longTermRetentionDatabaseName: string,
    backupName: string,
    options: RequestOptions = {},
    subscriptionId?: string
  ): Promise<LongTermRetentionBackup> {
    const path = fillPath(SDK_ENDPOINTS[4]?.path ?? "", {
      subscriptionId: this.sub(subscriptionId),
      locationName,
      longTermRetentionServerName,
      longTermRetentionDatabaseName,
      backupName,
    });
    return this.request<LongTermRetentionBackup>("GET", path, { "api-version": this.apiVersion }, options.signal);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/locations/{locationName}/longTermRetentionBackups` */
  listByResourceGroupLocation(
    resourceGroupName: string,
    locationName: string,
    options: ListBackupsOptions = {},
    subscriptionId?: string
  ): Promise<LongTermRetentionBackupListResult> {
    const path = fillPath(SDK_ENDPOINTS[5]?.path ?? "", {
      subscriptionId: this.sub(subscriptionId),
      resourceGroupName,
      locationName,
    });
    return this.request<LongTermRetentionBackupListResult>("GET", path, this.listQuery(options), options.signal);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/locations/{locationName}/longTermRetentionServers/{longTermRetentionServerName}/longTermRetentionBackups` */
  listByResourceGroupServer(
    resourceGroupName: string,
    locationName: string,
    longTermRetentionServerName: string,
    options: ListBackupsOptions = {},
    subscriptionId?: string
  ): Promise<LongTermRetentionBackupListResult> {
    const path = fillPath(SDK_ENDPOINTS[6]?.path ?? "", {
      subscriptionId: this.sub(subscriptionId),
      resourceGroupName,
      locationName,
      longTermRetentionServerName,
    });
    return this.request<LongTermRetentionBackupListResult>("GET", path, this.listQuery(options), options.signal);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/locations/{locationName}/longTermRetentionServers/{longTermRetentionServerName}/longTermRetentionDatabases/{longTermRetentionDatabaseName}/longTermRetentionBackups` */
  listByResourceGroupDatabase(
    resourceGroupName: string,
    locationName: string,
    longTermRetentionServerName: string,
    longTermRetentionDatabaseName: string,
    options: ListBackupsOptions = {},
    subscriptionId?: string
  ): Promise<LongTermRetentionBackupListResult> {
    const path = fillPath(SDK_ENDPOINTS[7]?.path ?? "", {
      subscriptionId: this.sub(subscriptionId),
      resourceGroupName,
      locationName,
      longTermRetentionServerName,
      longTermRetentionDatabaseName,
    });
    return this.request<LongTermRetentionBackupListResult>("GET", path, this.listQuery(options), options.signal);
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/locations/{locationName}/longTermRetentionServers/{longTermRetentionServerName}/longTermRetentionDatabases/{longTermRetentionDatabaseName}/longTermRetentionBackups/{backupName}` */
  async deleteByResourceGroup(
    resourceGroupName: string,
    locationName: string,
    longTermRetentionServerName: string,
    longTermRetentionDatabaseName: string,
    backupName: string,
    options: RequestOptions = {},
    subscriptionId?: string
  ): Promise<void> {
    const path = fillPath(SDK_ENDPOINTS[8]?.path ?? "", {
      subscriptionId: this.sub(subscriptionId),
      resourceGroupName,
      locationName,
      longTermRetentionServerName,
      longTermRetentionDatabaseName,
      backupName,
    });
    await this.request<unknown>("DELETE", path, { "api-version": this.apiVersion }, options.signal);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/locations/{locationName}/longTermRetentionServers/{longTermRetentionServerName}/longTermRetentionDatabases/{longTermRetentionDatabaseName}/longTermRetentionBackups/{backupName}` */
  getByResourceGroup(
    resourceGroupName: string,
    locationName: string,
    longTermRetentionServerName: string,
    longTermRetentionDatabaseName: string,
    backupName: string,
    options: RequestOptions = {},
    subscriptionId?: string
  ): Promise<LongTermRetentionBackup> {
    const path = fillPath(SDK_ENDPOINTS[9]?.path ?? "", {
      subscriptionId: this.sub(subscriptionId),
      resourceGroupName,
      locationName,
      longTermRetentionServerName,
      longTermRetentionDatabaseName,
      backupName,
    });
    return this.request<LongTermRetentionBackup>("GET", path, { "api-version": this.apiVersion }, options.signal);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/backupLongTermRetentionPolicies` */
  listPolicies(
    resourceGroupName: string,
    serverName: string,
    databaseName: string,
    options: RequestOptions = {},
    subscriptionId?: string
  ): Promise<BackupLongTermRetentionPolicy> {
    const path = fillPath(SDK_ENDPOINTS[10]?.path ?? "", {
      subscriptionId: this.sub(subscriptionId),
      resourceGroupName,
      serverName,
      databaseName,
    });
    return this.request<BackupLongTermRetentionPolicy>(
      "GET",
      path,
      { "api-version": this.apiVersion },
      options.signal
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/backupLongTermRetentionPolicies/{policyName}` */
  getPolicy(
    resourceGroupName: string,
    serverName: string,
    databaseName: string,
    policyName: string,
    options: RequestOptions = {},
    subscriptionId?: string
  ): Promise<BackupLongTermRetentionPolicy> {
    const path = fillPath(SDK_ENDPOINTS[11]?.path ?? "", {
      subscriptionId: this.sub(subscriptionId),
      resourceGroupName,
      serverName,
      databaseName,
      policyName,
    });
    return this.request<BackupLongTermRetentionPolicy>(
      "GET",
      path,
      { "api-version": this.apiVersion },
      options.signal
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/backupLongTermRetentionPolicies/{policyName}` */
  createOrUpdatePolicy(
    resourceGroupName: string,
    serverName: string,
    databaseName: string,
    policyName: string,
    body: BackupLongTermRetentionPolicy,
    options: RequestOptions = {},
    subscriptionId?: string
  ): Promise<BackupLongTermRetentionPolicy> {
    const path = fillPath(SDK_ENDPOINTS[12]?.path ?? "", {
      subscriptionId: this.sub(subscriptionId),
      resourceGroupName,
      serverName,
      databaseName,
      policyName,
    });
    return this.request<BackupLongTermRetentionPolicy>(
      "PUT",
      path,
      { "api-version": this.apiVersion },
      options.signal,
      body
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    signal: AbortSignal | undefined,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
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
        signal?.removeEventListener("abort", forwardAbort);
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
