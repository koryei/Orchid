/**
 * Zero-dependency TypeScript SDK for the Azure Private Endpoints API
 * (`apisguru-apis-azure.com-network-privateendpoint-2019-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Private Endpoints OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/availablePrivateEndpointTypes",
    operationId: "AvailablePrivateEndpointTypes_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/privateEndpoints",
    operationId: "PrivateEndpoints_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/locations/{location}/availablePrivateEndpointTypes",
    operationId: "AvailablePrivateEndpointTypes_ListByResourceGroup",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateEndpoints",
    operationId: "PrivateEndpoints_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateEndpoints/{privateEndpointName}",
    operationId: "PrivateEndpoints_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateEndpoints/{privateEndpointName}",
    operationId: "PrivateEndpoints_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateEndpoints/{privateEndpointName}",
    operationId: "PrivateEndpoints_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The information of an available private endpoint type. */
export interface AvailablePrivateEndpointType {
  readonly id?: string;
  readonly name?: string;
  readonly resourceName?: string;
  readonly type?: string;
}

/** An array of available private endpoint types. */
export interface AvailablePrivateEndpointTypesResult {
  readonly nextLink?: string;
  readonly value?: readonly AvailablePrivateEndpointType[];
}

/** A reference to a sub-resource. */
export interface SubResource {
  readonly id?: string;
}

/** The state of the connection between consumer and provider. */
export interface PrivateLinkServiceConnectionState {
  readonly actionsRequired?: string;
  readonly description?: string;
  readonly status?: string;
}

/** Properties of a private link service connection. */
export interface PrivateLinkServiceConnectionProperties {
  readonly groupIds?: readonly string[];
  readonly privateLinkServiceConnectionState?: PrivateLinkServiceConnectionState;
  readonly privateLinkServiceId?: string;
  readonly provisioningState?: string;
  readonly requestMessage?: string;
}

/** A private link service connection resource. */
export interface PrivateLinkServiceConnection extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: PrivateLinkServiceConnectionProperties;
  readonly type?: string;
}

/** Properties of a private endpoint. */
export interface PrivateEndpointProperties {
  readonly manualPrivateLinkServiceConnections?: readonly PrivateLinkServiceConnection[];
  readonly networkInterfaces?: readonly SubResource[];
  readonly privateLinkServiceConnections?: readonly PrivateLinkServiceConnection[];
  readonly provisioningState?: string;
  readonly subnet?: SubResource;
}

/** Common Azure resource representation. */
export interface AzureResource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Private endpoint resource. */
export interface PrivateEndpoint extends AzureResource {
  readonly etag?: string;
  readonly properties?: PrivateEndpointProperties;
}

/** Response for the list private endpoints call. */
export interface PrivateEndpointListResult {
  readonly nextLink?: string;
  readonly value?: readonly PrivateEndpoint[];
}

/** Constructor options for {@link PrivateEndpointsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2019-04-01`. */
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
const DEFAULT_API_VERSION = "2019-04-01";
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
  const filled = template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
  });
  return filled.replace(/\/{2,}/g, "/");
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
 * Typed client for the Azure Private Endpoints management API.
 *
 * @example
 * const client = new PrivateEndpointsClient({ token: process.env.AZURE_TOKEN });
 * const endpoints = await client.listPrivateEndpointsBySubscription("sub-id");
 */
export class PrivateEndpointsClient {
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

  /** `GET .../subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/availablePrivateEndpointTypes` - list available private endpoint types in a subscription region. */
  async listAvailablePrivateEndpointTypes(
    subscriptionId: string,
    location: string,
    options: RequestOptions = {}
  ): Promise<AvailablePrivateEndpointTypesResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/availablePrivateEndpointTypes",
      { subscriptionId, location }
    );
    return this.send<AvailablePrivateEndpointTypesResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../subscriptions/{subscriptionId}/providers/Microsoft.Network/privateEndpoints` - list private endpoints in a subscription. */
  async listPrivateEndpointsBySubscription(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<PrivateEndpointListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/privateEndpoints", {
      subscriptionId,
    });
    return this.send<PrivateEndpointListResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/locations/{location}/availablePrivateEndpointTypes` - list available private endpoint types in a resource group region. */
  async listAvailablePrivateEndpointTypesByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    location: string,
    options: RequestOptions = {}
  ): Promise<AvailablePrivateEndpointTypesResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/locations/{location}/availablePrivateEndpointTypes",
      { subscriptionId, resourceGroupName, location }
    );
    return this.send<AvailablePrivateEndpointTypesResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateEndpoints` - list private endpoints in a resource group. */
  async listPrivateEndpoints(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<PrivateEndpointListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateEndpoints",
      { subscriptionId, resourceGroupName }
    );
    return this.send<PrivateEndpointListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE .../privateEndpoints/{privateEndpointName}` - delete a private endpoint. */
  async deletePrivateEndpoint(
    subscriptionId: string,
    resourceGroupName: string,
    privateEndpointName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateEndpoints/{privateEndpointName}",
      { subscriptionId, resourceGroupName, privateEndpointName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET .../privateEndpoints/{privateEndpointName}` - get a private endpoint, optionally expanding referenced resources. */
  async getPrivateEndpoint(
    subscriptionId: string,
    resourceGroupName: string,
    privateEndpointName: string,
    expand?: string,
    options: RequestOptions = {}
  ): Promise<PrivateEndpoint> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateEndpoints/{privateEndpointName}",
      { subscriptionId, resourceGroupName, privateEndpointName }
    );
    return this.send<PrivateEndpoint>("GET", path, {
      query: { "$expand": expand },
      signal: options.signal,
    });
  }

  /** `PUT .../privateEndpoints/{privateEndpointName}` - create or update a private endpoint. */
  async createOrUpdatePrivateEndpoint(
    subscriptionId: string,
    resourceGroupName: string,
    privateEndpointName: string,
    body: PrivateEndpoint,
    options: RequestOptions = {}
  ): Promise<PrivateEndpoint> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateEndpoints/{privateEndpointName}",
      { subscriptionId, resourceGroupName, privateEndpointName }
    );
    return this.send<PrivateEndpoint>("PUT", path, { body, signal: options.signal });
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

/** Convenience factory mirroring `new PrivateEndpointsClient(options)`. */
export function createClient(options: ClientOptions = {}): PrivateEndpointsClient {
  return new PrivateEndpointsClient(options);
}
