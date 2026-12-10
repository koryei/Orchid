/**
 * Zero-dependency TypeScript SDK for the Azure API Management
 * Private Endpoint Connection REST API (api-version 2022-04-01-preview).
 *
 * Uses only Web Standards (`fetch`, `URL`, `Headers`, `AbortController`), so the
 * same code runs in browsers, Bun, Deno and Node 18+ without polyfills.
 */

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

/** Private endpoint connection state as reported by Azure. */
export interface PrivateEndpointConnection {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: PrivateEndpointConnectionProperties;
}

export interface PrivateEndpointConnectionProperties {
  readonly privateEndpoint?: PrivateEndpoint;
  readonly privateLinkServiceConnectionState?: PrivateLinkServiceConnectionState;
  readonly provisioningState?: string;
}

export interface PrivateEndpoint {
  readonly id?: string;
  readonly resourceId?: string;
  readonly subnetArmId?: string;
}

export interface PrivateLinkServiceConnectionState {
  readonly status?: string;
  readonly description?: string;
  readonly actionsRequired?: string;
}

export interface PrivateEndpointConnectionListResult {
  readonly value?: PrivateEndpointConnection[];
  readonly nextLink?: string;
}

export interface PrivateLinkResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: PrivateLinkResourceProperties;
}

export interface PrivateLinkResourceProperties {
  readonly groupId?: string;
  readonly requiredMembers?: string[];
  readonly requiredZoneNames?: string[];
}

export interface PrivateLinkResourceListResult {
  readonly value?: PrivateLinkResource[];
  readonly nextLink?: string;
}

export interface ErrorResponse {
  readonly error?: ErrorDetail;
}

export interface ErrorDetail {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
  readonly details?: ErrorDetail[];
}

/** Body accepted by the create-or-update operation. */
export interface PrivateEndpointConnectionRequest {
  readonly id?: string;
  readonly properties?: PrivateEndpointConnectionProperties;
}

export type QueryValue = string | number | boolean | undefined | null;
export type QueryParams = { readonly [key: string]: QueryValue };

export interface RequestOptions {
  readonly query?: QueryParams;
  readonly body?: unknown;
  readonly headers?: { readonly [key: string]: string };
  readonly signal?: AbortSignal;
}

export interface ClientConfig {
  readonly baseUrl?: string;
  readonly subscriptionId?: string;
  readonly accessToken?: string;
  readonly apiVersion?: string;
  readonly fetch?: FetchLike;
  readonly headers?: { readonly [key: string]: string };
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
}

export interface ServiceScope {
  readonly subscriptionId?: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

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
const DEFAULT_API_VERSION = "2022-04-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_CHARS = /[\r\n\0]/;

function assertSafeHeader(name: string, value: string): string {
  if (UNSAFE_CHARS.test(value)) {
    throw new Error(`Unsafe characters in header ${name}`);
  }
  return value;
}

function encodePathSegment(value: string): string {
  if (value.length === 0 || value.includes("..") || value.includes("/") || value.includes("\\") || UNSAFE_CHARS.test(value)) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: { readonly [key: string]: string },
  query?: QueryParams
): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
    return encodePathSegment(value);
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
    }
  }
  return url;
}

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const CONNECTION_PATH = `${SERVICE_BASE}/privateEndpointConnections/{privateEndpointConnectionName}`;

const LINK_RESOURCE_PATH = `${SERVICE_BASE}/privateLinkResources/{privateLinkSubResourceName}`;

export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: `${SERVICE_BASE}/privateEndpointConnections`,
    operationId: "PrivateEndpointConnection_ListByService",
  },
  { method: "GET", path: CONNECTION_PATH, operationId: "PrivateEndpointConnection_GetByName" },
  { method: "PUT", path: CONNECTION_PATH, operationId: "PrivateEndpointConnection_CreateOrUpdate" },
  { method: "DELETE", path: CONNECTION_PATH, operationId: "PrivateEndpointConnection_Delete" },
  {
    method: "GET",
    path: `${SERVICE_BASE}/privateLinkResources`,
    operationId: "PrivateEndpointConnection_ListPrivateLinkResources",
  },
  { method: "GET", path: LINK_RESOURCE_PATH, operationId: "PrivateEndpointConnection_GetPrivateLinkResource" },
];

export class ApiManagementClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: { readonly [key: string]: string };
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = config.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = config.subscriptionId ?? "";
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;

    const headers: { [key: string]: string } = { Accept: "application/json" };
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      headers[key] = assertSafeHeader(key, value);
    }
    if (config.accessToken) {
      headers.Authorization = `Bearer ${assertSafeHeader("Authorization", config.accessToken)}`;
    }
    this.defaultHeaders = headers;
  }

  private scopePath(scope: ServiceScope): { readonly [key: string]: string } {
    const subscriptionId = scope.subscriptionId ?? this.subscriptionId;
    if (!subscriptionId) throw new Error("Missing subscriptionId");
    return {
      subscriptionId,
      resourceGroupName: scope.resourceGroupName,
      serviceName: scope.serviceName,
    };
  }

  private async send(
    method: HttpMethod,
    pathTemplate: string,
    pathParams: { readonly [key: string]: string },
    options?: RequestOptions
  ): Promise<unknown> {
    const query: QueryParams = { "api-version": this.apiVersion, ...options?.query };
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, query);
    let attempt = 0;
    for (;;) {
      const headers = new Headers(this.defaultHeaders);
      for (const [key, value] of Object.entries(options?.headers ?? {})) {
        headers.set(key, assertSafeHeader(key, value));
      }
      let body: string | undefined;
      if (options?.body !== undefined) {
        headers.set("Content-Type", "application/json");
        body = JSON.stringify(options.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      if (options?.signal) {
        if (options.signal.aborted) controller.abort();
        else options.signal.addEventListener("abort", () => controller.abort(), { once: true });
      }
      try {
        const response = await this.fetchImpl(url.toString(), {
          method,
          headers,
          body,
          signal: controller.signal,
        });
        const text = await response.text();
        if (response.ok) return parseBody(text);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * 2 ** attempt;
          await sleep(delay);
          attempt += 1;
          continue;
        }
        throw new ApiError(`ApiManagement request failed with status ${response.status}`, response.status, parseBody(text));
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (attempt >= this.maxRetries) throw error;
        await sleep(this.baseDelayMs * 2 ** attempt);
        attempt += 1;
      } finally {
        clearTimeout(timer);
      }
    }
  }

  private async request<T>(
    method: HttpMethod,
    pathTemplate: string,
    pathParams: { readonly [key: string]: string },
    options?: RequestOptions
  ): Promise<T> {
    const payload = await this.send(method, pathTemplate, pathParams, options);
    return payload as T;
  }

  listByService(scope: ServiceScope): Promise<PrivateEndpointConnectionListResult> {
    return this.request<PrivateEndpointConnectionListResult>(
      "GET",
      `${SERVICE_BASE}/privateEndpointConnections`,
      this.scopePath(scope)
    );
  }

  getByName(scope: ServiceScope, privateEndpointConnectionName: string): Promise<PrivateEndpointConnection> {
    return this.request<PrivateEndpointConnection>("GET", CONNECTION_PATH, {
      ...this.scopePath(scope),
      privateEndpointConnectionName,
    });
  }

  createOrUpdate(
    scope: ServiceScope,
    privateEndpointConnectionName: string,
    body: PrivateEndpointConnectionRequest
  ): Promise<PrivateEndpointConnection> {
    return this.request<PrivateEndpointConnection>(
      "PUT",
      CONNECTION_PATH,
      { ...this.scopePath(scope), privateEndpointConnectionName },
      { body }
    );
  }

  delete(scope: ServiceScope, privateEndpointConnectionName: string): Promise<void> {
    return this.request<void>("DELETE", CONNECTION_PATH, {
      ...this.scopePath(scope),
      privateEndpointConnectionName,
    });
  }

  listPrivateLinkResources(scope: ServiceScope): Promise<PrivateLinkResourceListResult> {
    return this.request<PrivateLinkResourceListResult>(
      "GET",
      `${SERVICE_BASE}/privateLinkResources`,
      this.scopePath(scope)
    );
  }

  getPrivateLinkResource(scope: ServiceScope, privateLinkSubResourceName: string): Promise<PrivateLinkResource> {
    return this.request<PrivateLinkResource>("GET", LINK_RESOURCE_PATH, {
      ...this.scopePath(scope),
      privateLinkSubResourceName,
    });
  }
}

export function createClient(config: ClientConfig = {}): ApiManagementClient {
  return new ApiManagementClient(config);
}
