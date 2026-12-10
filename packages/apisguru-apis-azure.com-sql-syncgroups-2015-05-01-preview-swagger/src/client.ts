/**
 * Zero-dependency TypeScript SDK for the Azure SQL sync groups management API
 * (`apisguru-apis-azure.com-sql-syncgroups-2015-05-01-preview-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationName}/syncDatabaseIds",
    operationId: "SyncGroups_ListSyncDatabaseIds",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/syncGroups",
    operationId: "SyncGroups_ListByDatabase",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/syncGroups/{syncGroupName}",
    operationId: "SyncGroups_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/syncGroups/{syncGroupName}",
    operationId: "SyncGroups_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/syncGroups/{syncGroupName}",
    operationId: "SyncGroups_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/syncGroups/{syncGroupName}",
    operationId: "SyncGroups_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/syncGroups/{syncGroupName}/cancelSync",
    operationId: "SyncGroups_CancelSync",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/syncGroups/{syncGroupName}/hubSchemas",
    operationId: "SyncGroups_ListHubSchemas",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/syncGroups/{syncGroupName}/logs",
    operationId: "SyncGroups_ListLogs",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/syncGroups/{syncGroupName}/refreshHubSchema",
    operationId: "SyncGroups_RefreshHubSchema",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/syncGroups/{syncGroupName}/triggerSync",
    operationId: "SyncGroups_TriggerSync",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Log type filter accepted by `GET .../logs`. */
export type SyncGroupLogType = "All" | "Error" | "Warning" | "Success";

/** ARM resource envelope shared by every sync group payload. */
export interface ArmResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Properties of a sync group. */
export interface SyncGroupProperties {
  conflictResolutionPolicy?: "HubWin" | "MemberWin";
  hubDatabasePassword?: string;
  hubDatabaseUserName?: string;
  interval?: number;
  readonly lastSyncTime?: string;
  schema?: SyncGroupSchema;
  syncDatabaseId?: string;
  readonly syncState?: "NotReady" | "Error" | "Warning" | "Progressing" | "Good";
}

/** Properties of a sync group schema table column. */
export interface SyncGroupSchemaTableColumn {
  dataSize?: string;
  dataType?: string;
  quotedName?: string;
}

/** Properties of a sync group schema table. */
export interface SyncGroupSchemaTable {
  columns?: SyncGroupSchemaTableColumn[];
  quotedName?: string;
}

/** Properties of a sync group schema. */
export interface SyncGroupSchema {
  masterSyncMemberName?: string;
  tables?: SyncGroupSchemaTable[];
}

/** An Azure SQL Database sync group. */
export interface SyncGroup extends ArmResource {
  properties?: SyncGroupProperties;
}

/** A page of sync groups. */
export interface SyncGroupListResult {
  readonly nextLink?: string;
  readonly value?: SyncGroup[];
}

/** Properties of a sync database id. */
export interface SyncDatabaseIdProperties {
  readonly id?: string;
}

/** A page of sync database ids. */
export interface SyncDatabaseIdListResult {
  readonly nextLink?: string;
  readonly value?: SyncDatabaseIdProperties[];
}

/** Properties of a column in the hub database full schema. */
export interface SyncFullSchemaTableColumn {
  readonly dataSize?: string;
  readonly dataType?: string;
  readonly errorId?: string;
  readonly hasError?: boolean;
  readonly isPrimaryKey?: boolean;
  readonly name?: string;
  readonly quotedName?: string;
}

/** Properties of a table in the hub database full schema. */
export interface SyncFullSchemaTable {
  readonly columns?: SyncFullSchemaTableColumn[];
  readonly errorId?: string;
  readonly hasError?: boolean;
  readonly name?: string;
  readonly quotedName?: string;
}

/** Properties of the hub database full schema. */
export interface SyncFullSchemaProperties {
  readonly lastUpdateTime?: string;
  readonly tables?: SyncFullSchemaTable[];
}

/** A page of hub database schema properties. */
export interface SyncFullSchemaPropertiesListResult {
  readonly nextLink?: string;
  readonly value?: SyncFullSchemaProperties[];
}

/** Properties of a sync group log entry. */
export interface SyncGroupLogProperties {
  readonly details?: string;
  readonly operationStatus?: string;
  readonly source?: string;
  readonly timestamp?: string;
  readonly tracingId?: string;
  readonly type?: SyncGroupLogType;
}

/** A page of sync group log entries. */
export interface SyncGroupLogListResult {
  readonly nextLink?: string;
  readonly value?: SyncGroupLogProperties[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure subscription id used to fill `{subscriptionId}`. */
  subscriptionId?: string;
  /** `api-version` query value (default `2015-05-01-preview`). */
  apiVersion?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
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
  signal?: AbortSignal;
}

/** Parameters for `GET .../logs`. */
export interface ListLogsParams {
  startTime: string;
  endTime: string;
  type: SyncGroupLogType;
  continuationToken?: string;
}

/** Path parameters identifying a sync group. */
export interface SyncGroupPathParams {
  resourceGroupName: string;
  serverName: string;
  databaseName: string;
  syncGroupName: string;
}

/** Path parameters identifying a database. */
export interface DatabasePathParams {
  resourceGroupName: string;
  serverName: string;
  databaseName: string;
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
const DEFAULT_API_VERSION = "2015-05-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const DATABASE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/syncGroups";
const GROUP_PATH = `${DATABASE_PATH}/{syncGroupName}`;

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

function fillPath(template: string, params: Record<string, string | undefined>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure SQL sync groups management API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, token });
 * const page = await client.listByDatabase({ resourceGroupName, serverName, databaseName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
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

  private subscription(): string {
    if (this.subscriptionId === undefined || this.subscriptionId.length === 0) {
      throw new Error("subscriptionId is required to build this request");
    }
    return this.subscriptionId;
  }

  private groupPath(params: SyncGroupPathParams, suffix = ""): string {
    return fillPath(GROUP_PATH, { subscriptionId: this.subscription(), ...params }) + suffix;
  }

  /** `GET .../locations/{locationName}/syncDatabaseIds` — list sync database ids. */
  async listSyncDatabaseIds(
    locationName: string,
    options: RequestOptions = {}
  ): Promise<SyncDatabaseIdListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationName}/syncDatabaseIds",
      { subscriptionId: this.subscription(), locationName }
    );
    return this.request<SyncDatabaseIdListResult>(
      "GET",
      path,
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../databases/{databaseName}/syncGroups` — list sync groups under a database. */
  async listByDatabase(
    params: DatabasePathParams,
    options: RequestOptions = {}
  ): Promise<SyncGroupListResult> {
    const path = fillPath(DATABASE_PATH, { subscriptionId: this.subscription(), ...params });
    return this.request<SyncGroupListResult>(
      "GET",
      path,
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../syncGroups/{syncGroupName}` — get a sync group. */
  async get(params: SyncGroupPathParams, options: RequestOptions = {}): Promise<SyncGroup> {
    return this.request<SyncGroup>(
      "GET",
      this.groupPath(params),
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../syncGroups/{syncGroupName}` — create or update a sync group. */
  async createOrUpdate(
    params: SyncGroupPathParams,
    body: SyncGroup,
    options: RequestOptions = {}
  ): Promise<SyncGroup> {
    return this.request<SyncGroup>(
      "PUT",
      this.groupPath(params),
      { "api-version": this.apiVersion },
      body,
      options
    );
  }

  /** `PATCH .../syncGroups/{syncGroupName}` — update a sync group. */
  async update(
    params: SyncGroupPathParams,
    body: SyncGroup,
    options: RequestOptions = {}
  ): Promise<SyncGroup> {
    return this.request<SyncGroup>(
      "PATCH",
      this.groupPath(params),
      { "api-version": this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../syncGroups/{syncGroupName}` — delete a sync group. */
  async delete(params: SyncGroupPathParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.groupPath(params),
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../syncGroups/{syncGroupName}/cancelSync` — cancel a synchronization. */
  async cancelSync(params: SyncGroupPathParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "POST",
      this.groupPath(params, "/cancelSync"),
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../syncGroups/{syncGroupName}/triggerSync` — trigger a synchronization. */
  async triggerSync(params: SyncGroupPathParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "POST",
      this.groupPath(params, "/triggerSync"),
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../syncGroups/{syncGroupName}/refreshHubSchema` — refresh the hub schema. */
  async refreshHubSchema(params: SyncGroupPathParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "POST",
      this.groupPath(params, "/refreshHubSchema"),
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../syncGroups/{syncGroupName}/hubSchemas` — list hub database schemas. */
  async listHubSchemas(
    params: SyncGroupPathParams,
    options: RequestOptions = {}
  ): Promise<SyncFullSchemaPropertiesListResult> {
    return this.request<SyncFullSchemaPropertiesListResult>(
      "GET",
      this.groupPath(params, "/hubSchemas"),
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../syncGroups/{syncGroupName}/logs` — list sync group logs. */
  async listLogs(
    params: SyncGroupPathParams,
    logs: ListLogsParams,
    options: RequestOptions = {}
  ): Promise<SyncGroupLogListResult> {
    return this.request<SyncGroupLogListResult>(
      "GET",
      this.groupPath(params, "/logs"),
      {
        "api-version": this.apiVersion,
        startTime: logs.startTime,
        endTime: logs.endTime,
        type: logs.type,
        continuationToken: logs.continuationToken,
      },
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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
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
