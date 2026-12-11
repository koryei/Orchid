/**
 * Zero-dependency TypeScript SDK for the Azure API Management developer portal
 * configuration API (`2022-09-01-preview`).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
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

/** JSON scalar. */
export type JsonPrimitive = string | number | boolean | null;

/** JSON value produced by this API. */
export type JsonValue = JsonPrimitive | JsonValue[] | { [key: string]: JsonValue };

/** A developer portal configuration resource. */
export interface PortalConfigContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: PortalConfigProperties;
  readonly [key: string]: JsonValue | PortalConfigProperties | undefined;
}

/** Settings of a developer portal configuration. */
export interface PortalConfigProperties {
  readonly enableBasicAuth?: boolean;
  readonly signin?: JsonValue;
  readonly signup?: JsonValue;
  readonly delegation?: JsonValue;
  readonly cors?: JsonValue;
  readonly csp?: JsonValue;
  readonly [key: string]: JsonValue | boolean | undefined;
}

/** Paged collection of developer portal configurations. */
export interface PortalConfigCollection {
  readonly value?: readonly PortalConfigContract[];
  readonly nextLink?: string;
  readonly count?: number;
  readonly [key: string]: JsonValue | readonly PortalConfigContract[] | undefined;
}

/** Parameters accepted by {@link OrchidClient.listPortalConfigs}. */
export interface ServiceScopeParams {
  /** Azure subscription id, defaults to the client value. */
  subscriptionId?: string;
  /** Resource group containing the API Management service. */
  resourceGroupName: string;
  /** API Management service name. */
  serviceName: string;
}

/** Parameters accepted by the single portal-config operations. */
export interface PortalConfigParams extends ServiceScopeParams {
  /** Portal configuration identifier, e.g. `default`. */
  portalConfigId: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Default subscription id used when a call omits one. */
  subscriptionId?: string;
  /** API version query value (default `2022-09-01-preview`). */
  apiVersion?: string;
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
  /** Overrides `If-Match` for mutation operations. */
  ifMatch?: string;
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

/** Response returned by a HEAD request (entity tag only). */
export interface EntityTagResult {
  readonly etag: string | null;
  readonly status: number;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2022-09-01-preview";
const PORTAL_CONFIGS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalconfigs";
const PORTAL_CONFIG_PATH = `${PORTAL_CONFIGS_PATH}/{portalConfigId}`;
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

/**
 * Fill `{name}` placeholders of an OpenAPI path template.
 *
 * Every placeholder must be supplied: a missing value throws instead of
 * producing a path with an unresolved segment.
 */
export function buildPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure API Management developer portal configuration API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: process.env.AZURE_SUBSCRIPTION_ID });
 * const configs = await client.listPortalConfigs({ resourceGroupName: "rg", serviceName: "apim" });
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

  /** `GET /portalconfigs` — lists the developer portal configurations. */
  async listPortalConfigs(
    params: ServiceScopeParams,
    options: RequestOptions = {}
  ): Promise<PortalConfigCollection> {
    return this.request<PortalConfigCollection>(
      "GET",
      buildPath(PORTAL_CONFIGS_PATH, this.scope(params)),
      {},
      options
    );
  }

  /** `HEAD /portalconfigs/{portalConfigId}` — entity tag (ETag) of a configuration. */
  async getPortalConfigEntityTag(
    params: PortalConfigParams,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    const url = this.buildUrl(buildPath(PORTAL_CONFIG_PATH, this.configScope(params)), {
      "api-version": this.apiVersion,
    });
    const response = await this.send("HEAD", url, undefined, options);
    return { etag: response.headers.get("ETag") ?? response.headers.get("etag"), status: response.status };
  }

  /** `GET /portalconfigs/{portalConfigId}` — reads a configuration. */
  async getPortalConfig(
    params: PortalConfigParams,
    options: RequestOptions = {}
  ): Promise<PortalConfigContract> {
    return this.request<PortalConfigContract>(
      "GET",
      buildPath(PORTAL_CONFIG_PATH, this.configScope(params)),
      {},
      options
    );
  }

  /** `PATCH /portalconfigs/{portalConfigId}` — updates a configuration. */
  async updatePortalConfig(
    params: PortalConfigParams,
    body: PortalConfigContract,
    options: RequestOptions = {}
  ): Promise<PortalConfigContract> {
    return this.request<PortalConfigContract>(
      "PATCH",
      buildPath(PORTAL_CONFIG_PATH, this.configScope(params)),
      {},
      options,
      body
    );
  }

  /** `PUT /portalconfigs/{portalConfigId}` — creates or updates a configuration. */
  async createOrUpdatePortalConfig(
    params: PortalConfigParams,
    body: PortalConfigContract,
    options: RequestOptions = {}
  ): Promise<PortalConfigContract> {
    return this.request<PortalConfigContract>(
      "PUT",
      buildPath(PORTAL_CONFIG_PATH, this.configScope(params)),
      {},
      options,
      body
    );
  }

  private scope(params: ServiceScopeParams): Record<string, string> {
    const subscriptionId = params.subscriptionId ?? this.subscriptionId;
    if (!subscriptionId) {
      throw new Error("subscriptionId is required (pass it per call or to the constructor)");
    }
    return {
      subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    };
  }

  private configScope(params: PortalConfigParams): Record<string, string> {
    return { ...this.scope(params), portalConfigId: params.portalConfigId };
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
    const response = await this.send(method, url, body, options);
    const text = await response.text();
    return parseBody(text, true) as T;
  }

  private async send(
    method: string,
    url: URL,
    body: unknown,
    options: RequestOptions
  ): Promise<Response> {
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
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (options.ifMatch) {
          headers.set("If-Match", sanitizeHeaderValue(options.ifMatch));
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = JSON.stringify(body);
        }
        const response = await this.fetchFn(url, init);
        if (response.ok) {
          return response;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const delay = this.retryDelay(response, attempt);
          await response.text();
          await sleep(delay);
          continue;
        }
        const text = await response.text();
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${url.pathname}`,
          response.status,
          parseBody(text, false)
        );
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
    throw new Error(`Request failed: ${method} ${url.pathname}`);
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
