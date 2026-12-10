/**
 * Zero-dependency TypeScript SDK for the Azure API Management developer
 * portal configuration API (`2022-04-01-preview`).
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

/** Path parameters shared by every portal configuration operation. */
export interface ServiceScope {
  /** Azure subscription id. */
  subscriptionId: string;
  /** Resource group holding the API Management service. */
  resourceGroupName: string;
  /** API Management service name. */
  serviceName: string;
}

/** Path parameters identifying one portal configuration. */
export interface PortalConfigScope extends ServiceScope {
  /** Portal configuration id, e.g. `default` or `apimdeveloperportal`. */
  portalConfigId: string;
}

/** One developer portal configuration resource. */
export interface PortalConfigContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: PortalConfigProperties;
}

/** Developer portal configuration properties. */
export interface PortalConfigProperties {
  readonly enableBasicAuth?: boolean;
  readonly signin?: PortalConfigSignin;
  readonly delegation?: PortalConfigDelegation;
  readonly cors?: PortalConfigCors;
  readonly csp?: PortalConfigCsp;
}

/** Sign-in settings of the developer portal. */
export interface PortalConfigSignin {
  readonly require?: boolean;
  readonly termsOfService?: { readonly require?: boolean; readonly text?: string };
}

/** Delegation settings of the developer portal. */
export interface PortalConfigDelegation {
  readonly subscriptions?: { readonly enabled?: boolean; readonly delegationUri?: string };
  readonly userRegistration?: { readonly enabled?: boolean; readonly delegationUri?: string };
  readonly login?: { readonly enabled?: boolean; readonly delegationUri?: string };
}

/** Cross-origin resource sharing settings of the developer portal. */
export interface PortalConfigCors {
  readonly allowedOrigins?: readonly string[];
}

/** Content security policy settings of the developer portal. */
export interface PortalConfigCsp {
  readonly enabled?: boolean;
  readonly reportUri?: string;
  readonly allowedSources?: readonly string[];
}

/** Collection of developer portal configurations. */
export interface PortalConfigCollection {
  readonly value?: readonly PortalConfigContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Body of `PUT`/`PATCH` portal configuration operations. */
export interface PortalConfigUpdate {
  readonly properties?: PortalConfigProperties;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** API version query value (default `2022-04-01-preview`). */
  apiVersion?: string;
  /** Bearer token sent as `Authorization` when provided. */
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
const DEFAULT_API_VERSION = "2022-04-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);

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

function segment(value: string, field: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${field}`);
  }
  if (/[/\\?#]/.test(value) || value === "." || value === "..") {
    throw new Error(`Invalid path parameter ${field}: ${value}`);
  }
  return encodeURIComponent(value);
}

function serviceBase(scope: ServiceScope): string {
  return [
    "/subscriptions",
    segment(scope.subscriptionId, "subscriptionId"),
    "resourceGroups",
    segment(scope.resourceGroupName, "resourceGroupName"),
    "providers/Microsoft.ApiManagement/service",
    segment(scope.serviceName, "serviceName"),
    "portalconfigs",
  ].join("/");
}

function configPath(scope: PortalConfigScope): string {
  return `${serviceBase(scope)}/${segment(scope.portalConfigId, "portalConfigId")}`;
}

/**
 * Typed client for the Azure API Management portal configuration API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const configs = await client.portalConfigListByService({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class OrchidClient {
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
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../portalconfigs` — list the developer portal configurations. */
  async portalConfigListByService(
    params: ServiceScope,
    options: RequestOptions = {}
  ): Promise<PortalConfigCollection> {
    return this.request<PortalConfigCollection>("GET", serviceBase(params), {}, options);
  }

  /** `HEAD .../portalconfigs/{portalConfigId}` — read the entity tag. */
  async portalConfigGetEntityTag(
    params: PortalConfigScope,
    options: RequestOptions = {}
  ): Promise<string | undefined> {
    const response = await this.send("HEAD", configPath(params), {}, undefined, options);
    const etag = response.headers.get("ETag");
    return etag === null ? undefined : etag;
  }

  /** `GET .../portalconfigs/{portalConfigId}` — read one portal configuration. */
  async portalConfigGet(
    params: PortalConfigScope,
    options: RequestOptions = {}
  ): Promise<PortalConfigContract> {
    return this.request<PortalConfigContract>("GET", configPath(params), {}, options);
  }

  /** `PATCH .../portalconfigs/{portalConfigId}` — update a portal configuration. */
  async portalConfigUpdate(
    params: PortalConfigScope,
    body: PortalConfigUpdate,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<PortalConfigContract> {
    if (ifMatch.length === 0) {
      throw new Error("Missing required header: If-Match");
    }
    return this.request<PortalConfigContract>(
      "PATCH",
      configPath(params),
      {},
      options,
      body,
      { "If-Match": ifMatch }
    );
  }

  /** `PUT .../portalconfigs/{portalConfigId}` — create or update a portal configuration. */
  async portalConfigCreateOrUpdate(
    params: PortalConfigScope,
    body: PortalConfigUpdate,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<PortalConfigContract> {
    if (ifMatch.length === 0) {
      throw new Error("Missing required header: If-Match");
    }
    return this.request<PortalConfigContract>(
      "PUT",
      configPath(params),
      {},
      options,
      body,
      { "If-Match": ifMatch }
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown,
    extraHeaders: Record<string, string> = {}
  ): Promise<T> {
    const response = await this.send(method, path, query, body, options, extraHeaders);
    const text = await response.text();
    return parseBody(text, true) as T;
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    extraHeaders: Record<string, string> = {}
  ): Promise<Response> {
    const url = this.buildUrl(path, query);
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
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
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

        if (response.ok) {
          return response;
        }
        const text = await response.text();
        const parsed = parseBody(text, false);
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
