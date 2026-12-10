/**
 * Zero-dependency TypeScript SDK for the Azure Network Application Gateway
 * management API (`apisguru-apis-azure.com-network-applicationgateway-2018-12-01-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableRequestHeaders",
    operationId: "ApplicationGateways_ListAvailableRequestHeaders",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableResponseHeaders",
    operationId: "ApplicationGateways_ListAvailableResponseHeaders",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableServerVariables",
    operationId: "ApplicationGateways_ListAvailableServerVariables",
  },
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

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Loosely typed JSON object used for large Azure resource payloads. */
export type JsonObject = Record<string, unknown>;

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** SKU of an application gateway. */
export interface ApplicationGatewaySku {
  readonly name?: string;
  readonly tier?: string;
  readonly capacity?: number;
}

/** Mutable properties of an application gateway. */
export interface ApplicationGatewayPropertiesFormat {
  readonly operationalState?: string;
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
  readonly sku?: ApplicationGatewaySku;
  readonly [key: string]: unknown;
}

/** Application gateway resource. */
export interface ApplicationGateway {
  readonly id?: string;
  readonly etag?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly zones?: readonly string[];
  readonly properties?: ApplicationGatewayPropertiesFormat;
}

/** Response for ListApplicationGateways API service call. */
export interface ApplicationGatewayListResult {
  readonly value?: readonly ApplicationGateway[];
  readonly nextLink?: string;
}

/** Health of one backend server. */
export interface ApplicationGatewayBackendHealthServer {
  readonly address?: string;
  readonly health?: string;
  readonly healthProbeLog?: string;
  readonly ipConfiguration?: SubResource;
}

/** Backend health HTTP settings. */
export interface ApplicationGatewayBackendHealthHttpSettings {
  readonly backendHttpSettings?: SubResource;
  readonly servers?: readonly ApplicationGatewayBackendHealthServer[];
}

/** Backend health address pool. */
export interface ApplicationGatewayBackendHealthPool {
  readonly backendAddressPool?: SubResource;
  readonly backendHttpSettingsCollection?: readonly ApplicationGatewayBackendHealthHttpSettings[];
}

/** List of ApplicationGatewayBackendHealthPool resources. */
export interface ApplicationGatewayBackendHealth {
  readonly backendAddressPools?: readonly ApplicationGatewayBackendHealthPool[];
}

/** Properties of an Ssl predefined policy. */
export interface ApplicationGatewaySslPredefinedPolicyPropertiesFormat {
  readonly cipherSuites?: readonly string[];
  readonly minProtocolVersion?: string;
}

/** An Ssl predefined policy. */
export interface ApplicationGatewaySslPredefinedPolicy {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: ApplicationGatewaySslPredefinedPolicyPropertiesFormat;
}

/** Response for the available Ssl predefined policies call. */
export interface ApplicationGatewayAvailableSslPredefinedPolicies {
  readonly value?: readonly ApplicationGatewaySslPredefinedPolicy[];
  readonly nextLink?: string;
}

/** Properties of the available Ssl options. */
export interface ApplicationGatewayAvailableSslOptionsPropertiesFormat {
  readonly availableCipherSuites?: readonly string[];
  readonly availableProtocols?: readonly string[];
  readonly defaultPolicy?: string;
  readonly predefinedPolicies?: readonly SubResource[];
}

/** Response for ApplicationGatewayAvailableSslOptions API service call. */
export interface ApplicationGatewayAvailableSslOptions {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: ApplicationGatewayAvailableSslOptionsPropertiesFormat;
}

/** Response for ApplicationGatewayAvailableWafRuleSets API service call. */
export interface ApplicationGatewayAvailableWafRuleSetsResult {
  readonly value?: readonly JsonObject[];
}

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Constructor options for {@link ApplicationGatewayClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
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

/** Options shared by every SDK method call. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
}

/** Options for the backend health probe. */
export interface BackendHealthOptions extends RequestOptions {
  /** Expands backend address pool and HTTP settings references. */
  readonly expand?: string;
}

/** Parameters identifying one application gateway. */
export interface ApplicationGatewayParams {
  readonly resourceGroupName: string;
  readonly applicationGatewayName: string;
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
const DEFAULT_API_VERSION = "2018-12-01";
const PROVIDER_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.Network";
const RESOURCE_GROUP_BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";
const GATEWAY_PATH = `${RESOURCE_GROUP_BASE}/applicationGateways/{applicationGatewayName}`;
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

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

/**
 * Typed client for the Azure Network Application Gateway management API.
 *
 * @example
 * const client = new ApplicationGatewayClient({ accessToken: token, subscriptionId });
 * const gateways = await client.listApplicationGateways("rg1");
 */
export class ApplicationGatewayClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions & { subscriptionId?: string } = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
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
      const value = key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
      if (value === undefined || value === "") {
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

  /** `GET .../applicationGatewayAvailableRequestHeaders` — available request headers. */
  async listAvailableRequestHeaders(options: RequestOptions = {}): Promise<readonly string[]> {
    return this.request<readonly string[]>(
      "GET",
      `${PROVIDER_BASE}/applicationGatewayAvailableRequestHeaders`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../applicationGatewayAvailableResponseHeaders` — available response headers. */
  async listAvailableResponseHeaders(options: RequestOptions = {}): Promise<readonly string[]> {
    return this.request<readonly string[]>(
      "GET",
      `${PROVIDER_BASE}/applicationGatewayAvailableResponseHeaders`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../applicationGatewayAvailableServerVariables` — available server variables. */
  async listAvailableServerVariables(options: RequestOptions = {}): Promise<readonly string[]> {
    return this.request<readonly string[]>(
      "GET",
      `${PROVIDER_BASE}/applicationGatewayAvailableServerVariables`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../applicationGatewayAvailableSslOptions/default` — available Ssl options. */
  async listAvailableSslOptions(options: RequestOptions = {}): Promise<ApplicationGatewayAvailableSslOptions> {
    return this.request<ApplicationGatewayAvailableSslOptions>(
      "GET",
      `${PROVIDER_BASE}/applicationGatewayAvailableSslOptions/default`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../applicationGatewayAvailableSslOptions/default/predefinedPolicies` — Ssl predefined policies. */
  async listAvailableSslPredefinedPolicies(
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayAvailableSslPredefinedPolicies> {
    return this.request<ApplicationGatewayAvailableSslPredefinedPolicies>(
      "GET",
      `${PROVIDER_BASE}/applicationGatewayAvailableSslOptions/default/predefinedPolicies`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../predefinedPolicies/{predefinedPolicyName}` — one Ssl predefined policy. */
  async getSslPredefinedPolicy(
    predefinedPolicyName: string,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewaySslPredefinedPolicy> {
    return this.request<ApplicationGatewaySslPredefinedPolicy>(
      "GET",
      `${PROVIDER_BASE}/applicationGatewayAvailableSslOptions/default/predefinedPolicies/{predefinedPolicyName}`,
      { predefinedPolicyName },
      undefined,
      options
    );
  }

  /** `GET .../applicationGatewayAvailableWafRuleSets` — available WAF rule sets. */
  async listAvailableWafRuleSets(options: RequestOptions = {}): Promise<ApplicationGatewayAvailableWafRuleSetsResult> {
    return this.request<ApplicationGatewayAvailableWafRuleSetsResult>(
      "GET",
      `${PROVIDER_BASE}/applicationGatewayAvailableWafRuleSets`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../applicationGateways` — every gateway in the subscription. */
  async listAllApplicationGateways(options: RequestOptions = {}): Promise<ApplicationGatewayListResult> {
    return this.request<ApplicationGatewayListResult>(
      "GET",
      `${PROVIDER_BASE}/applicationGateways`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../applicationGateways` — gateways in a resource group. */
  async listApplicationGateways(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayListResult> {
    return this.request<ApplicationGatewayListResult>(
      "GET",
      `${RESOURCE_GROUP_BASE}/applicationGateways`,
      { resourceGroupName },
      undefined,
      options
    );
  }

  /** `GET .../applicationGateways/{applicationGatewayName}` — one gateway. */
  async getApplicationGateway(
    params: ApplicationGatewayParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGateway> {
    return this.request<ApplicationGateway>("GET", GATEWAY_PATH, { ...params }, undefined, options);
  }

  /** `PUT .../applicationGateways/{applicationGatewayName}` — create or update (long running). */
  async createOrUpdateApplicationGateway(
    params: ApplicationGatewayParams,
    body: ApplicationGateway,
    options: RequestOptions = {}
  ): Promise<ApplicationGateway> {
    return this.request<ApplicationGateway>("PUT", GATEWAY_PATH, { ...params }, body, options);
  }

  /** `PATCH .../applicationGateways/{applicationGatewayName}` — update tags (long running). */
  async updateApplicationGatewayTags(
    params: ApplicationGatewayParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<ApplicationGateway> {
    return this.request<ApplicationGateway>("PATCH", GATEWAY_PATH, { ...params }, body, options);
  }

  /** `DELETE .../applicationGateways/{applicationGatewayName}` — delete (long running). */
  async deleteApplicationGateway(params: ApplicationGatewayParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", GATEWAY_PATH, { ...params }, undefined, options);
  }

  /** `POST .../applicationGateways/{applicationGatewayName}/backendhealth` — backend health (long running). */
  async backendHealth(
    params: ApplicationGatewayParams,
    options: BackendHealthOptions = {}
  ): Promise<ApplicationGatewayBackendHealth> {
    return this.request<ApplicationGatewayBackendHealth>(
      "POST",
      `${GATEWAY_PATH}/backendhealth`,
      { ...params },
      undefined,
      options,
      { $expand: options.expand }
    );
  }

  /** `POST .../applicationGateways/{applicationGatewayName}/start` — start the gateway (long running). */
  async startApplicationGateway(params: ApplicationGatewayParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("POST", `${GATEWAY_PATH}/start`, { ...params }, undefined, options);
  }

  /** `POST .../applicationGateways/{applicationGatewayName}/stop` — stop the gateway (long running). */
  async stopApplicationGateway(params: ApplicationGatewayParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("POST", `${GATEWAY_PATH}/stop`, { ...params }, undefined, options);
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions,
    query: Record<string, QueryValue> = {}
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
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

/** Convenience factory mirroring `new ApplicationGatewayClient(options)`. */
export function createClient(options: ClientOptions & { subscriptionId?: string } = {}): ApplicationGatewayClient {
  return new ApplicationGatewayClient(options);
}
