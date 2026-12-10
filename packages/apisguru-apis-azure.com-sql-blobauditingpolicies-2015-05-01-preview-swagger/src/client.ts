/**
 * Zero-dependency TypeScript SDK for the Azure SQL blob auditing policies API
 * (`apisguru-apis-azure.com-sql-blobauditingpolicies-2015-05-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the blob auditing policies OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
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

/** State of a blob auditing policy. */
export type BlobAuditingPolicyState = "Enabled" | "Disabled";

/** Properties of a database blob auditing policy. */
export interface DatabaseBlobAuditingPolicyProperties {
  /** The Actions and Actions-Groups to audit. */
  readonly auditActionsAndGroups?: readonly string[];
  /** Whether `storageAccountAccessKey` is the storage account's secondary key. */
  readonly isStorageSecondaryKeyInUse?: boolean;
  /** Number of days to keep the audit logs. */
  readonly retentionDays?: number;
  /** State of the policy. Required by the service. */
  readonly state: BlobAuditingPolicyState;
  /** Identifier key of the auditing storage account. */
  readonly storageAccountAccessKey?: string;
  /** Blob storage subscription Id. */
  readonly storageAccountSubscriptionId?: string;
  /** Blob storage endpoint, e.g. `https://MyAccount.blob.core.windows.net`. */
  readonly storageEndpoint?: string;
}

/** ARM proxy resource fields shared by every Azure SQL resource. */
export interface ArmResource {
  /** Resource ID. */
  readonly id?: string;
  /** Resource name. */
  readonly name?: string;
  /** Resource type. */
  readonly type?: string;
}

/** A database blob auditing policy. */
export interface DatabaseBlobAuditingPolicy extends ArmResource {
  /** Resource kind. */
  readonly kind?: string;
  /** Policy properties. */
  readonly properties?: DatabaseBlobAuditingPolicyProperties;
}

/** Path parameters shared by every blob auditing policy operation. */
export interface BlobAuditingPolicyPathParams {
  /** The subscription ID that identifies an Azure subscription. */
  readonly subscriptionId: string;
  /** The resource group that contains the resource. */
  readonly resourceGroupName: string;
  /** The name of the server. */
  readonly serverName: string;
  /** The name of the database. */
  readonly databaseName: string;
  /** The name of the blob auditing policy (`default`). */
  readonly blobAuditingPolicyName: string;
}

/** Constructor options for {@link SqlBlobAuditingPoliciesClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2015-05-01-preview`. */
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
const POLICY_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/auditingSettings/{blobAuditingPolicyName}";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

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

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    if (value === "." || value === ".." || value.includes("/") || value.includes("\\")) {
      throw new Error("Path traversal segment rejected");
    }
    return encodeURIComponent(value);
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

function policyPath(params: BlobAuditingPolicyPathParams): string {
  return fillPath(POLICY_PATH, {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    serverName: params.serverName,
    databaseName: params.databaseName,
    blobAuditingPolicyName: params.blobAuditingPolicyName,
  });
}

/**
 * Typed client for the Azure SQL database blob auditing policies API.
 *
 * @example
 * const client = new SqlBlobAuditingPoliciesClient({ token: process.env.AZURE_TOKEN });
 * const policy = await client.getDatabaseBlobAuditingPolicy({
 *   subscriptionId: "00000000-1111-2222-3333-444444444444",
 *   resourceGroupName: "rg",
 *   serverName: "sql-server",
 *   databaseName: "db",
 *   blobAuditingPolicyName: "default",
 * });
 */
export class SqlBlobAuditingPoliciesClient {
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
    const origin = new URL(base).origin;
    const url = new URL(`${origin}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../auditingSettings/{blobAuditingPolicyName}` - get a database's blob auditing policy. */
  async getDatabaseBlobAuditingPolicy(
    params: BlobAuditingPolicyPathParams,
    options: RequestOptions = {}
  ): Promise<DatabaseBlobAuditingPolicy> {
    return this.send<DatabaseBlobAuditingPolicy>("GET", policyPath(params), { signal: options.signal });
  }

  /** `PUT .../auditingSettings/{blobAuditingPolicyName}` - create or update a database's blob auditing policy. */
  async createOrUpdateDatabaseBlobAuditingPolicy(
    params: BlobAuditingPolicyPathParams,
    body: DatabaseBlobAuditingPolicy,
    options: RequestOptions = {}
  ): Promise<DatabaseBlobAuditingPolicy> {
    return this.send<DatabaseBlobAuditingPolicy>("PUT", policyPath(params), {
      body,
      signal: options.signal,
    });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);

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

/** Convenience factory mirroring `new SqlBlobAuditingPoliciesClient(options)`. */
export function createClient(options: ClientOptions = {}): SqlBlobAuditingPoliciesClient {
  return new SqlBlobAuditingPoliciesClient(options);
}
