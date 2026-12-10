/**
 * Zero-dependency TypeScript SDK for the Azure Network Application Gateway API
 * (`apisguru-apis-azure.com-network-applicationgateway-2018-11-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const P = {
  availableRequestHeaders:
    "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableRequestHeaders",
  availableResponseHeaders:
    "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableResponseHeaders",
  availableServerVariables:
    "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableServerVariables",
  availableSslOptions:
    "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default",
  sslPredefinedPolicies:
    "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies",
  sslPredefinedPolicy:
    "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies/{predefinedPolicyName}",
  availableWafRuleSets:
    "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableWafRuleSets",
  gatewaysInSubscription:
    "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGateways",
  gatewaysInResourceGroup:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways",
  gateway:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
  backendHealth:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/backendhealth",
  start:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/start",
  stop:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/stop",
} as const;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: P.availableRequestHeaders,
    operationId: "ApplicationGateways_ListAvailableRequestHeaders",
  },
  {
    method: "GET",
    path: P.availableResponseHeaders,
    operationId: "ApplicationGateways_ListAvailableResponseHeaders",
  },
  {
    method: "GET",
    path: P.availableServerVariables,
    operationId: "ApplicationGateways_ListAvailableServerVariables",
  },
  {
    method: "GET",
    path: P.availableSslOptions,
    operationId: "ApplicationGateways_ListAvailableSslOptions",
  },
  {
    method: "GET",
    path: P.sslPredefinedPolicies,
    operationId: "ApplicationGateways_ListAvailableSslPredefinedPolicies",
  },
  {
    method: "GET",
    path: P.sslPredefinedPolicy,
    operationId: "ApplicationGateways_GetSslPredefinedPolicy",
  },
  {
    method: "GET",
    path: P.availableWafRuleSets,
    operationId: "ApplicationGateways_ListAvailableWafRuleSets",
  },
  { method: "GET", path: P.gatewaysInSubscription, operationId: "ApplicationGateways_ListAll" },
  { method: "GET", path: P.gatewaysInResourceGroup, operationId: "ApplicationGateways_List" },
  { method: "DELETE", path: P.gateway, operationId: "ApplicationGateways_Delete" },
  { method: "GET", path: P.gateway, operationId: "ApplicationGateways_Get" },
  { method: "PATCH", path: P.gateway, operationId: "ApplicationGateways_UpdateTags" },
  { method: "PUT", path: P.gateway, operationId: "ApplicationGateways_CreateOrUpdate" },
  { method: "POST", path: P.backendHealth, operationId: "ApplicationGateways_BackendHealth" },
  { method: "POST", path: P.start, operationId: "ApplicationGateways_Start" },
  { method: "POST", path: P.stop, operationId: "ApplicationGateways_Stop" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Any JSON value returned by the API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Common ARM resource envelope shared by Application Gateway sub-resources. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly etag?: string;
  readonly tags?: Record<string, string>;
}

/** Application gateway resource (`ApplicationGateway` schema). */
export interface ApplicationGateway extends Resource {
  readonly properties?: Record<string, unknown>;
  readonly identity?: Record<string, unknown>;
  readonly zones?: string[];
}

/** Paged list of application gateways (`ApplicationGatewayListResult`). */
export interface ApplicationGatewayListResult {
  readonly value?: ApplicationGateway[];
  readonly nextLink?: string;
}

/** Backend health report (`ApplicationGatewayBackendHealth`). */
export interface ApplicationGatewayBackendHealth {
  readonly backendAddressPools?: Record<string, unknown>[];
}

/** Tags-only payload accepted by `PATCH` on an application gateway. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Path parameters identifying a subscription. */
export type SubscriptionParams = { subscriptionId: string };

/** Path parameters identifying a resource group inside a subscription. */
export type ResourceGroupParams = SubscriptionParams & { resourceGroupName: string };

/** Path parameters identifying one application gateway. */
export type ApplicationGatewayParams = ResourceGroupParams & { applicationGatewayName: string };

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query parameter value (default `2018-11-01`). */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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

/** Options for `POST .../backendhealth`. */
export interface BackendHealthOptions extends RequestOptions {
  /** Expands BackendAddressPool and BackendHttpSettings referenced in backend health. */
  expand?: string;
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
const DEFAULT_API_VERSION = "2018-11-01";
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

function fillPath(template: string, values: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = values[name];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure Network Application Gateway API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const gateways = await client.list({ subscriptionId: "subid", resourceGroupName: "rg1" });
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

  /** `GET .../applicationGatewayAvailableRequestHeaders` */
  async listAvailableRequestHeaders(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.call<JsonValue>("GET", P.availableRequestHeaders, params, {}, undefined, options);
  }

  /** `GET .../applicationGatewayAvailableResponseHeaders` */
  async listAvailableResponseHeaders(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.call<JsonValue>("GET", P.availableResponseHeaders, params, {}, undefined, options);
  }

  /** `GET .../applicationGatewayAvailableServerVariables` */
  async listAvailableServerVariables(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.call<JsonValue>("GET", P.availableServerVariables, params, {}, undefined, options);
  }

  /** `GET .../applicationGatewayAvailableSslOptions/default` */
  async listAvailableSslOptions(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.call<JsonValue>("GET", P.availableSslOptions, params, {}, undefined, options);
  }

  /** `GET .../applicationGatewayAvailableSslOptions/default/predefinedPolicies` */
  async listAvailableSslPredefinedPolicies(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.call<JsonValue>("GET", P.sslPredefinedPolicies, params, {}, undefined, options);
  }

  /** `GET .../predefinedPolicies/{predefinedPolicyName}` */
  async getSslPredefinedPolicy(
    params: SubscriptionParams & { predefinedPolicyName: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.call<JsonValue>("GET", P.sslPredefinedPolicy, params, {}, undefined, options);
  }

  /** `GET .../applicationGatewayAvailableWafRuleSets` */
  async listAvailableWafRuleSets(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.call<JsonValue>("GET", P.availableWafRuleSets, params, {}, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGateways` */
  async listAll(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayListResult> {
    return this.call<ApplicationGatewayListResult>(
      "GET",
      P.gatewaysInSubscription,
      params,
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways` */
  async list(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayListResult> {
    return this.call<ApplicationGatewayListResult>(
      "GET",
      P.gatewaysInResourceGroup,
      params,
      {},
      undefined,
      options
    );
  }

  /** `DELETE .../applicationGateways/{applicationGatewayName}` */
  async delete(params: ApplicationGatewayParams, options: RequestOptions = {}): Promise<void> {
    await this.call<undefined>("DELETE", P.gateway, params, {}, undefined, options);
  }

  /** `GET .../applicationGateways/{applicationGatewayName}` */
  async get(
    params: ApplicationGatewayParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGateway> {
    return this.call<ApplicationGateway>("GET", P.gateway, params, {}, undefined, options);
  }

  /** `PATCH .../applicationGateways/{applicationGatewayName}` */
  async updateTags(
    params: ApplicationGatewayParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<ApplicationGateway> {
    return this.call<ApplicationGateway>("PATCH", P.gateway, params, {}, body, options);
  }

  /** `PUT .../applicationGateways/{applicationGatewayName}` */
  async createOrUpdate(
    params: ApplicationGatewayParams,
    body: ApplicationGateway,
    options: RequestOptions = {}
  ): Promise<ApplicationGateway> {
    return this.call<ApplicationGateway>("PUT", P.gateway, params, {}, body, options);
  }

  /** `POST .../applicationGateways/{applicationGatewayName}/backendhealth` */
  async backendHealth(
    params: ApplicationGatewayParams,
    options: BackendHealthOptions = {}
  ): Promise<ApplicationGatewayBackendHealth> {
    return this.call<ApplicationGatewayBackendHealth>(
      "POST",
      P.backendHealth,
      params,
      { "$expand": options.expand },
      undefined,
      options
    );
  }

  /** `POST .../applicationGateways/{applicationGatewayName}/start` */
  async start(params: ApplicationGatewayParams, options: RequestOptions = {}): Promise<void> {
    await this.call<undefined>("POST", P.start, params, {}, undefined, options);
  }

  /** `POST .../applicationGateways/{applicationGatewayName}/stop` */
  async stop(params: ApplicationGatewayParams, options: RequestOptions = {}): Promise<void> {
    await this.call<undefined>("POST", P.stop, params, {}, undefined, options);
  }

  private async call<T>(
    method: string,
    template: string,
    pathParams: Readonly<Record<string, string>>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(template, pathParams);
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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        headers.set("Accept", "application/json");
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          body: body === undefined ? undefined : JSON.stringify(body),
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
