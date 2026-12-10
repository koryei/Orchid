/**
 * Zero-dependency TypeScript SDK for the Azure SQL Database sync members API
 * (`apisguru-apis-azure.com-sql-syncmembers-2015-05-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SYNC_MEMBERS_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/syncGroups/{syncGroupName}/syncMembers";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SYNC_MEMBERS_BASE, operationId: "SyncMembers_ListBySyncGroup" },
  { method: "DELETE", path: `${SYNC_MEMBERS_BASE}/{syncMemberName}`, operationId: "SyncMembers_Delete" },
  { method: "GET", path: `${SYNC_MEMBERS_BASE}/{syncMemberName}`, operationId: "SyncMembers_Get" },
  { method: "PATCH", path: `${SYNC_MEMBERS_BASE}/{syncMemberName}`, operationId: "SyncMembers_Update" },
  { method: "PUT", path: `${SYNC_MEMBERS_BASE}/{syncMemberName}`, operationId: "SyncMembers_CreateOrUpdate" },
  {
    method: "POST",
    path: `${SYNC_MEMBERS_BASE}/{syncMemberName}/refreshSchema`,
    operationId: "SyncMembers_RefreshMemberSchema",
  },
  {
    method: "GET",
    path: `${SYNC_MEMBERS_BASE}/{syncMemberName}/schemas`,
    operationId: "SyncMembers_ListMemberSchemas",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated routes. */
export type PathValue = string | number | boolean;

/** Database type of the sync member. */
export type SyncMemberDbType = "AzureSqlDatabase" | "SqlServerDatabase";

/** Sync direction of the sync member. */
export type SyncDirection = "Bidirectional" | "OneWayMemberToHub" | "OneWayHubToMember";

/** Sync state of the sync member (server assigned). */
export type SyncMemberState =
  | "SyncInProgress"
  | "SyncSucceeded"
  | "SyncFailed"
  | "DisabledTombstoneCleanup"
  | "DisabledBackupRestore"
  | "SyncSucceededWithWarnings"
  | "SyncCancelling"
  | "SyncCancelled"
  | "UnProvisioned"
  | "Provisioning"
  | "Provisioned"
  | "ProvisionFailed"
  | "DeProvisioning"
  | "DeProvisioned"
  | "DeProvisionFailed"
  | "Reprovisioning"
  | "ReprovisionFailed"
  | "UnReprovisioned";

/** Properties of a sync member. */
export interface SyncMemberProperties {
  readonly databaseName?: string;
  readonly databaseType?: SyncMemberDbType;
  readonly password?: string;
  readonly serverName?: string;
  readonly sqlServerDatabaseId?: string;
  readonly syncAgentId?: string;
  readonly syncDirection?: SyncDirection;
  readonly syncState?: SyncMemberState;
  readonly userName?: string;
}

/** An Azure SQL Database sync member. */
export interface SyncMember {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: SyncMemberProperties;
}

/** A list of Azure SQL Database sync members. */
export interface SyncMemberListResult {
  readonly nextLink?: string;
  readonly value?: readonly SyncMember[];
}

/** Properties of one column in the database full schema. */
export interface SyncFullSchemaTableColumn {
  readonly dataSize?: string;
  readonly dataType?: string;
  readonly errorId?: string;
  readonly hasError?: boolean;
  readonly isPrimaryKey?: boolean;
  readonly name?: string;
  readonly quotedName?: string;
}

/** Properties of one table in the database full schema. */
export interface SyncFullSchemaTable {
  readonly columns?: readonly SyncFullSchemaTableColumn[];
  readonly errorId?: string;
  readonly hasError?: boolean;
  readonly name?: string;
  readonly quotedName?: string;
}

/** Properties of the database full schema. */
export interface SyncFullSchemaProperties {
  readonly lastUpdateTime?: string;
  readonly tables?: readonly SyncFullSchemaTable[];
}

/** A list of sync schema properties. */
export interface SyncFullSchemaPropertiesListResult {
  readonly nextLink?: string;
  readonly value?: readonly SyncFullSchemaProperties[];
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
  signal?: AbortSignal;
  apiVersion?: string;
}

/** Subscription + resource group scoped parameters. */
export interface ResourceGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
}

/** Subscription + resource group + server + database + sync group scoped parameters. */
export interface SyncGroupParams extends ResourceGroupParams {
  serverName: string;
  databaseName: string;
  syncGroupName: string;
}

/** Sync group parameters plus the sync member name. */
export interface SyncMemberParams extends SyncGroupParams {
  syncMemberName: string;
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

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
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
 * Typed client for the Azure SQL Database sync members API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const members = await client.syncMembersListBySyncGroup(params);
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

  /** `GET .../syncMembers` — lists sync members in the given sync group. */
  async syncMembersListBySyncGroup(
    params: SyncGroupParams,
    options: RequestOptions = {}
  ): Promise<SyncMemberListResult> {
    return this.request<SyncMemberListResult>("GET", SYNC_MEMBERS_BASE, this.syncGroupPath(params), {}, options);
  }

  /** `DELETE .../syncMembers/{syncMemberName}` — deletes a sync member. */
  async syncMembersDelete(params: SyncMemberParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      `${SYNC_MEMBERS_BASE}/{syncMemberName}`,
      this.syncMemberPath(params),
      {},
      options
    );
  }

  /** `GET .../syncMembers/{syncMemberName}` — gets a sync member. */
  async syncMembersGet(params: SyncMemberParams, options: RequestOptions = {}): Promise<SyncMember> {
    return this.request<SyncMember>(
      "GET",
      `${SYNC_MEMBERS_BASE}/{syncMemberName}`,
      this.syncMemberPath(params),
      {},
      options
    );
  }

  /** `PATCH .../syncMembers/{syncMemberName}` — updates an existing sync member. */
  async syncMembersUpdate(
    params: SyncMemberParams,
    body: SyncMember,
    options: RequestOptions = {}
  ): Promise<SyncMember> {
    return this.request<SyncMember>(
      "PATCH",
      `${SYNC_MEMBERS_BASE}/{syncMemberName}`,
      this.syncMemberPath(params),
      {},
      options,
      body
    );
  }

  /** `PUT .../syncMembers/{syncMemberName}` — creates or updates a sync member. */
  async syncMembersCreateOrUpdate(
    params: SyncMemberParams,
    body: SyncMember,
    options: RequestOptions = {}
  ): Promise<SyncMember> {
    return this.request<SyncMember>(
      "PUT",
      `${SYNC_MEMBERS_BASE}/{syncMemberName}`,
      this.syncMemberPath(params),
      {},
      options,
      body
    );
  }

  /** `POST .../syncMembers/{syncMemberName}/refreshSchema` — refreshes a sync member database schema. */
  async syncMembersRefreshMemberSchema(params: SyncMemberParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "POST",
      `${SYNC_MEMBERS_BASE}/{syncMemberName}/refreshSchema`,
      this.syncMemberPath(params),
      {},
      options
    );
  }

  /** `GET .../syncMembers/{syncMemberName}/schemas` — gets a sync member database schema. */
  async syncMembersListMemberSchemas(
    params: SyncMemberParams,
    options: RequestOptions = {}
  ): Promise<SyncFullSchemaPropertiesListResult> {
    return this.request<SyncFullSchemaPropertiesListResult>(
      "GET",
      `${SYNC_MEMBERS_BASE}/{syncMemberName}/schemas`,
      this.syncMemberPath(params),
      {},
      options
    );
  }

  private syncGroupPath(params: SyncGroupParams): Record<string, PathValue> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serverName: params.serverName,
      databaseName: params.databaseName,
      syncGroupName: params.syncGroupName,
    };
  }

  private syncMemberPath(params: SyncMemberParams): Record<string, PathValue> {
    return { ...this.syncGroupPath(params), syncMemberName: params.syncMemberName };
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
