/**
 * Zero-dependency TypeScript SDK for the Azure Network Application Gateway
 * management API (`apisguru-apis-azure.com-network-applicationgateway-2019-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}";
const NETWORK_PATH = `${SUBSCRIPTION_PATH}/providers/Microsoft.Network`;
const GATEWAY_PATH = `${SUBSCRIPTION_PATH}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways`;
const SSL_OPTIONS_PATH = `${NETWORK_PATH}/applicationGatewayAvailableSslOptions/default`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: `${NETWORK_PATH}/applicationGatewayAvailableRequestHeaders`,
    operationId: "ApplicationGateways_ListAvailableRequestHeaders",
  },
  {
    method: "GET",
    path: `${NETWORK_PATH}/applicationGatewayAvailableResponseHeaders`,
    operationId: "ApplicationGateways_ListAvailableResponseHeaders",
  },
  {
    method: "GET",
    path: `${NETWORK_PATH}/applicationGatewayAvailableServerVariables`,
    operationId: "ApplicationGateways_ListAvailableServerVariables",
  },
  {
    method: "GET",
    path: SSL_OPTIONS_PATH,
    operationId: "ApplicationGateways_ListAvailableSslOptions",
  },
  {
    method: "GET",
    path: `${SSL_OPTIONS_PATH}/predefinedPolicies`,
    operationId: "ApplicationGateways_ListAvailableSslPredefinedPolicies",
  },
  {
    method: "GET",
    path: `${SSL_OPTIONS_PATH}/predefinedPolicies/{predefinedPolicyName}`,
    operationId: "ApplicationGateways_GetSslPredefinedPolicy",
  },
  {
    method: "GET",
    path: `${NETWORK_PATH}/applicationGatewayAvailableWafRuleSets`,
    operationId: "ApplicationGateways_ListAvailableWafRuleSets",
  },
  {
    method: "GET",
    path: `${NETWORK_PATH}/applicationGateways`,
    operationId: "ApplicationGateways_ListAll",
  },
  {
    method: "GET",
    path: GATEWAY_PATH,
    operationId: "ApplicationGateways_List",
  },
  {
    method: "DELETE",
    path: `${GATEWAY_PATH}/{applicationGatewayName}`,
    operationId: "ApplicationGateways_Delete",
  },
  {
    method: "GET",
    path: `${GATEWAY_PATH}/{applicationGatewayName}`,
    operationId: "ApplicationGateways_Get",
  },
  {
    method: "PATCH",
    path: `${GATEWAY_PATH}/{applicationGatewayName}`,
    operationId: "ApplicationGateways_UpdateTags",
  },
  {
    method: "PUT",
    path: `${GATEWAY_PATH}/{applicationGatewayName}`,
    operationId: "ApplicationGateways_CreateOrUpdate",
  },
  {
    method: "POST",
    path: `${GATEWAY_PATH}/{applicationGatewayName}/backendhealth`,
    operationId: "ApplicationGateways_BackendHealth",
  },
  {
    method: "POST",
    path: `${GATEWAY_PATH}/{applicationGatewayName}/getBackendHealthOnDemand`,
    operationId: "ApplicationGateways_BackendHealthOnDemand",
  },
  {
    method: "POST",
    path: `${GATEWAY_PATH}/{applicationGatewayName}/start`,
    operationId: "ApplicationGateways_Start",
  },
  {
    method: "POST",
    path: `${GATEWAY_PATH}/{applicationGatewayName}/stop`,
    operationId: "ApplicationGateways_Stop",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Common ARM resource identity fields. */
export interface ResourceIdentity {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** An application gateway resource as returned by the management API. */
export interface ApplicationGatewayResource extends ResourceIdentity {
  readonly location?: string;
  readonly etag?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly zones?: readonly string[];
  readonly identity?: Readonly<Record<string, unknown>>;
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** List envelope for application gateway collections. */
export interface ApplicationGatewayListResult {
  readonly value?: readonly ApplicationGatewayResource[];
  readonly nextLink?: string;
}

/** Tags payload accepted by `PATCH` on an application gateway. */
export interface TagsObject {
  readonly tags?: Readonly<Record<string, string>>;
}

/** An SSL predefined policy resource. */
export interface SslPredefinedPolicy extends ResourceIdentity {
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** List envelope for SSL predefined policies. */
export interface ApplicationGatewaySslPredefinedPolicies {
  readonly value?: readonly SslPredefinedPolicy[];
  readonly nextLink?: string;
}

/** Available SSL options for an application gateway. */
export interface ApplicationGatewayAvailableSslOptions extends ResourceIdentity {
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** A web application firewall rule set. */
export interface WafRuleSet extends ResourceIdentity {
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** Available WAF rule sets envelope. */
export interface ApplicationGatewayAvailableWafRuleSets {
  readonly value?: readonly WafRuleSet[];
}

/** A backend address pool health entry. */
export interface BackendHealthPool {
  readonly backendAddressPool?: ResourceIdentity;
  readonly backendHttpSettingsCollection?: readonly Readonly<Record<string, unknown>>[];
}

/** Response of the backend health operation. */
export interface BackendHealth {
  readonly backendAddressPools?: readonly BackendHealthPool[];
}

/** Response of the on-demand backend health probe operation. */
export interface BackendHealthOnDemand {
  readonly backendAddressPool?: ResourceIdentity;
  readonly backendHealthHttpSettings?: Readonly<Record<string, unknown>>;
}

/** Constructor options for {@link ApplicationGatewayClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription id used by every path parameter. */
  subscriptionId?: string;
  /** Azure API version, defaults to `2019-04-01`. */
  apiVersion?: string;
  /** Bearer token sent as the `Authorization` header. */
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
const DEFAULT_API_VERSION = "2019-04-01";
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

function buildPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure Network Application Gateway management API.
 *
 * @example
 * const client = new ApplicationGatewayClient({ subscriptionId, token });
 * const gateways = await client.listApplicationGateways("rg1");
 */
export class ApplicationGatewayClient {
  readonly baseUrl: string;
  readonly subscriptionId: string | undefined;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Copy of this client bound to another Azure subscription id. */
  withSubscription(subscriptionId: string): ApplicationGatewayClient {
    if (subscriptionId === this.subscriptionId) {
      return this;
    }
    const options: ClientOptions = {
      baseUrl: this.baseUrl,
      subscriptionId,
      apiVersion: this.apiVersion,
      headers: { ...this.headers },
      timeoutMs: this.timeoutMs,
      maxRetries: this.maxRetries,
      baseDelayMs: this.baseDelayMs,
      fetch: this.fetchFn,
    };
    if (this.token !== undefined) {
      options.token = this.token;
    }
    return new ApplicationGatewayClient(options);
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    template: string,
    params: Readonly<Record<string, string>> = {},
    query: Readonly<Record<string, QueryValue>> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const merged: Record<string, string> = { ...params };
    if (merged["subscriptionId"] === undefined && this.subscriptionId !== undefined) {
      merged["subscriptionId"] = this.subscriptionId;
    }
    const url = new URL(`${base}${buildPath(template, merged)}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableRequestHeaders`. */
  listAvailableRequestHeaders(options: RequestOptions = {}): Promise<readonly string[]> {
    return this.read<readonly string[]>(
      `${NETWORK_PATH}/applicationGatewayAvailableRequestHeaders`,
      {},
      {},
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableResponseHeaders`. */
  listAvailableResponseHeaders(options: RequestOptions = {}): Promise<readonly string[]> {
    return this.read<readonly string[]>(
      `${NETWORK_PATH}/applicationGatewayAvailableResponseHeaders`,
      {},
      {},
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableServerVariables`. */
  listAvailableServerVariables(options: RequestOptions = {}): Promise<readonly string[]> {
    return this.read<readonly string[]>(
      `${NETWORK_PATH}/applicationGatewayAvailableServerVariables`,
      {},
      {},
      options
    );
  }

  /** `GET .../applicationGatewayAvailableSslOptions/default`. */
  listAvailableSslOptions(options: RequestOptions = {}): Promise<ApplicationGatewayAvailableSslOptions> {
    return this.read<ApplicationGatewayAvailableSslOptions>(SSL_OPTIONS_PATH, {}, {}, options);
  }

  /** `GET .../applicationGatewayAvailableSslOptions/default/predefinedPolicies`. */
  listAvailableSslPredefinedPolicies(
    options: RequestOptions = {}
  ): Promise<ApplicationGatewaySslPredefinedPolicies> {
    return this.read<ApplicationGatewaySslPredefinedPolicies>(
      `${SSL_OPTIONS_PATH}/predefinedPolicies`,
      {},
      {},
      options
    );
  }

  /** `GET .../predefinedPolicies/{predefinedPolicyName}`. */
  getSslPredefinedPolicy(
    predefinedPolicyName: string,
    options: RequestOptions = {}
  ): Promise<SslPredefinedPolicy> {
    return this.read<SslPredefinedPolicy>(
      `${SSL_OPTIONS_PATH}/predefinedPolicies/{predefinedPolicyName}`,
      { predefinedPolicyName },
      {},
      options
    );
  }

  /** `GET .../applicationGatewayAvailableWafRuleSets`. */
  listAvailableWafRuleSets(options: RequestOptions = {}): Promise<ApplicationGatewayAvailableWafRuleSets> {
    return this.read<ApplicationGatewayAvailableWafRuleSets>(
      `${NETWORK_PATH}/applicationGatewayAvailableWafRuleSets`,
      {},
      {},
      options
    );
  }

  /** `GET .../providers/Microsoft.Network/applicationGateways` (all subscriptions). */
  listAllApplicationGateways(options: RequestOptions = {}): Promise<ApplicationGatewayListResult> {
    return this.read<ApplicationGatewayListResult>(`${NETWORK_PATH}/applicationGateways`, {}, {}, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways`. */
  listApplicationGateways(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayListResult> {
    return this.read<ApplicationGatewayListResult>(GATEWAY_PATH, { resourceGroupName }, {}, options);
  }

  /** `DELETE .../applicationGateways/{applicationGatewayName}`. */
  deleteApplicationGateway(
    resourceGroupName: string,
    applicationGatewayName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      `${GATEWAY_PATH}/{applicationGatewayName}`,
      { resourceGroupName, applicationGatewayName },
      {},
      undefined,
      options
    );
  }

  /** `GET .../applicationGateways/{applicationGatewayName}`. */
  getApplicationGateway(
    resourceGroupName: string,
    applicationGatewayName: string,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayResource> {
    return this.read<ApplicationGatewayResource>(
      `${GATEWAY_PATH}/{applicationGatewayName}`,
      { resourceGroupName, applicationGatewayName },
      {},
      options
    );
  }

  /** `PATCH .../applicationGateways/{applicationGatewayName}` (tags only). */
  updateApplicationGatewayTags(
    resourceGroupName: string,
    applicationGatewayName: string,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayResource> {
    return this.request<ApplicationGatewayResource>(
      "PATCH",
      `${GATEWAY_PATH}/{applicationGatewayName}`,
      { resourceGroupName, applicationGatewayName },
      {},
      body,
      options
    );
  }

  /** `PUT .../applicationGateways/{applicationGatewayName}`. */
  createOrUpdateApplicationGateway(
    resourceGroupName: string,
    applicationGatewayName: string,
    body: ApplicationGatewayResource,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayResource> {
    return this.request<ApplicationGatewayResource>(
      "PUT",
      `${GATEWAY_PATH}/{applicationGatewayName}`,
      { resourceGroupName, applicationGatewayName },
      {},
      body,
      options
    );
  }

  /** `POST .../applicationGateways/{applicationGatewayName}/backendhealth`. */
  backendHealth(
    resourceGroupName: string,
    applicationGatewayName: string,
    expand?: string,
    options: RequestOptions = {}
  ): Promise<BackendHealth> {
    return this.request<BackendHealth>(
      "POST",
      `${GATEWAY_PATH}/{applicationGatewayName}/backendhealth`,
      { resourceGroupName, applicationGatewayName },
      { $expand: expand },
      undefined,
      options
    );
  }

  /** `POST .../applicationGateways/{applicationGatewayName}/getBackendHealthOnDemand`. */
  backendHealthOnDemand(
    resourceGroupName: string,
    applicationGatewayName: string,
    body: Readonly<Record<string, unknown>>,
    expand?: string,
    options: RequestOptions = {}
  ): Promise<BackendHealthOnDemand> {
    return this.request<BackendHealthOnDemand>(
      "POST",
      `${GATEWAY_PATH}/{applicationGatewayName}/getBackendHealthOnDemand`,
      { resourceGroupName, applicationGatewayName },
      { $expand: expand },
      body,
      options
    );
  }

  /** `POST .../applicationGateways/{applicationGatewayName}/start`. */
  startApplicationGateway(
    resourceGroupName: string,
    applicationGatewayName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      `${GATEWAY_PATH}/{applicationGatewayName}/start`,
      { resourceGroupName, applicationGatewayName },
      {},
      undefined,
      options
    );
  }

  /** `POST .../applicationGateways/{applicationGatewayName}/stop`. */
  stopApplicationGateway(
    resourceGroupName: string,
    applicationGatewayName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      `${GATEWAY_PATH}/{applicationGatewayName}/stop`,
      { resourceGroupName, applicationGatewayName },
      {},
      undefined,
      options
    );
  }

  private read<T>(
    template: string,
    params: Readonly<Record<string, string>>,
    query: Readonly<Record<string, QueryValue>>,
    options: RequestOptions
  ): Promise<T> {
    return this.request<T>("GET", template, params, query, undefined, options);
  }

  private async request<T>(
    method: string,
    template: string,
    params: Readonly<Record<string, string>>,
    query: Readonly<Record<string, QueryValue>>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(template, params, query);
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
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.token}`));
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${template}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new ApplicationGatewayClient(options)`. */
export function createClient(options: ClientOptions = {}): ApplicationGatewayClient {
  return new ApplicationGatewayClient(options);
}
