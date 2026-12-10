/**
 * Zero-dependency TypeScript SDK for the Azure API Management Backend API
 * (`Microsoft.ApiManagement` preview 2021-12-01-preview).
 *
 * Only Web Standards are used (`fetch`, `URL`, `Headers`, `AbortController`),
 * so the client runs unchanged in browsers, Bun, Deno and Node 18+.
 */

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type HttpMethod = "GET" | "HEAD" | "POST" | "PUT" | "PATCH" | "DELETE";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export type QueryValue = string | number | boolean | undefined | null;
export type QueryParams = { readonly [key: string]: QueryValue };

export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

export interface ServicePathParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

export interface BackendPathParams extends ServicePathParams {
  readonly backendId: string;
}

export interface BackendAuthorization {
  readonly scheme?: string;
  readonly parameter?: string;
}

export interface BackendCredentials {
  readonly certificate?: string[];
  readonly header?: { readonly [key: string]: string[] };
  readonly query?: { readonly [key: string]: string[] };
  readonly authorization?: BackendAuthorization;
}

export interface BackendProxy {
  readonly url?: string;
  readonly username?: string;
  readonly password?: string;
}

export interface BackendTls {
  readonly validateCertificateChain?: boolean;
  readonly validateCertificateName?: boolean;
}

export interface BackendProperties {
  readonly title?: string;
  readonly description?: string;
  readonly resourceId?: string;
  readonly url?: string;
  readonly protocol?: "http" | "soap";
}

export interface BackendContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: BackendProperties;
  readonly credentials?: BackendCredentials;
  readonly proxy?: BackendProxy;
  readonly tls?: BackendTls;
}

export interface BackendUpdateParameters {
  readonly properties?: BackendProperties;
  readonly credentials?: BackendCredentials;
  readonly proxy?: BackendProxy;
  readonly tls?: BackendTls;
  readonly title?: string;
  readonly description?: string;
  readonly resourceId?: string;
  readonly url?: string;
  readonly protocol?: "http" | "soap";
}

export interface BackendReconnectContract {
  readonly after?: string;
  readonly properties?: { readonly [key: string]: Json };
}

export interface BackendCollection {
  readonly value?: BackendContract[];
  readonly nextLink?: string;
  readonly count?: number;
}

export interface ErrorBody {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
  readonly details?: ReadonlyArray<{ readonly code?: string; readonly message?: string }>;
}

export interface BackendListQuery {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
}

export interface RequestOptions {
  readonly query?: QueryParams;
  readonly body?: unknown;
  readonly headers?: { readonly [key: string]: string };
  readonly signal?: AbortSignal;
}

export interface ClientConfig {
  readonly baseUrl?: string;
  readonly subscriptionId?: string;
  readonly resourceGroupName?: string;
  readonly serviceName?: string;
  readonly apiVersion?: string;
  readonly bearerToken?: string;
  readonly fetch?: FetchLike;
  readonly headers?: { readonly [key: string]: string };
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
}

export interface EntityTagResult {
  readonly etag: string | undefined;
  readonly status: number;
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
export const DEFAULT_API_VERSION = "2021-12-01-preview";

const BACKENDS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/backends";
const BACKEND_PATH = `${BACKENDS_PATH}/{backendId}`;
const BACKEND_RECONNECT_PATH = `${BACKEND_PATH}/reconnect`;

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_CHARS = /[\r\n\0]/;
const PATH_PARAM = /\{([^}]+)\}/g;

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
  const resolved = pathTemplate.replace(PATH_PARAM, (_match: string, key: string) => {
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

export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: BACKENDS_PATH, operationId: "Backend_ListByService" },
  { method: "HEAD", path: BACKEND_PATH, operationId: "Backend_GetEntityTag" },
  { method: "GET", path: BACKEND_PATH, operationId: "Backend_Get" },
  { method: "PUT", path: BACKEND_PATH, operationId: "Backend_CreateOrUpdate" },
  { method: "PATCH", path: BACKEND_PATH, operationId: "Backend_Update" },
  { method: "DELETE", path: BACKEND_PATH, operationId: "Backend_Delete" },
  { method: "POST", path: BACKEND_RECONNECT_PATH, operationId: "Backend_Reconnect" },
];

export class ApiManagementBackendClient {
  readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: { readonly [key: string]: string };
  private readonly apiVersion: string;
  private readonly defaults: ServicePathParams | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.apiVersion = config.apiVersion ?? DEFAULT_API_VERSION;
    this.timeoutMs = config.timeoutMs ?? 30_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;

    const headers: { [key: string]: string } = { Accept: "application/json" };
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      headers[key] = assertSafeHeader(key, value);
    }
    if (config.bearerToken) {
      headers.Authorization = `Bearer ${assertSafeHeader("Authorization", config.bearerToken)}`;
    }
    this.defaultHeaders = headers;

    if (config.subscriptionId && config.resourceGroupName && config.serviceName) {
      this.defaults = {
        subscriptionId: config.subscriptionId,
        resourceGroupName: config.resourceGroupName,
        serviceName: config.serviceName,
      };
    } else {
      this.defaults = undefined;
    }
  }

  private resolveService(params: ServicePathParams | undefined): ServicePathParams {
    const merged = params ?? this.defaults;
    if (!merged) {
      throw new Error("Missing service path parameters: subscriptionId, resourceGroupName, serviceName");
    }
    return merged;
  }

  private backendPathParams(params: BackendPathParams): { readonly [key: string]: string } {
    const service = this.resolveService(params);
    return {
      subscriptionId: service.subscriptionId,
      resourceGroupName: service.resourceGroupName,
      serviceName: service.serviceName,
      backendId: params.backendId,
    };
  }

  private async send(
    method: HttpMethod,
    pathTemplate: string,
    pathParams: { readonly [key: string]: string },
    options?: RequestOptions
  ): Promise<{ payload: unknown; response: Response }> {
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
        const response = await this.fetchImpl(url.toString(), { method, headers, body, signal: controller.signal });
        const text = await response.text();
        if (response.ok) return { payload: parseBody(text), response };
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * 2 ** attempt;
          await sleep(delay);
          attempt += 1;
          continue;
        }
        throw new ApiError(
          `ApiManagement request failed with status ${response.status}`,
          response.status,
          parseBody(text)
        );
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
    const { payload } = await this.send(method, pathTemplate, pathParams, options);
    return payload as T;
  }

  listBackends(params?: ServicePathParams, query?: BackendListQuery): Promise<BackendCollection> {
    const service = this.resolveService(params);
    return this.request<BackendCollection>("GET", BACKENDS_PATH, { ...service }, {
      query: { $filter: query?.filter, $top: query?.top, $skip: query?.skip },
    });
  }

  getBackendEntityTag(params: BackendPathParams): Promise<EntityTagResult> {
    return this.send("HEAD", BACKEND_PATH, this.backendPathParams(params)).then(({ response }) => ({
      etag: response.headers.get("etag") ?? undefined,
      status: response.status,
    }));
  }

  getBackend(params: BackendPathParams): Promise<BackendContract> {
    return this.request<BackendContract>("GET", BACKEND_PATH, this.backendPathParams(params));
  }

  createOrUpdateBackend(params: BackendPathParams, body: BackendContract, ifMatch?: string): Promise<BackendContract> {
    return this.request<BackendContract>("PUT", BACKEND_PATH, this.backendPathParams(params), {
      body,
      headers: ifMatch ? { "If-Match": ifMatch } : undefined,
    });
  }

  updateBackend(params: BackendPathParams, body: BackendUpdateParameters, ifMatch: string): Promise<BackendContract> {
    return this.request<BackendContract>("PATCH", BACKEND_PATH, this.backendPathParams(params), {
      body,
      headers: { "If-Match": ifMatch },
    });
  }

  async deleteBackend(params: BackendPathParams, ifMatch: string): Promise<void> {
    await this.send("DELETE", BACKEND_PATH, this.backendPathParams(params), { headers: { "If-Match": ifMatch } });
  }

  async reconnectBackend(params: BackendPathParams, body?: BackendReconnectContract): Promise<void> {
    await this.send("POST", BACKEND_RECONNECT_PATH, this.backendPathParams(params), { body });
  }
}

export function createClient(config: ClientConfig = {}): ApiManagementBackendClient {
  return new ApiManagementBackendClient(config);
}
