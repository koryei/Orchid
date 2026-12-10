/**
 * Zero-dependency TypeScript SDK for the Azure SQL table auditing API
 * (`apisguru-apis-azure.com-sql-tableauditing-2014-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVER_AUDITING_POLICIES =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/auditingPolicies";
const DATABASE_AUDITING_POLICIES =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/auditingPolicies";
const DATABASE_CONNECTION_POLICIES =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/connectionPolicies/{connectionPolicyName}";

/** 100% of the operations defined in the SQL table auditing OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SERVER_AUDITING_POLICIES, operationId: "ServerTableAuditingPolicies_ListByServer" },
  { method: "GET", path: `${SERVER_AUDITING_POLICIES}/{tableAuditingPolicyName}`, operationId: "ServerTableAuditingPolicies_Get" },
  { method: "PUT", path: `${SERVER_AUDITING_POLICIES}/{tableAuditingPolicyName}`, operationId: "ServerTableAuditingPolicies_CreateOrUpdate" },
  { method: "GET", path: DATABASE_AUDITING_POLICIES, operationId: "DatabaseTableAuditingPolicies_ListByDatabase" },
  { method: "GET", path: `${DATABASE_AUDITING_POLICIES}/{tableAuditingPolicyName}`, operationId: "DatabaseTableAuditingPolicies_Get" },
  { method: "PUT", path: `${DATABASE_AUDITING_POLICIES}/{tableAuditingPolicyName}`, operationId: "DatabaseTableAuditingPolicies_CreateOrUpdate" },
  { method: "GET", path: DATABASE_CONNECTION_POLICIES, operationId: "DatabaseConnectionPolicies_Get" },
  { method: "PUT", path: DATABASE_CONNECTION_POLICIES, operationId: "DatabaseConnectionPolicies_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** ARM proxy resource base fields. */
export interface ProxyResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Properties shared by every table auditing policy. */
export interface TableAuditingPolicyProperties {
  readonly auditLogsTableName?: string;
  readonly auditingState?: string;
  readonly eventTypesToAudit?: string;
  readonly fullAuditLogsTableName?: string;
  readonly retentionDays?: string;
  readonly storageAccountKey?: string;
  readonly storageAccountName?: string;
  readonly storageAccountResourceGroupName?: string;
  readonly storageAccountSecondaryKey?: string;
  readonly storageAccountSubscriptionId?: string;
  readonly storageTableEndpoint?: string;
}

/** A server table auditing policy. */
export interface ServerTableAuditingPolicyProperties extends TableAuditingPolicyProperties {}

/** A server table auditing policy resource. */
export interface ServerTableAuditingPolicy extends ProxyResource {
  readonly kind?: string;
  readonly location?: string;
  readonly properties?: ServerTableAuditingPolicyProperties;
}

/** Response of a list server table auditing policies request. */
export interface ServerTableAuditingPolicyListResult {
  readonly value: readonly ServerTableAuditingPolicy[];
}

/** Properties of a database table auditing policy. */
export interface DatabaseTableAuditingPolicyProperties extends TableAuditingPolicyProperties {
  readonly useServerDefault?: string;
}

/** A database table auditing policy resource. */
export interface DatabaseTableAuditingPolicy extends ProxyResource {
  readonly kind?: string;
  readonly location?: string;
  readonly properties?: DatabaseTableAuditingPolicyProperties;
}

/** Response of a list database table auditing policies request. */
export interface DatabaseTableAuditingPolicyListResult {
  readonly value: readonly DatabaseTableAuditingPolicy[];
}

/** Properties of a database connection policy. */
export interface DatabaseConnectionPolicyProperties {
  readonly proxyDnsName?: string;
  readonly proxyPort?: string;
  readonly redirectionState?: string;
  readonly securityEnabledAccess?: string;
  readonly state?: string;
  readonly useServerDefault?: string;
  readonly visibility?: string;
}

/** A database connection policy resource. */
export interface DatabaseConnectionPolicy extends ProxyResource {
  readonly kind?: string;
  readonly location?: string;
  readonly properties?: DatabaseConnectionPolicyProperties;
}

/** Constructor options for {@link SqlTableAuditingClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2014-04-01`. */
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

/** Path parameters identifying a server table auditing policy. */
export interface ServerAuditingPolicyRef {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serverName: string;
  readonly tableAuditingPolicyName: string;
}

/** Path parameters identifying a database table auditing policy. */
export interface DatabaseAuditingPolicyRef extends Omit<ServerAuditingPolicyRef, "serverName"> {
  readonly serverName: string;
  readonly databaseName: string;
}

/** Path parameters identifying a database connection policy. */
export interface DatabaseConnectionPolicyRef {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serverName: string;
  readonly databaseName: string;
  readonly connectionPolicyName: string;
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
const DEFAULT_API_VERSION = "2014-04-01";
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
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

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

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === ".." || value.includes("/")) {
    throw new Error(`Invalid path parameter: ${key}`);
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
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
 * Typed client for the Azure SQL table auditing management API.
 *
 * @example
 * const client = new SqlTableAuditingClient({ token: process.env.AZURE_TOKEN });
 * const policies = await client.listServerAuditingPolicies("sub", "rg", "server");
 */
export class SqlTableAuditingClient {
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

  /** `GET .../servers/{serverName}/auditingPolicies` - lists a server's table auditing policies. */
  async listServerAuditingPolicies(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options: RequestOptions = {}
  ): Promise<ServerTableAuditingPolicyListResult> {
    const path = fillPath(SERVER_AUDITING_POLICIES, { subscriptionId, resourceGroupName, serverName });
    return this.send<ServerTableAuditingPolicyListResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../servers/{serverName}/auditingPolicies/{tableAuditingPolicyName}`. */
  async getServerAuditingPolicy(
    ref: ServerAuditingPolicyRef,
    options: RequestOptions = {}
  ): Promise<ServerTableAuditingPolicy> {
    const path = fillPath(`${SERVER_AUDITING_POLICIES}/{tableAuditingPolicyName}`, {
      subscriptionId: ref.subscriptionId,
      resourceGroupName: ref.resourceGroupName,
      serverName: ref.serverName,
      tableAuditingPolicyName: ref.tableAuditingPolicyName,
    });
    return this.send<ServerTableAuditingPolicy>("GET", path, { signal: options.signal });
  }

  /** `PUT .../servers/{serverName}/auditingPolicies/{tableAuditingPolicyName}`. */
  async createOrUpdateServerAuditingPolicy(
    ref: ServerAuditingPolicyRef,
    body: ServerTableAuditingPolicy,
    options: RequestOptions = {}
  ): Promise<ServerTableAuditingPolicy> {
    const path = fillPath(`${SERVER_AUDITING_POLICIES}/{tableAuditingPolicyName}`, {
      subscriptionId: ref.subscriptionId,
      resourceGroupName: ref.resourceGroupName,
      serverName: ref.serverName,
      tableAuditingPolicyName: ref.tableAuditingPolicyName,
    });
    return this.send<ServerTableAuditingPolicy>("PUT", path, { body, signal: options.signal });
  }

  /** `GET .../databases/{databaseName}/auditingPolicies` - lists a database's table auditing policies. */
  async listDatabaseAuditingPolicies(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    databaseName: string,
    options: RequestOptions = {}
  ): Promise<DatabaseTableAuditingPolicyListResult> {
    const path = fillPath(DATABASE_AUDITING_POLICIES, {
      subscriptionId,
      resourceGroupName,
      serverName,
      databaseName,
    });
    return this.send<DatabaseTableAuditingPolicyListResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../databases/{databaseName}/auditingPolicies/{tableAuditingPolicyName}`. */
  async getDatabaseAuditingPolicy(
    ref: DatabaseAuditingPolicyRef,
    options: RequestOptions = {}
  ): Promise<DatabaseTableAuditingPolicy> {
    const path = fillPath(`${DATABASE_AUDITING_POLICIES}/{tableAuditingPolicyName}`, {
      subscriptionId: ref.subscriptionId,
      resourceGroupName: ref.resourceGroupName,
      serverName: ref.serverName,
      databaseName: ref.databaseName,
      tableAuditingPolicyName: ref.tableAuditingPolicyName,
    });
    return this.send<DatabaseTableAuditingPolicy>("GET", path, { signal: options.signal });
  }

  /** `PUT .../databases/{databaseName}/auditingPolicies/{tableAuditingPolicyName}`. */
  async createOrUpdateDatabaseAuditingPolicy(
    ref: DatabaseAuditingPolicyRef,
    body: DatabaseTableAuditingPolicy,
    options: RequestOptions = {}
  ): Promise<DatabaseTableAuditingPolicy> {
    const path = fillPath(`${DATABASE_AUDITING_POLICIES}/{tableAuditingPolicyName}`, {
      subscriptionId: ref.subscriptionId,
      resourceGroupName: ref.resourceGroupName,
      serverName: ref.serverName,
      databaseName: ref.databaseName,
      tableAuditingPolicyName: ref.tableAuditingPolicyName,
    });
    return this.send<DatabaseTableAuditingPolicy>("PUT", path, { body, signal: options.signal });
  }

  /** `GET .../databases/{databaseName}/connectionPolicies/{connectionPolicyName}`. */
  async getDatabaseConnectionPolicy(
    ref: DatabaseConnectionPolicyRef,
    options: RequestOptions = {}
  ): Promise<DatabaseConnectionPolicy> {
    const path = fillPath(DATABASE_CONNECTION_POLICIES, {
      subscriptionId: ref.subscriptionId,
      resourceGroupName: ref.resourceGroupName,
      serverName: ref.serverName,
      databaseName: ref.databaseName,
      connectionPolicyName: ref.connectionPolicyName,
    });
    return this.send<DatabaseConnectionPolicy>("GET", path, { signal: options.signal });
  }

  /** `PUT .../databases/{databaseName}/connectionPolicies/{connectionPolicyName}`. */
  async createOrUpdateDatabaseConnectionPolicy(
    ref: DatabaseConnectionPolicyRef,
    body: DatabaseConnectionPolicy,
    options: RequestOptions = {}
  ): Promise<DatabaseConnectionPolicy> {
    const path = fillPath(DATABASE_CONNECTION_POLICIES, {
      subscriptionId: ref.subscriptionId,
      resourceGroupName: ref.resourceGroupName,
      serverName: ref.serverName,
      databaseName: ref.databaseName,
      connectionPolicyName: ref.connectionPolicyName,
    });
    return this.send<DatabaseConnectionPolicy>("PUT", path, { body, signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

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

/** Convenience factory mirroring `new SqlTableAuditingClient(options)`. */
export function createClient(options: ClientOptions = {}): SqlTableAuditingClient {
  return new SqlTableAuditingClient(options);
}
