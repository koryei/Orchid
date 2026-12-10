/**
 * Zero-dependency TypeScript SDK for the Azure Management Locks API
 * (`apisguru-apis-azure.com-resources-locks-2016-09-01-swagger`).
 *
 * Management locks protect Azure resources from being deleted or modified,
 * using only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Management Locks OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.Authorization/operations", operationId: "AuthorizationOperations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/locks",
    operationId: "ManagementLocks_ListAtSubscriptionLevel",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/locks/{lockName}",
    operationId: "ManagementLocks_DeleteAtSubscriptionLevel",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/locks/{lockName}",
    operationId: "ManagementLocks_GetAtSubscriptionLevel",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/locks/{lockName}",
    operationId: "ManagementLocks_CreateOrUpdateAtSubscriptionLevel",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/locks",
    operationId: "ManagementLocks_ListAtResourceGroupLevel",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/locks/{lockName}",
    operationId: "ManagementLocks_DeleteAtResourceGroupLevel",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/locks/{lockName}",
    operationId: "ManagementLocks_GetAtResourceGroupLevel",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/locks/{lockName}",
    operationId: "ManagementLocks_CreateOrUpdateAtResourceGroupLevel",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/locks",
    operationId: "ManagementLocks_ListAtResourceLevel",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/locks/{lockName}",
    operationId: "ManagementLocks_DeleteAtResourceLevel",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/locks/{lockName}",
    operationId: "ManagementLocks_GetAtResourceLevel",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/locks/{lockName}",
    operationId: "ManagementLocks_CreateOrUpdateAtResourceLevel",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.Authorization/locks",
    operationId: "ManagementLocks_ListByScope",
  },
  {
    method: "DELETE",
    path: "/{scope}/providers/Microsoft.Authorization/locks/{lockName}",
    operationId: "ManagementLocks_DeleteByScope",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.Authorization/locks/{lockName}",
    operationId: "ManagementLocks_GetByScope",
  },
  {
    method: "PUT",
    path: "/{scope}/providers/Microsoft.Authorization/locks/{lockName}",
    operationId: "ManagementLocks_CreateOrUpdateByScope",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The level of the lock. */
export type LockLevel = "NotSpecified" | "CanNotDelete" | "ReadOnly";

/** Lock owner properties. */
export interface ManagementLockOwner {
  readonly applicationId?: string;
}

/** The lock properties. */
export interface ManagementLockProperties {
  readonly level: LockLevel;
  readonly notes?: string;
  readonly owners?: readonly ManagementLockOwner[];
}

/** The lock information. */
export interface ManagementLockObject {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: ManagementLockProperties;
  readonly type?: string;
}

/** Body accepted by the create-or-update lock operations. */
export interface ManagementLockCreateOrUpdateParameters {
  readonly properties: ManagementLockProperties;
}

/** The list of locks. */
export interface ManagementLockListResult {
  readonly nextLink?: string;
  readonly value?: readonly ManagementLockObject[];
}

/** The object that represents an operation. */
export interface OperationDisplay {
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** Microsoft.Authorization operation. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
}

/** Result of the request to list Microsoft.Authorization operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** Optional OData filter for the list operations. */
export interface FilterOptions {
  readonly filter?: string;
}

/** Constructor options for {@link ManagementLockClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2016-09-01`. */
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
const DEFAULT_API_VERSION = "2016-09-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const PATH_LIKE_PARAMS: ReadonlySet<string> = new Set(["scope", "parentResourcePath", "resourceType"]);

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

function encodeResourcePath(value: string): string {
  const segments: string[] = [];
  for (const part of value.split("/")) {
    if (part.length === 0) {
      continue;
    }
    if (part === "." || part === "..") {
      throw new Error("Path traversal segment rejected");
    }
    segments.push(encodeURIComponent(part));
  }
  if (segments.length === 0) {
    throw new Error("Missing path parameter");
  }
  return `/${segments.join("/")}`;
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
      return PATH_LIKE_PARAMS.has(key) ? encodeResourcePath(value) : encodeSegment(key, value);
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

/**
 * Typed client for the Azure Management Locks API.
 *
 * @example
 * const client = new ManagementLockClient({ token: process.env.AZURE_TOKEN });
 * const locks = await client.listLocksAtSubscriptionLevel(subscriptionId);
 */
export class ManagementLockClient {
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

  /** `GET /providers/Microsoft.Authorization/operations` - lists the available Microsoft.Authorization REST API operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.send<OperationListResult>("GET", "/providers/Microsoft.Authorization/operations", {
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/locks` - gets all the management locks for a subscription. */
  async listLocksAtSubscriptionLevel(
    subscriptionId: string,
    params: FilterOptions = {},
    options: RequestOptions = {}
  ): Promise<ManagementLockListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/locks", {
      subscriptionId,
    });
    return this.send<ManagementLockListResult>("GET", path, {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/locks/{lockName}` - deletes the management lock at the subscription level. */
  async deleteLockAtSubscriptionLevel(
    subscriptionId: string,
    lockName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/locks/{lockName}", {
      subscriptionId,
      lockName,
    });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/locks/{lockName}` - gets a management lock at the subscription level. */
  async getLockAtSubscriptionLevel(
    subscriptionId: string,
    lockName: string,
    options: RequestOptions = {}
  ): Promise<ManagementLockObject> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/locks/{lockName}", {
      subscriptionId,
      lockName,
    });
    return this.send<ManagementLockObject>("GET", path, { signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/locks/{lockName}` - creates or updates a management lock at the subscription level. */
  async createOrUpdateLockAtSubscriptionLevel(
    subscriptionId: string,
    lockName: string,
    body: ManagementLockCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<ManagementLockObject> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/locks/{lockName}", {
      subscriptionId,
      lockName,
    });
    return this.send<ManagementLockObject>("PUT", path, { body, signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/locks` - gets all the management locks for a resource group. */
  async listLocksAtResourceGroupLevel(
    subscriptionId: string,
    resourceGroupName: string,
    params: FilterOptions = {},
    options: RequestOptions = {}
  ): Promise<ManagementLockListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/locks",
      { subscriptionId, resourceGroupName }
    );
    return this.send<ManagementLockListResult>("GET", path, {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/locks/{lockName}` - deletes a management lock at the resource group level. */
  async deleteLockAtResourceGroupLevel(
    subscriptionId: string,
    resourceGroupName: string,
    lockName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/locks/{lockName}",
      { subscriptionId, resourceGroupName, lockName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/locks/{lockName}` - gets a management lock at the resource group level. */
  async getLockAtResourceGroupLevel(
    subscriptionId: string,
    resourceGroupName: string,
    lockName: string,
    options: RequestOptions = {}
  ): Promise<ManagementLockObject> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/locks/{lockName}",
      { subscriptionId, resourceGroupName, lockName }
    );
    return this.send<ManagementLockObject>("GET", path, { signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/locks/{lockName}` - creates or updates a management lock at the resource group level. */
  async createOrUpdateLockAtResourceGroupLevel(
    subscriptionId: string,
    resourceGroupName: string,
    lockName: string,
    body: ManagementLockCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<ManagementLockObject> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/locks/{lockName}",
      { subscriptionId, resourceGroupName, lockName }
    );
    return this.send<ManagementLockObject>("PUT", path, { body, signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/locks` - gets all the management locks for a resource or any level below it. */
  async listLocksAtResourceLevel(
    subscriptionId: string,
    resourceGroupName: string,
    resourceProviderNamespace: string,
    parentResourcePath: string,
    resourceType: string,
    resourceName: string,
    params: FilterOptions = {},
    options: RequestOptions = {}
  ): Promise<ManagementLockListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/locks",
      { subscriptionId, resourceGroupName, resourceProviderNamespace, parentResourcePath, resourceType, resourceName }
    );
    return this.send<ManagementLockListResult>("GET", path, {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/locks/{lockName}` - deletes the management lock of a resource or any level below it. */
  async deleteLockAtResourceLevel(
    subscriptionId: string,
    resourceGroupName: string,
    resourceProviderNamespace: string,
    parentResourcePath: string,
    resourceType: string,
    resourceName: string,
    lockName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/locks/{lockName}",
      {
        subscriptionId,
        resourceGroupName,
        resourceProviderNamespace,
        parentResourcePath,
        resourceType,
        resourceName,
        lockName,
      }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/locks/{lockName}` - gets the management lock of a resource or any level below it. */
  async getLockAtResourceLevel(
    subscriptionId: string,
    resourceGroupName: string,
    resourceProviderNamespace: string,
    parentResourcePath: string,
    resourceType: string,
    resourceName: string,
    lockName: string,
    options: RequestOptions = {}
  ): Promise<ManagementLockObject> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/locks/{lockName}",
      {
        subscriptionId,
        resourceGroupName,
        resourceProviderNamespace,
        parentResourcePath,
        resourceType,
        resourceName,
        lockName,
      }
    );
    return this.send<ManagementLockObject>("GET", path, { signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/locks/{lockName}` - creates or updates a management lock at the resource level or any level below it. */
  async createOrUpdateLockAtResourceLevel(
    subscriptionId: string,
    resourceGroupName: string,
    resourceProviderNamespace: string,
    parentResourcePath: string,
    resourceType: string,
    resourceName: string,
    lockName: string,
    body: ManagementLockCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<ManagementLockObject> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/locks/{lockName}",
      {
        subscriptionId,
        resourceGroupName,
        resourceProviderNamespace,
        parentResourcePath,
        resourceType,
        resourceName,
        lockName,
      }
    );
    return this.send<ManagementLockObject>("PUT", path, { body, signal: options.signal });
  }

  /** `GET /{scope}/providers/Microsoft.Authorization/locks` - gets all the management locks for a scope. */
  async listLocksByScope(
    scope: string,
    params: FilterOptions = {},
    options: RequestOptions = {}
  ): Promise<ManagementLockListResult> {
    const path = fillPath("/{scope}/providers/Microsoft.Authorization/locks", { scope });
    return this.send<ManagementLockListResult>("GET", path, {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `DELETE /{scope}/providers/Microsoft.Authorization/locks/{lockName}` - deletes a management lock by scope. */
  async deleteLockByScope(scope: string, lockName: string, options: RequestOptions = {}): Promise<void> {
    const path = fillPath("/{scope}/providers/Microsoft.Authorization/locks/{lockName}", { scope, lockName });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET /{scope}/providers/Microsoft.Authorization/locks/{lockName}` - gets a management lock by scope. */
  async getLockByScope(
    scope: string,
    lockName: string,
    options: RequestOptions = {}
  ): Promise<ManagementLockObject> {
    const path = fillPath("/{scope}/providers/Microsoft.Authorization/locks/{lockName}", { scope, lockName });
    return this.send<ManagementLockObject>("GET", path, { signal: options.signal });
  }

  /** `PUT /{scope}/providers/Microsoft.Authorization/locks/{lockName}` - creates or updates a management lock by scope. */
  async createOrUpdateLockByScope(
    scope: string,
    lockName: string,
    body: ManagementLockCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<ManagementLockObject> {
    const path = fillPath("/{scope}/providers/Microsoft.Authorization/locks/{lockName}", { scope, lockName });
    return this.send<ManagementLockObject>("PUT", path, { body, signal: options.signal });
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

/** Convenience factory mirroring `new ManagementLockClient(options)`. */
export function createClient(options: ClientOptions = {}): ManagementLockClient {
  return new ManagementLockClient(options);
}
