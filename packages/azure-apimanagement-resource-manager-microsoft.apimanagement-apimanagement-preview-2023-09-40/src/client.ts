/**
 * Zero-dependency TypeScript SDK for the Azure API Management private endpoint
 * connection service (`azure-apimanagement-resource-manager-...-2023-09-40`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const CONNECTIONS_PATH = `${SERVICE_BASE}/privateEndpointConnections`;
const CONNECTION_PATH = `${CONNECTIONS_PATH}/{privateEndpointConnectionName}`;
const LINKS_PATH = `${SERVICE_BASE}/privateLinkResources`;
const LINK_PATH = `${LINKS_PATH}/{privateLinkSubResourceName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: CONNECTIONS_PATH, operationId: "PrivateEndpointConnection_ListByService" },
  { method: "GET", path: CONNECTION_PATH, operationId: "PrivateEndpointConnection_GetByName" },
  { method: "PUT", path: CONNECTION_PATH, operationId: "PrivateEndpointConnection_CreateOrUpdate" },
  { method: "DELETE", path: CONNECTION_PATH, operationId: "PrivateEndpointConnection_Delete" },
  { method: "GET", path: LINKS_PATH, operationId: "PrivateEndpointConnection_ListPrivateLinkResources" },
  { method: "GET", path: LINK_PATH, operationId: "PrivateEndpointConnection_GetPrivateLinkResource" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated service routes. */
export type PathValue = string | number | boolean;

/** The status of the private endpoint connection. */
export type PrivateEndpointConnectionProvisioningState = "Succeeded" | "Creating" | "Deleting" | "Failed";

/** The private endpoint connection status. */
export type PrivateEndpointServiceConnectionStatus = "Pending" | "Approved" | "Rejected";

/** A private endpoint owned by the connection. */
export interface PrivateEndpoint {
  readonly id?: string;
}

/** The connection state of the private endpoint connection. */
export interface PrivateLinkServiceConnectionState {
  readonly actionsRequired?: string;
  readonly description?: string;
  readonly status?: PrivateEndpointServiceConnectionStatus;
}

/** Private endpoint connection resource properties. */
export interface PrivateEndpointConnectionProperties {
  readonly groupIds?: readonly string[];
  readonly privateEndpoint?: PrivateEndpoint;
  readonly privateLinkServiceConnectionState?: PrivateLinkServiceConnectionState;
  readonly provisioningState?: PrivateEndpointConnectionProvisioningState;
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
  readonly nextLink?: string;
  readonly value?: readonly PrivateEndpointConnection[];
}

/** Request body accepted by the create-or-update operation. */
export interface PrivateEndpointConnectionRequest {
  readonly id?: string;
  readonly properties?: PrivateEndpointConnectionProperties;
}

/** A private link resource exposed by the service. */
export interface PrivateLinkResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: PrivateLinkResourceProperties;
  readonly requiredMembers?: readonly string[];
  readonly requiredZoneNames?: readonly string[];
}

/** Properties of a private link resource. */
export interface PrivateLinkResourceProperties {
  readonly groupId?: string;
  readonly requiredMembers?: readonly string[];
  readonly requiredZoneNames?: readonly string[];
}

/** Paged list of private link resources. */
export interface PrivateLinkResourceListResult {
  readonly value?: readonly PrivateLinkResource[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  readonly apiVersion?: string;
}

/** Parameters shared by every service-scoped route. */
export interface ServiceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Parameters for the private endpoint connection routes. */
export interface ConnectionParams extends ServiceParams {
  readonly privateEndpointConnectionName: string;
}

/** Parameters for the private link resource routes. */
export interface LinkParams extends ServiceParams {
  readonly privateLinkSubResourceName: string;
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
const DEFAULT_API_VERSION = "2023-09-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const JSON_CONTENT_TYPE = "application/json";

interface RequestConfig {
  readonly pathParams?: Record<string, PathValue>;
  readonly query?: Record<string, QueryValue>;
  readonly headers?: Record<string, string>;
  readonly body?: unknown;
  readonly options: RequestOptions;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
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

function servicePathParams(params: ServiceParams): Record<string, PathValue> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    serviceName: params.serviceName,
  };
}

function connectionPathParams(params: ConnectionParams): Record<string, PathValue> {
  return { ...servicePathParams(params), privateEndpointConnectionName: params.privateEndpointConnectionName };
}

function linkPathParams(params: LinkParams): Record<string, PathValue> {
  return { ...servicePathParams(params), privateLinkSubResourceName: params.privateLinkSubResourceName };
}

/**
 * Typed client for the Azure API Management private endpoint connection service.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const connections = await client.privateEndpointConnectionsListByService({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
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

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../privateEndpointConnections` - lists the private endpoint connections of the service. */
  async privateEndpointConnectionsListByService(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<PrivateEndpointConnectionListResult> {
    return this.request<PrivateEndpointConnectionListResult>("GET", CONNECTIONS_PATH, {
      pathParams: servicePathParams(params),
      options,
    });
  }

  /** `GET .../privateEndpointConnections/{name}` - gets one private endpoint connection. */
  async privateEndpointConnectionsGetByName(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<PrivateEndpointConnection> {
    return this.request<PrivateEndpointConnection>("GET", CONNECTION_PATH, {
      pathParams: connectionPathParams(params),
      options,
    });
  }

  /** `PUT .../privateEndpointConnections/{name}` - creates or updates a private endpoint connection. */
  async privateEndpointConnectionsCreateOrUpdate(
    params: ConnectionParams,
    body: PrivateEndpointConnectionRequest,
    options: RequestOptions = {}
  ): Promise<PrivateEndpointConnection> {
    return this.request<PrivateEndpointConnection>("PUT", CONNECTION_PATH, {
      pathParams: connectionPathParams(params),
      body,
      options,
    });
  }

  /** `DELETE .../privateEndpointConnections/{name}` - deletes a private endpoint connection. */
  async privateEndpointConnectionsDelete(params: ConnectionParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", CONNECTION_PATH, {
      pathParams: connectionPathParams(params),
      options,
    });
  }

  /** `GET .../privateLinkResources` - lists the private link resources of the service. */
  async privateLinkResourcesList(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<PrivateLinkResourceListResult> {
    return this.request<PrivateLinkResourceListResult>("GET", LINKS_PATH, {
      pathParams: servicePathParams(params),
      options,
    });
  }

  /** `GET .../privateLinkResources/{name}` - gets one private link resource. */
  async privateLinkResourcesGet(params: LinkParams, options: RequestOptions = {}): Promise<PrivateLinkResource> {
    return this.request<PrivateLinkResource>("GET", LINK_PATH, {
      pathParams: linkPathParams(params),
      options,
    });
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(method: string, pathTemplate: string, config: RequestConfig): Promise<T> {
    const options = config.options;
    const url = this.buildUrl(pathTemplate, config.pathParams ?? {}, {
      ...(config.query ?? {}),
      "api-version": options.apiVersion ?? this.apiVersion,
    });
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
        headers.set("Accept", JSON_CONTENT_TYPE);
        for (const [key, value] of Object.entries(config.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        let body: string | undefined;
        if (config.body !== undefined) {
          headers.set("Content-Type", JSON_CONTENT_TYPE);
          body = JSON.stringify(config.body);
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
