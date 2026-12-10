/**
 * Zero-dependency TypeScript SDK for the Azure SQL Blob Auditing API
 * (`apisguru-apis-azure.com-sql-blobauditing-2017-03-01-preview-swagger`).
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/auditingSettings",
    operationId: "ServerBlobAuditingPolicies_ListByServer",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/auditingSettings/{blobAuditingPolicyName}",
    operationId: "ServerBlobAuditingPolicies_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/auditingSettings/{blobAuditingPolicyName}",
    operationId: "ServerBlobAuditingPolicies_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/auditingSettings",
    operationId: "DatabaseBlobAuditingPolicies_ListByDatabase",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/auditingSettings/{blobAuditingPolicyName}",
    operationId: "DatabaseBlobAuditingPolicies_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/auditingSettings/{blobAuditingPolicyName}",
    operationId: "DatabaseBlobAuditingPolicies_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/extendedAuditingSettings/{blobAuditingPolicyName}",
    operationId: "ExtendedDatabaseBlobAuditingPolicies_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/extendedAuditingSettings/{blobAuditingPolicyName}",
    operationId: "ExtendedDatabaseBlobAuditingPolicies_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/extendedAuditingSettings/{blobAuditingPolicyName}",
    operationId: "ExtendedServerBlobAuditingPolicies_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/extendedAuditingSettings/{blobAuditingPolicyName}",
    operationId: "ExtendedServerBlobAuditingPolicies_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** State of a blob auditing policy. */
export type BlobAuditingPolicyState = "Enabled" | "Disabled";

/** The only blob auditing policy name accepted by the ARM path. */
export type BlobAuditingPolicyName = "default";

/** Shared properties of every blob auditing policy. */
export interface BlobAuditingPolicyProperties {
  readonly auditActionsAndGroups?: readonly string[];
  readonly isAzureMonitorTargetEnabled?: boolean;
  readonly isStorageSecondaryKeyInUse?: boolean;
  readonly queueDelayMs?: number;
  readonly retentionDays?: number;
  readonly state: BlobAuditingPolicyState;
  readonly storageAccountAccessKey?: string;
  readonly storageAccountSubscriptionId?: string;
  readonly storageEndpoint?: string;
}

/** Properties of an extended blob auditing policy (adds a predicate). */
export interface ExtendedBlobAuditingPolicyProperties extends BlobAuditingPolicyProperties {
  readonly predicateExpression?: string;
}

/** ARM resource metadata shared by every auditing policy payload. */
export interface ArmResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** A server blob auditing policy. */
export interface ServerBlobAuditingPolicy extends ArmResource {
  readonly properties?: BlobAuditingPolicyProperties;
}

/** A database blob auditing policy. */
export interface DatabaseBlobAuditingPolicy extends ArmResource {
  readonly kind?: string;
  readonly properties?: BlobAuditingPolicyProperties;
}

/** An extended server blob auditing policy. */
export interface ExtendedServerBlobAuditingPolicy extends ArmResource {
  readonly properties?: ExtendedBlobAuditingPolicyProperties;
}

/** An extended database blob auditing policy. */
export interface ExtendedDatabaseBlobAuditingPolicy extends ArmResource {
  readonly properties?: ExtendedBlobAuditingPolicyProperties;
}

/** Paged list of server auditing settings. */
export interface ServerBlobAuditingPolicyListResult {
  readonly nextLink?: string;
  readonly value?: readonly ServerBlobAuditingPolicy[];
}

/** Paged list of database auditing settings. */
export interface DatabaseBlobAuditingPolicyListResult {
  readonly nextLink?: string;
  readonly value?: readonly DatabaseBlobAuditingPolicy[];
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

/** Options accepted by the server-level operations. */
export interface ServerParams {
  subscriptionId: string;
  resourceGroupName: string;
  serverName: string;
  apiVersion?: string;
}

/** Options accepted by the server-level policy operations. */
export interface ServerPolicyParams extends ServerParams {
  blobAuditingPolicyName: BlobAuditingPolicyName;
}

/** Options accepted by the database-level operations. */
export interface DatabaseParams extends ServerParams {
  databaseName: string;
}

/** Options accepted by the database-level policy operations. */
export interface DatabasePolicyParams extends DatabaseParams {
  blobAuditingPolicyName: BlobAuditingPolicyName;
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
const SERVERS_PREFIX = "/providers/Microsoft.Sql/servers";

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
 * Typed client for the Azure SQL Blob Auditing API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const settings = await client.serverBlobAuditingPoliciesListByServer({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serverName: "sql-server",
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

  /** `GET /subscriptions/{subscriptionId}/.../servers/{serverName}/auditingSettings` — lists server auditing settings. */
  async serverBlobAuditingPoliciesListByServer(
    params: ServerParams,
    options: RequestOptions = {}
  ): Promise<ServerBlobAuditingPolicyListResult> {
    return this.request<ServerBlobAuditingPolicyListResult>(
      "GET",
      `${this.serverPath(params)}/auditingSettings`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../servers/{serverName}/auditingSettings/{blobAuditingPolicyName}` — gets a server's blob auditing policy. */
  async serverBlobAuditingPoliciesGet(
    params: ServerPolicyParams,
    options: RequestOptions = {}
  ): Promise<ServerBlobAuditingPolicy> {
    return this.request<ServerBlobAuditingPolicy>(
      "GET",
      this.serverPolicyPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../servers/{serverName}/auditingSettings/{blobAuditingPolicyName}` — creates or updates a server's blob auditing policy. */
  async serverBlobAuditingPoliciesCreateOrUpdate(
    params: ServerPolicyParams,
    body: ServerBlobAuditingPolicy,
    options: RequestOptions = {}
  ): Promise<ServerBlobAuditingPolicy | undefined> {
    return this.request<ServerBlobAuditingPolicy | undefined>(
      "PUT",
      this.serverPolicyPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `GET .../databases/{databaseName}/auditingSettings` — lists auditing settings of a database. */
  async databaseBlobAuditingPoliciesListByDatabase(
    params: DatabaseParams,
    options: RequestOptions = {}
  ): Promise<DatabaseBlobAuditingPolicyListResult> {
    return this.request<DatabaseBlobAuditingPolicyListResult>(
      "GET",
      `${this.databasePath(params)}/auditingSettings`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../databases/{databaseName}/auditingSettings/{blobAuditingPolicyName}` — gets a database's blob auditing policy. */
  async databaseBlobAuditingPoliciesGet(
    params: DatabasePolicyParams,
    options: RequestOptions = {}
  ): Promise<DatabaseBlobAuditingPolicy> {
    return this.request<DatabaseBlobAuditingPolicy>(
      "GET",
      `${this.databasePath(params)}/auditingSettings/${encodeSegment(
        params.blobAuditingPolicyName,
        "blobAuditingPolicyName"
      )}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../databases/{databaseName}/auditingSettings/{blobAuditingPolicyName}` — creates or updates a database's blob auditing policy. */
  async databaseBlobAuditingPoliciesCreateOrUpdate(
    params: DatabasePolicyParams,
    body: DatabaseBlobAuditingPolicy,
    options: RequestOptions = {}
  ): Promise<DatabaseBlobAuditingPolicy> {
    return this.request<DatabaseBlobAuditingPolicy>(
      "PUT",
      `${this.databasePath(params)}/auditingSettings/${encodeSegment(
        params.blobAuditingPolicyName,
        "blobAuditingPolicyName"
      )}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `GET .../databases/{databaseName}/extendedAuditingSettings/{blobAuditingPolicyName}` — gets an extended database's blob auditing policy. */
  async extendedDatabaseBlobAuditingPoliciesGet(
    params: DatabasePolicyParams,
    options: RequestOptions = {}
  ): Promise<ExtendedDatabaseBlobAuditingPolicy> {
    return this.request<ExtendedDatabaseBlobAuditingPolicy>(
      "GET",
      `${this.databasePath(params)}/extendedAuditingSettings/${encodeSegment(
        params.blobAuditingPolicyName,
        "blobAuditingPolicyName"
      )}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../databases/{databaseName}/extendedAuditingSettings/{blobAuditingPolicyName}` — creates or updates an extended database's blob auditing policy. */
  async extendedDatabaseBlobAuditingPoliciesCreateOrUpdate(
    params: DatabasePolicyParams,
    body: ExtendedDatabaseBlobAuditingPolicy,
    options: RequestOptions = {}
  ): Promise<ExtendedDatabaseBlobAuditingPolicy> {
    return this.request<ExtendedDatabaseBlobAuditingPolicy>(
      "PUT",
      `${this.databasePath(params)}/extendedAuditingSettings/${encodeSegment(
        params.blobAuditingPolicyName,
        "blobAuditingPolicyName"
      )}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `GET .../servers/{serverName}/extendedAuditingSettings/{blobAuditingPolicyName}` — gets an extended server's blob auditing policy. */
  async extendedServerBlobAuditingPoliciesGet(
    params: ServerPolicyParams,
    options: RequestOptions = {}
  ): Promise<ExtendedServerBlobAuditingPolicy> {
    return this.request<ExtendedServerBlobAuditingPolicy>(
      "GET",
      `${this.serverPath(params)}/extendedAuditingSettings/${encodeSegment(
        params.blobAuditingPolicyName,
        "blobAuditingPolicyName"
      )}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../servers/{serverName}/extendedAuditingSettings/{blobAuditingPolicyName}` — creates or updates an extended server's blob auditing policy. */
  async extendedServerBlobAuditingPoliciesCreateOrUpdate(
    params: ServerPolicyParams,
    body: ExtendedServerBlobAuditingPolicy,
    options: RequestOptions = {}
  ): Promise<ExtendedServerBlobAuditingPolicy | undefined> {
    return this.request<ExtendedServerBlobAuditingPolicy | undefined>(
      "PUT",
      `${this.serverPath(params)}/extendedAuditingSettings/${encodeSegment(
        params.blobAuditingPolicyName,
        "blobAuditingPolicyName"
      )}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  private serverPath(params: ServerParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      `${SERVERS_PREFIX}/${encodeSegment(params.serverName, "serverName")}`
    );
  }

  private serverPolicyPath(params: ServerPolicyParams): string {
    return `${this.serverPath(params)}/auditingSettings/${encodeSegment(
      params.blobAuditingPolicyName,
      "blobAuditingPolicyName"
    )}`;
  }

  private databasePath(params: DatabaseParams): string {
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
