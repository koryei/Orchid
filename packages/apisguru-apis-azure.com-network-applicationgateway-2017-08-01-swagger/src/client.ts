/**
 * Zero-dependency TypeScript SDK for the Azure Network Application Gateway API
 * (`apisguru-apis-azure.com-network-applicationgateway-2017-08-01-swagger`).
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

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON primitive/object tree returned by the Azure resource manager. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Plain JSON object payload. */
export interface JsonObject {
  readonly [key: string]: JsonValue;
}

/** A reference to another Azure sub-resource. */
export interface SubResource {
  id?: string;
}

/** Common Azure resource representation. */
export interface Resource extends SubResource {
  location?: string;
  readonly name?: string;
  tags?: Record<string, string>;
  readonly type?: string;
}

/** Application gateway resource. */
export interface ApplicationGateway extends Resource {
  etag?: string;
  properties?: JsonObject;
}

/** Paginated application gateway list result. */
export interface ApplicationGatewayListResult {
  nextLink?: string;
  value?: ApplicationGateway[];
}

/** Response payload for the available SSL options call. */
export interface ApplicationGatewayAvailableSslOptions extends Resource {
  properties?: JsonObject;
}

/** Paginated list of SSL predefined policies. */
export interface ApplicationGatewayAvailableSslPredefinedPolicies {
  nextLink?: string;
  value?: ApplicationGatewaySslPredefinedPolicy[];
}

/** An SSL predefined policy. */
export interface ApplicationGatewaySslPredefinedPolicy extends SubResource {
  name?: string;
  properties?: JsonObject;
}

/** Response payload for the available WAF rule sets call. */
export interface ApplicationGatewayAvailableWafRuleSetsResult {
  value?: JsonObject[];
}

/** Backend health of an application gateway. */
export interface ApplicationGatewayBackendHealth {
  backendAddressPools?: JsonObject[];
}

/** Parameters shared by every subscription-scoped call. */
export interface SubscriptionParams {
  /** Falls back to the client level subscription id when omitted. */
  subscriptionId?: string;
  /** Overrides the client level `api-version` query parameter. */
  apiVersion?: string;
}

/** Parameters shared by every resource-group-scoped call. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Parameters identifying one application gateway. */
export interface GatewayParams extends ResourceGroupParams {
  applicationGatewayName: string;
}

/** Parameters for `ApplicationGateways_GetSslPredefinedPolicy`. */
export interface PredefinedPolicyParams extends SubscriptionParams {
  predefinedPolicyName: string;
}

/** Parameters for `ApplicationGateways_BackendHealth`. */
export interface BackendHealthParams extends GatewayParams {
  /** Expands BackendAddressPool and BackendHttpSettings referenced in backend health. */
  expand?: string;
}

/** Parameters for `ApplicationGateways_CreateOrUpdate`. */
export interface CreateOrUpdateParams extends GatewayParams {
  body: ApplicationGateway;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription id used when a call does not provide one. */
  subscriptionId?: string;
  /** Azure AD bearer token sent as the `Authorization` header. */
  token?: string;
  /** Default `api-version` query parameter (default `2017-08-01`). */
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
const DEFAULT_API_VERSION = "2017-08-01";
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

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure Network Application Gateway API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "sub", token: process.env.AZURE_TOKEN });
 * const gateways = await client.listApplicationGateways({ resourceGroupName: "rg" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string | undefined;
  private readonly token: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId;
    this.token = options.token;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Resolve a subscription id from the call or the client configuration. */
  private subscription(params: SubscriptionParams): string {
    const id = params.subscriptionId || this.subscriptionId;
    if (!id) {
      throw new Error("Missing required path parameter: subscriptionId");
    }
    return id;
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

  /** `GET .../applicationGatewayAvailableSslOptions/default` — available SSL options. */
  async listAvailableSslOptions(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayAvailableSslOptions> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default",
      { subscriptionId: this.subscription(params) }
    );
    return this.request<ApplicationGatewayAvailableSslOptions>("GET", path, params.apiVersion, undefined, options);
  }

  /** `GET .../applicationGatewayAvailableSslOptions/default/predefinedPolicies` — SSL predefined policies. */
  async listAvailableSslPredefinedPolicies(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayAvailableSslPredefinedPolicies> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies",
      { subscriptionId: this.subscription(params) }
    );
    return this.request<ApplicationGatewayAvailableSslPredefinedPolicies>(
      "GET",
      path,
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `GET .../predefinedPolicies/{predefinedPolicyName}` — one SSL predefined policy. */
  async getSslPredefinedPolicy(
    params: PredefinedPolicyParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewaySslPredefinedPolicy> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies/{predefinedPolicyName}",
      {
        subscriptionId: this.subscription(params),
        predefinedPolicyName: params.predefinedPolicyName,
      }
    );
    return this.request<ApplicationGatewaySslPredefinedPolicy>("GET", path, params.apiVersion, undefined, options);
  }

  /** `GET .../applicationGatewayAvailableWafRuleSets` — available WAF rule sets. */
  async listAvailableWafRuleSets(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayAvailableWafRuleSetsResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableWafRuleSets",
      { subscriptionId: this.subscription(params) }
    );
    return this.request<ApplicationGatewayAvailableWafRuleSetsResult>(
      "GET",
      path,
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `GET .../applicationGateways` — every application gateway in a subscription. */
  async listAllApplicationGateways(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGateways", {
      subscriptionId: this.subscription(params),
    });
    return this.request<ApplicationGatewayListResult>("GET", path, params.apiVersion, undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../applicationGateways` — gateways in a resource group. */
  async listApplicationGateways(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways",
      {
        subscriptionId: this.subscription(params),
        resourceGroupName: params.resourceGroupName,
      }
    );
    return this.request<ApplicationGatewayListResult>("GET", path, params.apiVersion, undefined, options);
  }

  /** `DELETE .../applicationGateways/{applicationGatewayName}` — delete one gateway. */
  async deleteApplicationGateway(params: GatewayParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.gatewayPath(params), params.apiVersion, undefined, options);
  }

  /** `GET .../applicationGateways/{applicationGatewayName}` — fetch one gateway. */
  async getApplicationGateway(params: GatewayParams, options: RequestOptions = {}): Promise<ApplicationGateway> {
    return this.request<ApplicationGateway>("GET", this.gatewayPath(params), params.apiVersion, undefined, options);
  }

  /** `PUT .../applicationGateways/{applicationGatewayName}` — create or update a gateway. */
  async createOrUpdateApplicationGateway(
    params: CreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGateway> {
    return this.request<ApplicationGateway>("PUT", this.gatewayPath(params), params.apiVersion, params.body, options);
  }

  /** `POST .../applicationGateways/{applicationGatewayName}/backendhealth` — backend health. */
  async backendHealth(
    params: BackendHealthParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayBackendHealth> {
    return this.request<ApplicationGatewayBackendHealth>(
      "POST",
      `${this.gatewayPath(params)}/backendhealth`,
      params.apiVersion,
      undefined,
      options,
      { $expand: params.expand }
    );
  }

  /** `POST .../applicationGateways/{applicationGatewayName}/start` — start a gateway. */
  async startApplicationGateway(params: GatewayParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("POST", `${this.gatewayPath(params)}/start`, params.apiVersion, undefined, options);
  }

  /** `POST .../applicationGateways/{applicationGatewayName}/stop` — stop a gateway. */
  async stopApplicationGateway(params: GatewayParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("POST", `${this.gatewayPath(params)}/stop`, params.apiVersion, undefined, options);
  }

  private gatewayPath(params: GatewayParams): string {
    return fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
      {
        subscriptionId: this.subscription(params),
        resourceGroupName: params.resourceGroupName,
        applicationGatewayName: params.applicationGatewayName,
      }
    );
  }

  private async request<T>(
    method: string,
    path: string,
    apiVersion: string | undefined,
    body: unknown,
    options: RequestOptions,
    query: Record<string, QueryValue> = {}
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": apiVersion ?? this.apiVersion, ...query });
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
        if (this.token) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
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
