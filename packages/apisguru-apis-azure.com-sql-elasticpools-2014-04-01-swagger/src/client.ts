/**
 * Zero-dependency TypeScript SDK for the Azure SQL Database Elastic Pools API
 * (`apisguru-apis-azure.com-sql-elasticpools-2014-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const ELASTIC_POOLS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/elasticPools";

const ELASTIC_POOL_PATH = `${ELASTIC_POOLS_PATH}/{elasticPoolName}`;

/** 100% of the operations defined in the Elastic Pools OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: ELASTIC_POOLS_PATH, operationId: "ElasticPools_ListByServer" },
  { method: "DELETE", path: ELASTIC_POOL_PATH, operationId: "ElasticPools_Delete" },
  { method: "GET", path: ELASTIC_POOL_PATH, operationId: "ElasticPools_Get" },
  { method: "PATCH", path: ELASTIC_POOL_PATH, operationId: "ElasticPools_Update" },
  { method: "PUT", path: ELASTIC_POOL_PATH, operationId: "ElasticPools_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The edition of an elastic pool. */
export type ElasticPoolEdition = "Basic" | "Standard" | "Premium" | "GeneralPurpose" | "BusinessCritical";

/** The provisioning state of an elastic pool. */
export type ElasticPoolState = "Creating" | "Ready" | "Disabled";

/** The properties of an elastic pool. */
export interface ElasticPoolProperties {
  /** The creation date of the elastic pool (ISO8601 format). */
  readonly creationDate?: string;
  /** The maximum DTU any one database can consume. */
  readonly databaseDtuMax?: number;
  /** The minimum DTU all databases are guaranteed. */
  readonly databaseDtuMin?: number;
  /** The total shared DTU for the database elastic pool. */
  readonly dtu?: number;
  /** The edition of the elastic pool. */
  readonly edition?: ElasticPoolEdition;
  /** The state of the elastic pool. */
  readonly state?: ElasticPoolState;
  /** Storage limit for the database elastic pool in MB. */
  readonly storageMB?: number;
  /** Whether the elastic pool replicas are spread across availability zones. */
  readonly zoneRedundant?: boolean;
}

/** Represents a database elastic pool. */
export interface ElasticPool {
  /** Resource ID. */
  readonly id?: string;
  /** Resource name. */
  readonly name?: string;
  /** Resource type. */
  readonly type?: string;
  /** Resource location. */
  readonly location: string;
  /** Resource tags. */
  readonly tags?: Readonly<Record<string, string>>;
  /** Kind of elastic pool, metadata used by the Azure portal experience. */
  readonly kind?: string;
  /** The elastic pool properties. */
  readonly properties?: ElasticPoolProperties;
}

/** Represents an elastic pool update request body. */
export interface ElasticPoolUpdate {
  /** Resource ID. */
  readonly id?: string;
  /** Resource name. */
  readonly name?: string;
  /** Resource type. */
  readonly type?: string;
  /** Resource tags. */
  readonly tags?: Readonly<Record<string, string>>;
  /** The elastic pool properties to patch. */
  readonly properties?: ElasticPoolProperties;
}

/** Represents the response to a list elastic pool request. */
export interface ElasticPoolListResult {
  /** The list of elastic pools hosted in the server. */
  readonly value: readonly ElasticPool[];
  /** Continuation link emitted by Azure Resource Manager for paged results. */
  readonly nextLink?: string;
}

/** Long-running operation ticket returned by create/update/delete calls. */
export interface ElasticPoolOperation {
  /** HTTP status of the accepted request. */
  readonly status: number;
  /** Value of the `Azure-AsyncOperation` header when present. */
  readonly azureAsyncOperation?: string;
  /** Value of the `Location` header when present. */
  readonly location?: string;
  /** Value of the `Retry-After` header when present. */
  readonly retryAfter?: string;
}

/** Constructor options for {@link ElasticPoolClient}. */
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
  return template
    .replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
      const key = rawKey.trim();
      const value = params[key];
      if (value === undefined || value.length === 0) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeSegment(key, value);
    })
    .replace(/\/{2,}/g, "/");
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

function operationTicket(result: RawResult): ElasticPoolOperation {
  const azureAsyncOperation = result.headers.get("Azure-AsyncOperation");
  const location = result.headers.get("Location");
  const retryAfter = result.headers.get("Retry-After");
  return {
    status: result.status,
    ...(azureAsyncOperation === null ? {} : { azureAsyncOperation }),
    ...(location === null ? {} : { location }),
    ...(retryAfter === null ? {} : { retryAfter }),
  };
}

/**
 * Typed client for the Azure SQL Database elastic pools management API.
 *
 * @example
 * const client = new ElasticPoolClient({ token: process.env.AZURE_TOKEN });
 * const pools = await client.listElasticPools(sub, "rg", "sql-server");
 */
export class ElasticPoolClient {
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

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/elasticPools` - returns a list of elastic pools in a server. */
  async listElasticPools(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options: RequestOptions = {}
  ): Promise<ElasticPoolListResult> {
    const path = fillPath(ELASTIC_POOLS_PATH, { subscriptionId, resourceGroupName, serverName });
    return this.send<ElasticPoolListResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../elasticPools/{elasticPoolName}` - gets an elastic pool. */
  async getElasticPool(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    elasticPoolName: string,
    options: RequestOptions = {}
  ): Promise<ElasticPool> {
    const path = fillPath(ELASTIC_POOL_PATH, {
      subscriptionId,
      resourceGroupName,
      serverName,
      elasticPoolName,
    });
    return this.send<ElasticPool>("GET", path, { signal: options.signal });
  }

  /** `PUT .../elasticPools/{elasticPoolName}` - creates a new elastic pool or updates an existing one. */
  async createOrUpdateElasticPool(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    elasticPoolName: string,
    body: ElasticPool,
    options: RequestOptions = {}
  ): Promise<ElasticPool> {
    const path = fillPath(ELASTIC_POOL_PATH, {
      subscriptionId,
      resourceGroupName,
      serverName,
      elasticPoolName,
    });
    const result = await this.sendRaw("PUT", path, { body, signal: options.signal });
    return (result.data ?? {}) as ElasticPool;
  }

  /** `PATCH .../elasticPools/{elasticPoolName}` - updates an existing elastic pool. */
  async updateElasticPool(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    elasticPoolName: string,
    body: ElasticPoolUpdate,
    options: RequestOptions = {}
  ): Promise<ElasticPool> {
    const path = fillPath(ELASTIC_POOL_PATH, {
      subscriptionId,
      resourceGroupName,
      serverName,
      elasticPoolName,
    });
    const result = await this.sendRaw("PATCH", path, { body, signal: options.signal });
    return (result.data ?? {}) as ElasticPool;
  }

  /** `DELETE .../elasticPools/{elasticPoolName}` - deletes the elastic pool. */
  async deleteElasticPool(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    elasticPoolName: string,
    options: RequestOptions = {}
  ): Promise<ElasticPoolOperation> {
    const path = fillPath(ELASTIC_POOL_PATH, {
      subscriptionId,
      resourceGroupName,
      serverName,
      elasticPoolName,
    });
    const result = await this.sendRaw("DELETE", path, { signal: options.signal });
    return operationTicket(result);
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

/** Convenience factory mirroring `new ElasticPoolClient(options)`. */
export function createClient(options: ClientOptions = {}): ElasticPoolClient {
  return new ElasticPoolClient(options);
}
