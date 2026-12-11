/**
 * Zero-dependency TypeScript SDK for the Azure API Management developer portal
 * configuration API (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-09-3`).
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalconfigs",
    operationId: "PortalConfig_ListByService",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalconfigs/{portalConfigId}",
    operationId: "PortalConfig_GetEntityTag",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalconfigs/{portalConfigId}",
    operationId: "PortalConfig_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalconfigs/{portalConfigId}",
    operationId: "PortalConfig_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalconfigs/{portalConfigId}",
    operationId: "PortalConfig_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON object payload accepted by the write operations. */
export type JsonObject = Record<string, unknown>;

/** Path parameters shared by every operation of the service. */
export interface ServiceScope {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Path parameters of the single portal configuration operations. */
export interface PortalConfigScope extends ServiceScope {
  portalConfigId: string;
}

/** Optional query parameters of the list operation. */
export interface ListParams extends ServiceScope {
  /** Azure API version override (default `2023-09-01-preview`). */
  apiVersion?: string;
}

/** Parameters of {@link OrchidClient.portalConfigGetEntityTag}. */
export interface EntityTagParams extends PortalConfigScope {
  apiVersion?: string;
}

/** Parameters of {@link OrchidClient.portalConfigGet}. */
export interface GetPortalConfigParams extends PortalConfigScope {
  apiVersion?: string;
}

/** Parameters of {@link OrchidClient.portalConfigUpdate}. */
export interface UpdatePortalConfigParams extends PortalConfigScope {
  body: JsonObject;
  /** Required `If-Match` entity tag. */
  ifMatch: string;
  apiVersion?: string;
}

/** Parameters of {@link OrchidClient.portalConfigCreateOrUpdate}. */
export interface CreatePortalConfigParams extends PortalConfigScope {
  body: JsonObject;
  /** Required `If-Match` entity tag. */
  ifMatch: string;
  apiVersion?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server URL. */
  baseUrl?: string;
  /** Azure subscription id default. */
  subscriptionId?: string;
  /** Resource group default. */
  resourceGroupName?: string;
  /** API Management service name default. */
  serviceName?: string;
  /** Azure API version default. */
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

/** Parsed response of an operation. */
export interface ApiResponse<T> {
  status: number;
  headers: Headers;
  data: T;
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
const PORTAL_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalconfigs";
const PORTAL_ITEM = `${PORTAL_BASE}/{portalConfigId}`;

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

function encodeSegment(value: string, name: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${name}`);
  }
  return encodeURIComponent(value);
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

function expand(template: string, values: Record<string, string>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, key: string) => {
    const value = values[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(value, key);
  });
}

/**
 * Typed client for the Azure API Management portal configuration API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "sub", resourceGroupName: "rg", serviceName: "apim" });
 * const configs = await client.portalConfigListByService();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly scope: ServiceScope;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.scope = {
      subscriptionId: options.subscriptionId ?? "",
      resourceGroupName: options.resourceGroupName ?? "",
      serviceName: options.serviceName ?? "",
    };
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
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
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../portalconfigs` — lists the developer portal configurations. */
  async portalConfigListByService(
    params: ListParams,
    options: RequestOptions = {}
  ): Promise<ApiResponse<unknown>> {
    const path = expand(PORTAL_BASE, this.scopeOf(params));
    return this.request<unknown>("GET", path, { "api-version": params.apiVersion ?? this.apiVersion }, {}, options);
  }

  /** `HEAD .../portalconfigs/{portalConfigId}` — gets the entity state (Etag). */
  async portalConfigGetEntityTag(
    params: EntityTagParams,
    options: RequestOptions = {}
  ): Promise<ApiResponse<undefined>> {
    const path = expand(PORTAL_ITEM, this.scopeOf(params, params.portalConfigId));
    return this.request<undefined>(
      "HEAD",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      {},
      options
    );
  }

  /** `GET .../portalconfigs/{portalConfigId}` — gets the portal configuration. */
  async portalConfigGet(
    params: GetPortalConfigParams,
    options: RequestOptions = {}
  ): Promise<ApiResponse<unknown>> {
    const path = expand(PORTAL_ITEM, this.scopeOf(params, params.portalConfigId));
    return this.request<unknown>("GET", path, { "api-version": params.apiVersion ?? this.apiVersion }, {}, options);
  }

  /** `PATCH .../portalconfigs/{portalConfigId}` — updates the portal configuration. */
  async portalConfigUpdate(
    params: UpdatePortalConfigParams,
    options: RequestOptions = {}
  ): Promise<ApiResponse<unknown>> {
    const path = expand(PORTAL_ITEM, this.scopeOf(params, params.portalConfigId));
    return this.request<unknown>(
      "PATCH",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      { "If-Match": params.ifMatch, body: params.body },
      options
    );
  }

  /** `PUT .../portalconfigs/{portalConfigId}` — creates or updates the portal configuration. */
  async portalConfigCreateOrUpdate(
    params: CreatePortalConfigParams,
    options: RequestOptions = {}
  ): Promise<ApiResponse<unknown>> {
    const path = expand(PORTAL_ITEM, this.scopeOf(params, params.portalConfigId));
    return this.request<unknown>(
      "PUT",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      { "If-Match": params.ifMatch, body: params.body },
      options
    );
  }

  private scopeOf(params: ServiceScope, portalConfigId?: string): Record<string, string> {
    const scope: Record<string, string> = {
      subscriptionId: params.subscriptionId || this.scope.subscriptionId,
      resourceGroupName: params.resourceGroupName || this.scope.resourceGroupName,
      serviceName: params.serviceName || this.scope.serviceName,
    };
    if (portalConfigId !== undefined) {
      scope.portalConfigId = portalConfigId;
    }
    return scope;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    payload: { body?: JsonObject; [header: string]: unknown },
    options: RequestOptions
  ): Promise<ApiResponse<T>> {
    const url = this.buildUrl(path, query);
    const { body, ...extraHeaders } = payload;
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
        for (const [key, value] of Object.entries(extraHeaders)) {
          if (typeof value === "string") {
            headers.set(key, sanitizeHeaderValue(value));
          }
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed as T };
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
