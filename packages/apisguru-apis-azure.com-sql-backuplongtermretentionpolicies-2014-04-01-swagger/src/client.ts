/**
 * Zero-dependency TypeScript SDK for the Azure SQL Database Backup Long Term
 * Retention Policy API
 * (`apisguru-apis-azure.com-sql-backuplongtermretentionpolicies-2014-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const POLICY_COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/backupLongTermRetentionPolicies";
const POLICY_ITEM_PATH = `${POLICY_COLLECTION_PATH}/{backupLongTermRetentionPolicyName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: POLICY_COLLECTION_PATH,
    operationId: "BackupLongTermRetentionPolicies_ListByDatabase",
  },
  {
    method: "GET",
    path: POLICY_ITEM_PATH,
    operationId: "BackupLongTermRetentionPolicies_Get",
  },
  {
    method: "PUT",
    path: POLICY_ITEM_PATH,
    operationId: "BackupLongTermRetentionPolicies_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Lifecycle state of a backup long term retention policy. */
export type BackupLongTermRetentionPolicyState = "Disabled" | "Enabled";

/** The properties of a backup long term retention policy. */
export interface BackupLongTermRetentionPolicyProperties {
  /** The status of the backup long term retention policy. */
  readonly state: BackupLongTermRetentionPolicyState;
  /** The azure recovery services backup protection policy resource id. */
  readonly recoveryServicesBackupPolicyResourceId: string;
}

/** A backup long term retention policy (ARM proxy resource). */
export interface BackupLongTermRetentionPolicy {
  /** Resource ID. */
  readonly id?: string;
  /** Resource name. */
  readonly name?: string;
  /** Resource type. */
  readonly type?: string;
  /** The geo-location where the resource lives. */
  readonly location?: string;
  /** Policy properties. */
  readonly properties?: BackupLongTermRetentionPolicyProperties;
}

/** Represents the response to a list long-term retention policies request. */
export interface BackupLongTermRetentionPolicyListResult {
  /** The list of long-term retention policies in the database. */
  readonly value: readonly BackupLongTermRetentionPolicy[];
}

/** The required parameters to update a backup long term retention policy. */
export interface BackupLongTermRetentionPolicyInput {
  readonly location?: string;
  readonly properties: BackupLongTermRetentionPolicyProperties;
}

/** Path parameters addressing a database's policy collection. */
export interface DatabaseScope {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serverName: string;
  readonly databaseName: string;
}

/** Path parameters addressing a single named policy. */
export interface PolicyScope extends DatabaseScope {
  /** The name of the backup long term retention policy (only `Default` exists). */
  readonly backupLongTermRetentionPolicyName: "Default" | string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value (default `2014-04-01`). */
  apiVersion?: string;
  /** Static Azure AD access token sent as `Authorization: Bearer`. */
  accessToken?: string;
  /** Async token source, consulted per request (supports refresh). */
  getAccessToken?: () => string | Promise<string>;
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

function expandPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (whole, key: string) => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure SQL backup long term retention policy API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const policies = await client.listByDatabase(scope);
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly getAccessToken: (() => string | Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.getAccessToken = options.getAccessToken;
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

  /** `GET` collection — lists the backup long term retention policies of a database. */
  async listByDatabase(
    params: DatabaseScope,
    options: RequestOptions = {}
  ): Promise<BackupLongTermRetentionPolicyListResult> {
    return this.request<BackupLongTermRetentionPolicyListResult>(
      "GET",
      expandPath(POLICY_COLLECTION_PATH, pathParams(params)),
      {},
      options
    );
  }

  /** `GET` item — returns a single backup long term retention policy. */
  async get(
    params: PolicyScope,
    options: RequestOptions = {}
  ): Promise<BackupLongTermRetentionPolicy> {
    return this.request<BackupLongTermRetentionPolicy>(
      "GET",
      expandPath(POLICY_ITEM_PATH, pathParams(params)),
      {},
      options
    );
  }

  /** `PUT` item — creates or updates a backup long term retention policy. */
  async createOrUpdate(
    params: PolicyScope,
    body: BackupLongTermRetentionPolicyInput,
    options: RequestOptions = {}
  ): Promise<BackupLongTermRetentionPolicy> {
    return this.request<BackupLongTermRetentionPolicy>(
      "PUT",
      expandPath(POLICY_ITEM_PATH, pathParams(params)),
      {},
      options,
      body
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...query });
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
        const token = this.getAccessToken ? await this.getAccessToken() : this.accessToken;
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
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

function pathParams(scope: PolicyScope | DatabaseScope): Record<string, string> {
  const params: Record<string, string> = {
    subscriptionId: scope.subscriptionId,
    resourceGroupName: scope.resourceGroupName,
    serverName: scope.serverName,
    databaseName: scope.databaseName,
  };
  if ("backupLongTermRetentionPolicyName" in scope) {
    params["backupLongTermRetentionPolicyName"] = scope.backupLongTermRetentionPolicyName;
  }
  return params;
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
