/**
 * Zero-dependency TypeScript SDK for the Azure Redis Cache management API
 * (`apisguru-apis-azure.com-redis-2015-08-01-swagger`).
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
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Cache/Redis/", operationId: "Redis_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/",
    operationId: "Redis_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}",
    operationId: "Redis_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}",
    operationId: "Redis_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}",
    operationId: "Redis_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/forceReboot",
    operationId: "Redis_ForceReboot",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/listKeys",
    operationId: "Redis_ListKeys",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/regenerateKey",
    operationId: "Redis_RegenerateKey",
  },
];

/** API version sent as the required `api-version` query parameter. */
export const API_VERSION = "2015-08-01";

/** ARM resource envelope shared by every Redis cache payload. */
export interface Resource {
  readonly id?: string;
  location: string;
  readonly name?: string;
  tags?: Record<string, string>;
  readonly type?: string;
}

/** SKU parameters supplied to the create Redis operation. */
export interface Sku {
  capacity: number;
  family: string;
  name: string;
}

/** Parameters supplied to CreateOrUpdate Redis operation. */
export interface RedisProperties {
  enableNonSslPort?: boolean;
  redisConfiguration?: Record<string, string>;
  redisVersion?: string;
  shardCount?: number;
  sku: Sku;
  staticIP?: string;
  subnet?: string;
  tenantSettings?: Record<string, string>;
  virtualNetwork?: string;
}

/** Parameters describing a Redis instance. */
export interface RedisReadableProperties extends RedisProperties {
  hostName?: string;
  port?: number;
  provisioningState?: string;
  sslPort?: number;
}

/** Redis cache access keys. */
export interface RedisAccessKeys {
  primaryKey?: string;
  secondaryKey?: string;
}

/** Properties generated only in response to CreateOrUpdate Redis operation. */
export interface RedisReadablePropertiesWithAccessKey extends RedisReadableProperties {
  accessKeys?: RedisAccessKeys;
}

/** Parameters supplied to the CreateOrUpdate Redis operation. */
export interface RedisCreateOrUpdateParameters extends Resource {
  properties: RedisProperties;
}

/** A single Redis item in List or Get operation. */
export interface RedisResource extends Resource {
  properties?: RedisReadableProperties;
}

/** A Redis item in CreateOrUpdate operation response. */
export interface RedisResourceWithAccessKey extends Resource {
  properties?: RedisReadablePropertiesWithAccessKey;
}

/** The response of list Redis operation. */
export interface RedisListResult {
  nextLink?: string;
  value?: RedisResource[];
}

/** The response of the Redis list keys operation. */
export interface RedisListKeysResult {
  primaryKey?: string;
  secondaryKey?: string;
}

/** Specifies which Redis node(s) to reboot. */
export interface RedisRebootParameters {
  rebootType: string;
  shardId?: number;
}

/** Specifies which Redis access key to reset. */
export interface RedisRegenerateKeyParameters {
  keyType: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link RedisClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

interface RequestSettings {
  query?: Record<string, QueryValue>;
  body?: unknown;
  acceptStatuses?: readonly number[];
  signal?: AbortSignal;
}

/**
 * Typed client for the Azure Redis Cache management API.
 *
 * @example
 * const client = new RedisClient({ headers: { authorization: `Bearer ${token}` } });
 * const caches = await client.list("00000000-0000-0000-0000-000000000000");
 */
export class RedisClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (/^[a-z][a-z0-9+.-]*:/i.test(path) || path.startsWith("//")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Cache/Redis/` */
  async list(subscriptionId: string, options: RequestOptions = {}): Promise<RedisListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Cache/Redis/", { subscriptionId });
    return this.request<RedisListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/` */
  async listByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<RedisListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/",
      { subscriptionId, resourceGroupName }
    );
    return this.request<RedisListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}` */
  async remove(
    subscriptionId: string,
    resourceGroupName: string,
    name: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}",
      { subscriptionId, resourceGroupName, name }
    );
    await this.request<undefined>("DELETE", path, { acceptStatuses: [404], signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}` */
  async get(
    subscriptionId: string,
    resourceGroupName: string,
    name: string,
    options: RequestOptions = {}
  ): Promise<RedisResource> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}",
      { subscriptionId, resourceGroupName, name }
    );
    return this.request<RedisResource>("GET", path, { signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}` */
  async createOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    name: string,
    parameters: RedisCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<RedisResourceWithAccessKey> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}",
      { subscriptionId, resourceGroupName, name }
    );
    return this.request<RedisResourceWithAccessKey>("PUT", path, {
      body: parameters,
      signal: options.signal,
    });
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/forceReboot` */
  async forceReboot(
    subscriptionId: string,
    resourceGroupName: string,
    name: string,
    parameters: RedisRebootParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/forceReboot",
      { subscriptionId, resourceGroupName, name }
    );
    await this.request<undefined>("POST", path, {
      body: parameters,
      acceptStatuses: [404],
      signal: options.signal,
    });
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/listKeys` */
  async listKeys(
    subscriptionId: string,
    resourceGroupName: string,
    name: string,
    options: RequestOptions = {}
  ): Promise<RedisListKeysResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/listKeys",
      { subscriptionId, resourceGroupName, name }
    );
    return this.request<RedisListKeysResult>("POST", path, { signal: options.signal });
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/regenerateKey` */
  async regenerateKey(
    subscriptionId: string,
    resourceGroupName: string,
    name: string,
    parameters: RedisRegenerateKeyParameters,
    options: RequestOptions = {}
  ): Promise<RedisListKeysResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/regenerateKey",
      { subscriptionId, resourceGroupName, name }
    );
    return this.request<RedisListKeysResult>("POST", path, {
      body: parameters,
      signal: options.signal,
    });
  }

  /** Dispatch a single operation with timeout, retry and error normalisation. */
  private async request<T>(method: string, path: string, settings: RequestSettings = {}): Promise<T> {
    const url = this.buildUrl(path, { ...settings.query, "api-version": API_VERSION });
    const accepted = new Set<number>(settings.acceptStatuses ?? []);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      settings.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const payload = settings.body === undefined ? undefined : JSON.stringify(settings.body);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok || accepted.has(response.status));

        if (response.ok || accepted.has(response.status)) {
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
        settings.signal?.removeEventListener("abort", forwardAbort);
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

/** Convenience factory mirroring `new RedisClient(options)`. */
export function createClient(options: ClientOptions = {}): RedisClient {
  return new RedisClient(options);
}
