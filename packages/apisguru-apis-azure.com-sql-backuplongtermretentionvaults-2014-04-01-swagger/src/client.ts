/**
 * Zero-dependency TypeScript SDK for the Azure SQL Server Backup Long Term
 * Retention Vault management API
 * (`apisguru-apis-azure.com-sql-backuplongtermretentionvaults-2014-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const VAULTS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/backupLongTermRetentionVaults";
const VAULT_PATH = `${VAULTS_PATH}/{backupLongTermRetentionVaultName}`;

/** 100% of the operations defined in the Backup Long Term Retention Vault document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: VAULTS_PATH, operationId: "BackupLongTermRetentionVaults_ListByServer" },
  { method: "GET", path: VAULT_PATH, operationId: "BackupLongTermRetentionVaults_Get" },
  { method: "PUT", path: VAULT_PATH, operationId: "BackupLongTermRetentionVaults_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Properties of a backup long term retention vault. */
export interface BackupLongTermRetentionVaultProperties {
  /** The azure recovery services vault resource id. */
  readonly recoveryServicesVaultResourceId: string;
}

/** A backup long term retention vault. */
export interface BackupLongTermRetentionVault {
  /** Resource ID. */
  readonly id?: string;
  /** Resource name. */
  readonly name?: string;
  /** Resource type. */
  readonly type?: string;
  /** The geo-location where the resource lives. */
  readonly location?: string;
  /** The vault properties. */
  readonly properties?: BackupLongTermRetentionVaultProperties;
}

/** Represents the response to a list vaults request. */
export interface BackupLongTermRetentionVaultListResult {
  /** The list of vaults in the server. */
  readonly value: readonly BackupLongTermRetentionVault[];
}

/** Constructor options for {@link BackupLongTermRetentionVaultsClient}. */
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
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
  });
}

function parseBody(text: string, status: number, ok: boolean): unknown {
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
 * Typed client for the Azure SQL Backup Long Term Retention Vault API.
 *
 * @example
 * const client = new BackupLongTermRetentionVaultsClient({ token: process.env.AZURE_TOKEN });
 * const vaults = await client.listByServer(subscriptionId, "rg", "server");
 */
export class BackupLongTermRetentionVaultsClient {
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

  /** `GET .../backupLongTermRetentionVaults` - gets server backup long term retention vaults in a server. */
  async listByServer(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options: RequestOptions = {}
  ): Promise<BackupLongTermRetentionVaultListResult> {
    const path = fillPath(VAULTS_PATH, { subscriptionId, resourceGroupName, serverName });
    return this.send<BackupLongTermRetentionVaultListResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../backupLongTermRetentionVaults/{backupLongTermRetentionVaultName}` - gets a server backup long term retention vault. */
  async get(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    backupLongTermRetentionVaultName: string,
    options: RequestOptions = {}
  ): Promise<BackupLongTermRetentionVault> {
    const path = fillPath(VAULT_PATH, {
      subscriptionId,
      resourceGroupName,
      serverName,
      backupLongTermRetentionVaultName,
    });
    return this.send<BackupLongTermRetentionVault>("GET", path, { signal: options.signal });
  }

  /**
   * `PUT .../backupLongTermRetentionVaults/{backupLongTermRetentionVaultName}` - updates a server backup long term
   * retention vault. Resolves to `undefined` when the service answers `202 Accepted` without a body.
   */
  async createOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    backupLongTermRetentionVaultName: string,
    body: BackupLongTermRetentionVault,
    options: RequestOptions = {}
  ): Promise<BackupLongTermRetentionVault | undefined> {
    const path = fillPath(VAULT_PATH, {
      subscriptionId,
      resourceGroupName,
      serverName,
      backupLongTermRetentionVaultName,
    });
    return this.send<BackupLongTermRetentionVault | undefined>("PUT", path, {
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
        const parsed = parseBody(text, response.status, response.ok);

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

/** Convenience factory mirroring `new BackupLongTermRetentionVaultsClient(options)`. */
export function createClient(options: ClientOptions = {}): BackupLongTermRetentionVaultsClient {
  return new BackupLongTermRetentionVaultsClient(options);
}
