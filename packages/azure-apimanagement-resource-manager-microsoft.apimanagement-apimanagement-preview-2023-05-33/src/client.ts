/**
 * Zero-dependency TypeScript SDK for the Azure API Management
 * Private Endpoint Connections API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-05-33`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const CONNECTIONS_PATH = `${SERVICE_PATH}/privateEndpointConnections`;
const CONNECTION_PATH = `${CONNECTIONS_PATH}/{privateEndpointConnectionName}`;
const LINK_RESOURCES_PATH = `${SERVICE_PATH}/privateLinkResources`;
const LINK_RESOURCE_PATH = `${LINK_RESOURCES_PATH}/{privateLinkSubResourceName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: CONNECTIONS_PATH, operationId: "PrivateEndpointConnection_ListByService" },
  { method: "GET", path: CONNECTION_PATH, operationId: "PrivateEndpointConnection_GetByName" },
  { method: "PUT", path: CONNECTION_PATH, operationId: "PrivateEndpointConnection_CreateOrUpdate" },
  { method: "DELETE", path: CONNECTION_PATH, operationId: "PrivateEndpointConnection_Delete" },
  { method: "GET", path: LINK_RESOURCES_PATH, operationId: "PrivateEndpointConnection_ListPrivateLinkResources" },
  { method: "GET", path: LINK_RESOURCE_PATH, operationId: "PrivateEndpointConnection_GetPrivateLinkResource" },
];

/** Default API version of the OpenAPI document. */
export const DEFAULT_API_VERSION = "2023-05-01-preview";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters shared by every operation. */
export interface ServiceParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Path parameters for a single private endpoint connection. */
export interface ConnectionParams extends ServiceParams {
  privateEndpointConnectionName: string;
}

/** Path parameters for a single private link sub-resource. */
export interface LinkResourceParams extends ServiceParams {
  privateLinkSubResourceName: string;
}

/** Private endpoint connection properties. */
export interface PrivateEndpointConnectionProperties {
  readonly privateEndpoint?: { readonly id?: string } | null;
  readonly privateLinkServiceConnectionState?: {
    readonly status?: string;
    readonly description?: string;
    readonly actionsRequired?: string;
  } | null;
  readonly provisioningState?: string;
}

/** A private endpoint connection resource. */
export interface PrivateEndpointConnection {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: PrivateEndpointConnectionProperties;
}

/** Paged list of private endpoint connections. */
export interface PrivateEndpointConnectionListResult {
  readonly value?: readonly PrivateEndpointConnection[];
  readonly nextLink?: string;
}

/** Request body for approving or rejecting a private endpoint connection. */
export interface PrivateEndpointConnectionRequest {
  readonly id?: string;
  readonly properties?: PrivateEndpointConnectionProperties;
}

/** A private link resource. */
export interface PrivateLinkResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly groupId?: string;
    readonly requiredMembers?: readonly string[];
    readonly requiredZoneNames?: readonly string[];
  };
}

/** Paged list of private link resources. */
export interface PrivateLinkResourceListResult {
  readonly value?: readonly PrivateLinkResource[];
  readonly nextLink?: string;
}

/** Azure resource-manager error payload. */
export interface ErrorResponse {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
    readonly target?: string;
    readonly details?: readonly ErrorResponse[] | null;
  };
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /** Azure API version query parameter (default `2023-05-01-preview`). */
  apiVersion?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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

function encodeSegment(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

/** Expand `{placeholder}` segments of an endpoint path. */
export function expandPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeSegment(key, value);
  });
}

/**
 * Typed client for the Azure API Management Private Endpoint Connections API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const connections = await client.listByService({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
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
    this.timeoutMs = options.timeoutMs ?? 30_000;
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
    const origin = new URL(base).origin;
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

  /** `GET .../privateEndpointConnections` — list private endpoint connections of a service. */
  async listByService(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<PrivateEndpointConnectionListResult> {
    return this.request<PrivateEndpointConnectionListResult>(
      "GET",
      expandPath(CONNECTIONS_PATH, { ...params }),
      options
    );
  }

  /** `GET .../privateEndpointConnections/{name}` — get one private endpoint connection. */
  async getByName(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<PrivateEndpointConnection> {
    return this.request<PrivateEndpointConnection>(
      "GET",
      expandPath(CONNECTION_PATH, { ...params }),
      options
    );
  }

  /** `PUT .../privateEndpointConnections/{name}` — create or update a connection. */
  async createOrUpdate(
    params: ConnectionParams,
    body: PrivateEndpointConnectionRequest,
    options: RequestOptions = {}
  ): Promise<PrivateEndpointConnection> {
    return this.request<PrivateEndpointConnection>(
      "PUT",
      expandPath(CONNECTION_PATH, { ...params }),
      options,
      body
    );
  }

  /** `DELETE .../privateEndpointConnections/{name}` — delete a connection. */
  async deleteConnection(params: ConnectionParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", expandPath(CONNECTION_PATH, { ...params }), options);
  }

  /** `GET .../privateLinkResources` — list private link resources. */
  async listPrivateLinkResources(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<PrivateLinkResourceListResult> {
    return this.request<PrivateLinkResourceListResult>(
      "GET",
      expandPath(LINK_RESOURCES_PATH, { ...params }),
      options
    );
  }

  /** `GET .../privateLinkResources/{name}` — get one private link resource. */
  async getPrivateLinkResource(
    params: LinkResourceParams,
    options: RequestOptions = {}
  ): Promise<PrivateLinkResource> {
    return this.request<PrivateLinkResource>(
      "GET",
      expandPath(LINK_RESOURCE_PATH, { ...params }),
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion });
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
