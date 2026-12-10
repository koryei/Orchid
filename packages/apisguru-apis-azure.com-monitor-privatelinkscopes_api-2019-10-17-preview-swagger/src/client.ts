/**
 * Zero-dependency TypeScript SDK for the Azure Monitor Private Link Scopes API
 * (`apisguru-apis-azure.com-monitor-privatelinkscopes_api-2019-10-17-preview-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/microsoft.insights/privateLinkScopes",
    operationId: "PrivateLinkScopes_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/privateLinkScopes/{scopeName}/privateEndpointConnections",
    operationId: "PrivateEndpointConnections_ListByPrivateLinkScope",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/privateLinkScopes/{scopeName}/privateEndpointConnections/{privateEndpointConnectionName}",
    operationId: "PrivateEndpointConnections_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/privateLinkScopes/{scopeName}/privateEndpointConnections/{privateEndpointConnectionName}",
    operationId: "PrivateEndpointConnections_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/privateLinkScopes/{scopeName}/privateEndpointConnections/{privateEndpointConnectionName}",
    operationId: "PrivateEndpointConnections_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/privateLinkScopes/{scopeName}/privateLinkResources",
    operationId: "PrivateLinkResources_ListByPrivateLinkScope",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/privateLinkScopes/{scopeName}/privateLinkResources/{groupName}",
    operationId: "PrivateLinkResources_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/privateLinkScopes/{scopeName}/scopedResources",
    operationId: "PrivateLinkScopedResources_ListByPrivateLinkScope",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/privateLinkScopes/{scopeName}/scopedResources/{name}",
    operationId: "PrivateLinkScopedResources_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/privateLinkScopes/{scopeName}/scopedResources/{name}",
    operationId: "PrivateLinkScopedResources_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/privateLinkScopes/{scopeName}/scopedResources/{name}",
    operationId: "PrivateLinkScopedResources_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/privateLinkScopes",
    operationId: "PrivateLinkScopes_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/privateLinkScopes/{scopeName}",
    operationId: "PrivateLinkScopes_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/privateLinkScopes/{scopeName}",
    operationId: "PrivateLinkScopes_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/privateLinkScopes/{scopeName}",
    operationId: "PrivateLinkScopes_UpdateTags",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/privateLinkScopes/{scopeName}",
    operationId: "PrivateLinkScopes_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Resource tags map. */
export type Tags = Record<string, string>;

/** Common properties of a proxy resource. */
export interface ProxyResource {
  id?: string;
  name?: string;
  type?: string;
  tags?: Tags;
}

/** An azure resource object. */
export interface PrivateLinkScopesResource {
  id?: string;
  location: string;
  name?: string;
  tags?: Tags;
  type?: string;
}

/** Properties that define an Azure Monitor PrivateLinkScope resource. */
export interface AzureMonitorPrivateLinkScopeProperties {
  provisioningState?: string;
}

/** An Azure Monitor PrivateLinkScope definition. */
export interface AzureMonitorPrivateLinkScope extends PrivateLinkScopesResource {
  properties: AzureMonitorPrivateLinkScopeProperties;
}

/** Describes the list of Azure Monitor PrivateLinkScope resources. */
export interface AzureMonitorPrivateLinkScopeListResult {
  nextLink?: string;
  value: AzureMonitorPrivateLinkScope[];
}

/** Private endpoint which the connection belongs to. */
export interface PrivateEndpointProperty {
  id?: string;
}

/** State of the private endpoint connection. */
export interface PrivateLinkServiceConnectionStateProperty {
  actionsRequired?: string;
  description: string;
  status: string;
}

/** Properties of a private endpoint connection. */
export interface PrivateEndpointConnectionProperties {
  privateEndpoint?: PrivateEndpointProperty;
  privateLinkServiceConnectionState?: PrivateLinkServiceConnectionStateProperty;
  provisioningState?: string;
}

/** A private endpoint connection. */
export interface PrivateEndpointConnection extends ProxyResource {
  properties?: PrivateEndpointConnectionProperties;
}

/** A list of private endpoint connections. */
export interface PrivateEndpointConnectionListResult {
  nextLink?: string;
  value?: PrivateEndpointConnection[];
}

/** Properties of a private link resource. */
export interface PrivateLinkResourceProperties {
  groupId?: string;
  requiredMembers?: string[];
}

/** A private link resource. */
export interface PrivateLinkResource extends ProxyResource {
  properties?: PrivateLinkResourceProperties;
}

/** A list of private link resources. */
export interface PrivateLinkResourceListResult {
  nextLink?: string;
  value?: PrivateLinkResource[];
}

/** Properties of a private link scoped resource. */
export interface ScopedResourceProperties {
  linkedResourceId?: string;
  provisioningState?: string;
}

/** A private link scoped resource. */
export interface ScopedResource extends ProxyResource {
  properties?: ScopedResourceProperties;
}

/** A list of scoped resources in a private link scope. */
export interface ScopedResourceListResult {
  nextLink?: string;
  value?: ScopedResource[];
}

/** A container holding only the tags for a resource. */
export interface TagsResource {
  tags?: Tags;
}

/** Describe the format of an error response. */
export interface ErrorResponse {
  code?: string;
  message?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** ARM API version, defaults to `2019-10-17-preview`. */
  apiVersion?: string;
  /** Default subscription id used by subscription-scoped operations. */
  subscriptionId?: string;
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

/** Options accepted by paginated list operations. */
export interface ListParams {
  subscriptionId?: string;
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
const DEFAULT_API_VERSION = "2019-10-17-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PROVIDER = "Microsoft.Insights/privateLinkScopes";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (/[\r\n]/.test(raw)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (raw.includes("..") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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
 * Typed client for the Azure Monitor Private Link Scopes API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: process.env.AZURE_SUBSCRIPTION_ID });
 * const scopes = await client.listPrivateLinkScopes();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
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

  private subscriptionOf(subscriptionId: string | undefined): string {
    const resolved = subscriptionId ?? this.subscriptionId;
    if (!resolved) {
      throw new Error("Missing required path parameter: subscriptionId");
    }
    return resolved;
  }

  private scopePath(resourceGroupName: string, scopeName: string, subscriptionId: string): string {
    return `/subscriptions/${encodeSegment(subscriptionId)}/resourceGroups/${encodeSegment(
      resourceGroupName
    )}/providers/${PROVIDER}/${encodeSegment(scopeName)}`;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/microsoft.insights/privateLinkScopes`. */
  async listPrivateLinkScopes(
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<AzureMonitorPrivateLinkScopeListResult> {
    const sub = this.subscriptionOf(params.subscriptionId);
    return this.request<AzureMonitorPrivateLinkScopeListResult>(
      "GET",
      `/subscriptions/${encodeSegment(sub)}/providers/microsoft.insights/privateLinkScopes`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../privateLinkScopes/{scopeName}/privateEndpointConnections`. */
  async listPrivateEndpointConnections(
    resourceGroupName: string,
    scopeName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<PrivateEndpointConnectionListResult> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<PrivateEndpointConnectionListResult>(
      "GET",
      `${this.scopePath(resourceGroupName, scopeName, sub)}/privateEndpointConnections`,
      {},
      undefined,
      options
    );
  }

  /** `DELETE .../privateEndpointConnections/{privateEndpointConnectionName}`. */
  async deletePrivateEndpointConnection(
    resourceGroupName: string,
    scopeName: string,
    privateEndpointConnectionName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const sub = this.subscriptionOf(subscriptionId);
    await this.request<unknown>(
      "DELETE",
      `${this.scopePath(resourceGroupName, scopeName, sub)}/privateEndpointConnections/${encodeSegment(
        privateEndpointConnectionName
      )}`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../privateEndpointConnections/{privateEndpointConnectionName}`. */
  async getPrivateEndpointConnection(
    resourceGroupName: string,
    scopeName: string,
    privateEndpointConnectionName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<PrivateEndpointConnection> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<PrivateEndpointConnection>(
      "GET",
      `${this.scopePath(resourceGroupName, scopeName, sub)}/privateEndpointConnections/${encodeSegment(
        privateEndpointConnectionName
      )}`,
      {},
      undefined,
      options
    );
  }

  /** `PUT .../privateEndpointConnections/{privateEndpointConnectionName}`. */
  async createOrUpdatePrivateEndpointConnection(
    resourceGroupName: string,
    scopeName: string,
    privateEndpointConnectionName: string,
    body: PrivateEndpointConnection,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<PrivateEndpointConnection> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<PrivateEndpointConnection>(
      "PUT",
      `${this.scopePath(resourceGroupName, scopeName, sub)}/privateEndpointConnections/${encodeSegment(
        privateEndpointConnectionName
      )}`,
      {},
      body,
      options
    );
  }

  /** `GET .../privateLinkScopes/{scopeName}/privateLinkResources`. */
  async listPrivateLinkResources(
    resourceGroupName: string,
    scopeName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<PrivateLinkResourceListResult> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<PrivateLinkResourceListResult>(
      "GET",
      `${this.scopePath(resourceGroupName, scopeName, sub)}/privateLinkResources`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../privateLinkResources/{groupName}`. */
  async getPrivateLinkResource(
    resourceGroupName: string,
    scopeName: string,
    groupName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<PrivateLinkResource> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<PrivateLinkResource>(
      "GET",
      `${this.scopePath(resourceGroupName, scopeName, sub)}/privateLinkResources/${encodeSegment(groupName)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../privateLinkScopes/{scopeName}/scopedResources`. */
  async listScopedResources(
    resourceGroupName: string,
    scopeName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ScopedResourceListResult> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<ScopedResourceListResult>(
      "GET",
      `${this.scopePath(resourceGroupName, scopeName, sub)}/scopedResources`,
      {},
      undefined,
      options
    );
  }

  /** `DELETE .../scopedResources/{name}`. */
  async deleteScopedResource(
    resourceGroupName: string,
    scopeName: string,
    name: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const sub = this.subscriptionOf(subscriptionId);
    await this.request<unknown>(
      "DELETE",
      `${this.scopePath(resourceGroupName, scopeName, sub)}/scopedResources/${encodeSegment(name)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../scopedResources/{name}`. */
  async getScopedResource(
    resourceGroupName: string,
    scopeName: string,
    name: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ScopedResource> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<ScopedResource>(
      "GET",
      `${this.scopePath(resourceGroupName, scopeName, sub)}/scopedResources/${encodeSegment(name)}`,
      {},
      undefined,
      options
    );
  }

  /** `PUT .../scopedResources/{name}`. */
  async createOrUpdateScopedResource(
    resourceGroupName: string,
    scopeName: string,
    name: string,
    body: ScopedResource,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ScopedResource> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<ScopedResource>(
      "PUT",
      `${this.scopePath(resourceGroupName, scopeName, sub)}/scopedResources/${encodeSegment(name)}`,
      {},
      body,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/privateLinkScopes`. */
  async listPrivateLinkScopesByResourceGroup(
    resourceGroupName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<AzureMonitorPrivateLinkScopeListResult> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<AzureMonitorPrivateLinkScopeListResult>(
      "GET",
      `/subscriptions/${encodeSegment(sub)}/resourceGroups/${encodeSegment(
        resourceGroupName
      )}/providers/microsoft.insights/privateLinkScopes`,
      {},
      undefined,
      options
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/privateLinkScopes/{scopeName}`. */
  async deletePrivateLinkScope(
    resourceGroupName: string,
    scopeName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const sub = this.subscriptionOf(subscriptionId);
    await this.request<unknown>(
      "DELETE",
      `/subscriptions/${encodeSegment(sub)}/resourceGroups/${encodeSegment(
        resourceGroupName
      )}/providers/microsoft.insights/privateLinkScopes/${encodeSegment(scopeName)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/privateLinkScopes/{scopeName}`. */
  async getPrivateLinkScope(
    resourceGroupName: string,
    scopeName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<AzureMonitorPrivateLinkScope> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<AzureMonitorPrivateLinkScope>(
      "GET",
      `/subscriptions/${encodeSegment(sub)}/resourceGroups/${encodeSegment(
        resourceGroupName
      )}/providers/microsoft.insights/privateLinkScopes/${encodeSegment(scopeName)}`,
      {},
      undefined,
      options
    );
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/privateLinkScopes/{scopeName}`. */
  async updateTags(
    resourceGroupName: string,
    scopeName: string,
    body: TagsResource,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<AzureMonitorPrivateLinkScope> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<AzureMonitorPrivateLinkScope>(
      "PATCH",
      `/subscriptions/${encodeSegment(sub)}/resourceGroups/${encodeSegment(
        resourceGroupName
      )}/providers/microsoft.insights/privateLinkScopes/${encodeSegment(scopeName)}`,
      {},
      body,
      options
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/privateLinkScopes/{scopeName}`. */
  async createOrUpdatePrivateLinkScope(
    resourceGroupName: string,
    scopeName: string,
    body: AzureMonitorPrivateLinkScope,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<AzureMonitorPrivateLinkScope> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<AzureMonitorPrivateLinkScope>(
      "PUT",
      `/subscriptions/${encodeSegment(sub)}/resourceGroups/${encodeSegment(
        resourceGroupName
      )}/providers/microsoft.insights/privateLinkScopes/${encodeSegment(scopeName)}`,
      {},
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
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
