/**
 * Zero-dependency TypeScript SDK for the Azure SQL blob auditing API
 * (`apisguru-apis-azure.com-sql-blobauditing-2015-05-01-preview-swagger`).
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
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** State of the auditing policy. */
export type BlobAuditingPolicyState = "Enabled" | "Disabled";

/** The name of a blob auditing policy; the ARM path only accepts `default`. */
export type BlobAuditingPolicyName = "default";

/** Properties of a database blob auditing policy. */
export interface DatabaseBlobAuditingPolicyProperties {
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

/** A database blob auditing policy (ARM proxy resource). */
export interface DatabaseBlobAuditingPolicy {
  readonly id?: string;
  readonly kind?: string;
  readonly name?: string;
  readonly properties?: DatabaseBlobAuditingPolicyProperties;
  readonly type?: string;
}

/** A page of database auditing settings. */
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

/** Path parameters shared by every database auditing operation. */
export interface DatabaseParams {
  subscriptionId: string;
  resourceGroupName: string;
  serverName: string;
  databaseName: string;
  apiVersion?: string;
}

/** Options accepted by the per-policy operations. */
export interface BlobAuditingPolicyParams extends DatabaseParams {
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
const DEFAULT_API_VERSION = "2015-05-01-preview";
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
 * Typed client for the Azure SQL blob auditing API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const settings = await client.databaseBlobAuditingPoliciesListByDatabase({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serverName: "server",
 *   databaseName: "db",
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
    if (relative.startsWith("//")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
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
   * `GET .../databases/{databaseName}/auditingSettings` — list the auditing
   * settings of a database.
   */
  async databaseBlobAuditingPoliciesListByDatabase(
    params: DatabaseParams,
    options: RequestOptions = {}
  ): Promise<DatabaseBlobAuditingPolicyListResult> {
    return this.request<DatabaseBlobAuditingPolicyListResult>(
      "GET",
      this.databasePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../auditingSettings/{blobAuditingPolicyName}` — get a database's blob auditing policy. */
  async databaseBlobAuditingPoliciesGet(
    params: BlobAuditingPolicyParams,
    options: RequestOptions = {}
  ): Promise<DatabaseBlobAuditingPolicy> {
    return this.request<DatabaseBlobAuditingPolicy>(
      "GET",
      this.policyPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `PUT .../auditingSettings/{blobAuditingPolicyName}` — create or update a
   * database's blob auditing policy.
   */
  async databaseBlobAuditingPoliciesCreateOrUpdate(
    params: BlobAuditingPolicyParams,
    policy: DatabaseBlobAuditingPolicy,
    options: RequestOptions = {}
  ): Promise<DatabaseBlobAuditingPolicy> {
    return this.request<DatabaseBlobAuditingPolicy>(
      "PUT",
      this.policyPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      policy,
      options
    );
  }

  private databasePath(params: DatabaseParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Sql" +
      `/servers/${encodeSegment(params.serverName, "serverName")}` +
      `/databases/${encodeSegment(params.databaseName, "databaseName")}` +
      "/auditingSettings"
    );
  }

  private policyPath(params: BlobAuditingPolicyParams): string {
    return `${this.databasePath(params)}/${encodeSegment(params.blobAuditingPolicyName, "blobAuditingPolicyName")}`;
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
