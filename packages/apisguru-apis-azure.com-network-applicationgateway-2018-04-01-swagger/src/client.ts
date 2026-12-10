/**
 * Zero-dependency TypeScript SDK for the Azure Network Application Gateway API
 * (`apisguru-apis-azure.com-network-applicationgateway-2018-04-01-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default",
    operationId: "ApplicationGateways_ListAvailableSslOptions",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies",
    operationId: "ApplicationGateways_ListAvailableSslPredefinedPolicies",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies/{predefinedPolicyName}",
    operationId: "ApplicationGateways_GetSslPredefinedPolicy",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableWafRuleSets",
    operationId: "ApplicationGateways_ListAvailableWafRuleSets",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGateways",
    operationId: "ApplicationGateways_ListAll",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways",
    operationId: "ApplicationGateways_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
    operationId: "ApplicationGateways_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
    operationId: "ApplicationGateways_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
    operationId: "ApplicationGateways_UpdateTags",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
    operationId: "ApplicationGateways_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/backendhealth",
    operationId: "ApplicationGateways_BackendHealth",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/start",
    operationId: "ApplicationGateways_Start",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/stop",
    operationId: "ApplicationGateways_Stop",
  },
];

/** Every path template of the OpenAPI document, in one place. */
export const API_PATHS = {
  availableSslOptions:
    "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default",
  availableSslPredefinedPolicies:
    "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies",
  availableSslPredefinedPolicy:
    "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies/{predefinedPolicyName}",
  availableWafRuleSets:
    "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableWafRuleSets",
  applicationGatewaysBySubscription:
    "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGateways",
  applicationGatewaysByResourceGroup:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways",
  applicationGateway:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
  backendHealth:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/backendhealth",
  start:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/start",
  stop:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/stop",
} as const;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Common Azure resource envelope. */
export interface AzureResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly etag?: string;
  readonly tags?: Record<string, string>;
  readonly zones?: readonly string[];
  readonly properties?: Record<string, unknown>;
}

/** An application gateway resource. */
export interface ApplicationGateway extends AzureResource {}

/** Available SSL options of an application gateway. */
export interface ApplicationGatewayAvailableSslOptions extends AzureResource {}

/** A single predefined SSL policy. */
export interface ApplicationGatewaySslPredefinedPolicy extends AzureResource {}

/** Response of the predefined SSL policy list operation. */
export interface ApplicationGatewayAvailableSslPredefinedPolicies {
  readonly value?: readonly ApplicationGatewaySslPredefinedPolicy[];
  readonly nextLink?: string;
}

/** Response of the available WAF rule sets operation. */
export interface ApplicationGatewayAvailableWafRuleSetsResult {
  readonly value?: readonly AzureResource[];
}

/** Paged list of application gateways. */
export interface ApplicationGatewayListResult {
  readonly value?: readonly ApplicationGateway[];
  readonly nextLink?: string;
}

/** Health of a single backend server. */
export interface ApplicationGatewayBackendHealthServer {
  readonly address?: string;
  readonly health?: string;
  readonly ipConfiguration?: AzureResource;
}

/** Backend health HTTP settings. */
export interface ApplicationGatewayBackendHealthHttpSettings {
  readonly backendHttpSettings?: AzureResource;
  readonly servers?: readonly ApplicationGatewayBackendHealthServer[];
}

/** Backend health of one address pool. */
export interface ApplicationGatewayBackendHealthPool {
  readonly backendAddressPool?: AzureResource;
  readonly backendHttpSettingsCollection?: readonly ApplicationGatewayBackendHealthHttpSettings[];
}

/** Response of the backend health operation. */
export interface ApplicationGatewayBackendHealth {
  readonly backendAddressPools?: readonly ApplicationGatewayBackendHealthPool[];
}

/** Payload accepted when creating or updating an application gateway. */
export interface ApplicationGatewayDefinition {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly etag?: string;
  readonly tags?: Record<string, string>;
  readonly zones?: readonly string[];
  readonly properties?: Record<string, unknown>;
}

/** Payload accepted when updating application gateway tags. */
export interface TagsPatch {
  readonly tags?: Record<string, string>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure API version, defaults to `2018-04-01`. */
  apiVersion?: string;
  /** OAuth bearer token sent as `Authorization: Bearer <token>`. */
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
  /** Caller abort signal forwarded to the request. */
  signal?: AbortSignal;
  /** Overrides the client API version for this call. */
  apiVersion?: string;
}

/** Options of the backend health operation. */
export interface BackendHealthParams {
  /** Expands backend address pool and HTTP settings references. */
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
const DEFAULT_API_VERSION = "2018-04-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ABSOLUTE_PATH = /^[a-z][a-z0-9+.-]*:|^\/\//i;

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

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^{}]+)\}/g, (match: string, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key} (in ${template})`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure Network Application Gateway API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const gateways = await client.listApplicationGateways("subid", "rg1");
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
    if (ABSOLUTE_PATH.test(path)) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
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

  /** `GET` available SSL options. */
  async listAvailableSslOptions(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayAvailableSslOptions> {
    return this.call<ApplicationGatewayAvailableSslOptions>(
      "GET",
      API_PATHS.availableSslOptions,
      { subscriptionId },
      {},
      options
    );
  }

  /** `GET` the predefined SSL policies. */
  async listAvailableSslPredefinedPolicies(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayAvailableSslPredefinedPolicies> {
    return this.call<ApplicationGatewayAvailableSslPredefinedPolicies>(
      "GET",
      API_PATHS.availableSslPredefinedPolicies,
      { subscriptionId },
      {},
      options
    );
  }

  /** `GET` one predefined SSL policy by name. */
  async getSslPredefinedPolicy(
    subscriptionId: string,
    predefinedPolicyName: string,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewaySslPredefinedPolicy> {
    return this.call<ApplicationGatewaySslPredefinedPolicy>(
      "GET",
      API_PATHS.availableSslPredefinedPolicy,
      { subscriptionId, predefinedPolicyName },
      {},
      options
    );
  }

  /** `GET` the available WAF rule sets. */
  async listAvailableWafRuleSets(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayAvailableWafRuleSetsResult> {
    return this.call<ApplicationGatewayAvailableWafRuleSetsResult>(
      "GET",
      API_PATHS.availableWafRuleSets,
      { subscriptionId },
      {},
      options
    );
  }

  /** `GET` every application gateway in a subscription. */
  async listAllApplicationGateways(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayListResult> {
    return this.call<ApplicationGatewayListResult>(
      "GET",
      API_PATHS.applicationGatewaysBySubscription,
      { subscriptionId },
      {},
      options
    );
  }

  /** `GET` every application gateway in a resource group. */
  async listApplicationGateways(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayListResult> {
    return this.call<ApplicationGatewayListResult>(
      "GET",
      API_PATHS.applicationGatewaysByResourceGroup,
      { subscriptionId, resourceGroupName },
      {},
      options
    );
  }

  /** `DELETE` an application gateway. */
  async deleteApplicationGateway(
    subscriptionId: string,
    resourceGroupName: string,
    applicationGatewayName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.call<undefined>(
      "DELETE",
      API_PATHS.applicationGateway,
      { subscriptionId, resourceGroupName, applicationGatewayName },
      {},
      options
    );
  }

  /** `GET` one application gateway. */
  async getApplicationGateway(
    subscriptionId: string,
    resourceGroupName: string,
    applicationGatewayName: string,
    options: RequestOptions = {}
  ): Promise<ApplicationGateway> {
    return this.call<ApplicationGateway>(
      "GET",
      API_PATHS.applicationGateway,
      { subscriptionId, resourceGroupName, applicationGatewayName },
      {},
      options
    );
  }

  /** `PATCH` an application gateway's tags. */
  async updateApplicationGatewayTags(
    subscriptionId: string,
    resourceGroupName: string,
    applicationGatewayName: string,
    body: TagsPatch,
    options: RequestOptions = {}
  ): Promise<ApplicationGateway> {
    return this.call<ApplicationGateway>(
      "PATCH",
      API_PATHS.applicationGateway,
      { subscriptionId, resourceGroupName, applicationGatewayName },
      {},
      options,
      body
    );
  }

  /** `PUT` (create or replace) an application gateway. */
  async createOrUpdateApplicationGateway(
    subscriptionId: string,
    resourceGroupName: string,
    applicationGatewayName: string,
    body: ApplicationGatewayDefinition,
    options: RequestOptions = {}
  ): Promise<ApplicationGateway> {
    return this.call<ApplicationGateway>(
      "PUT",
      API_PATHS.applicationGateway,
      { subscriptionId, resourceGroupName, applicationGatewayName },
      {},
      options,
      body
    );
  }

  /** `POST` the backend health of an application gateway. */
  async backendHealth(
    subscriptionId: string,
    resourceGroupName: string,
    applicationGatewayName: string,
    params: BackendHealthParams = {},
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayBackendHealth | undefined> {
    return this.call<ApplicationGatewayBackendHealth | undefined>(
      "POST",
      API_PATHS.backendHealth,
      { subscriptionId, resourceGroupName, applicationGatewayName },
      { $expand: params.expand },
      options
    );
  }

  /** `POST` start an application gateway. */
  async startApplicationGateway(
    subscriptionId: string,
    resourceGroupName: string,
    applicationGatewayName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.call<undefined>(
      "POST",
      API_PATHS.start,
      { subscriptionId, resourceGroupName, applicationGatewayName },
      {},
      options
    );
  }

  /** `POST` stop an application gateway. */
  async stopApplicationGateway(
    subscriptionId: string,
    resourceGroupName: string,
    applicationGatewayName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.call<undefined>(
      "POST",
      API_PATHS.stop,
      { subscriptionId, resourceGroupName, applicationGatewayName },
      {},
      options
    );
  }

  private call<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const path = fillPath(template, pathParams);
    return this.request<T>(method, path, query, options, body);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, {
      "api-version": options.apiVersion ?? this.apiVersion,
      ...query,
    });
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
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
