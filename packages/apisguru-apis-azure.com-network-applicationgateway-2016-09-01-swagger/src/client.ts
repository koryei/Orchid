/**
 * Zero-dependency TypeScript SDK for Azure Network Management application
 * gateways (`apisguru-apis-azure.com-network-applicationgateway-2016-09-01-swagger`).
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

const PATH_LIST_ALL = SDK_ENDPOINTS[0]!.path;
const PATH_LIST = SDK_ENDPOINTS[1]!.path;
const PATH_BY_NAME = SDK_ENDPOINTS[2]!.path;
const PATH_BACKEND_HEALTH = SDK_ENDPOINTS[5]!.path;
const PATH_START = SDK_ENDPOINTS[6]!.path;
const PATH_STOP = SDK_ENDPOINTS[7]!.path;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Reference to another Azure resource. */
export interface SubResource {
  id?: string;
}

/** Common Azure resource envelope fields. */
export interface Resource extends SubResource {
  location?: string;
  readonly name?: string;
  readonly type?: string;
  tags?: Record<string, string>;
}

/** SKU of an application gateway. */
export interface ApplicationGatewaySku {
  name?: "Standard_Small" | "Standard_Medium" | "Standard_Large" | "WAF_Medium" | "WAF_Large" | string;
  tier?: "Standard" | "WAF" | string;
  capacity?: number;
}

/** SSL policy of an application gateway. */
export interface ApplicationGatewaySslPolicy {
  disabledSslProtocols?: readonly ("TLSv1_0" | "TLSv1_1" | "TLSv1_2" | string)[];
}

/** Web application firewall configuration. */
export interface ApplicationGatewayWebApplicationFirewallConfiguration {
  enabled: boolean;
  firewallMode?: "Detection" | "Prevention" | string;
}

/** Backend address of an application gateway. */
export interface ApplicationGatewayBackendAddress {
  fqdn?: string;
  ipAddress?: string;
}

/** Authentication certificate of an application gateway. */
export interface ApplicationGatewayAuthenticationCertificate extends SubResource {
  etag?: string;
  name?: string;
  properties?: {
    data?: string;
    provisioningState?: string;
  };
}

/** Backend address pool of an application gateway. */
export interface ApplicationGatewayBackendAddressPool extends SubResource {
  etag?: string;
  name?: string;
  properties?: {
    backendAddresses?: ApplicationGatewayBackendAddress[];
    provisioningState?: string;
  };
}

/** Backend HTTP settings of an application gateway. */
export interface ApplicationGatewayBackendHttpSettings extends SubResource {
  etag?: string;
  name?: string;
  properties?: {
    port?: number;
    protocol?: "Http" | "Https" | string;
    cookieBasedAffinity?: "Enabled" | "Disabled" | string;
    requestTimeout?: number;
    probe?: SubResource;
    authenticationCertificates?: SubResource[];
    provisioningState?: string;
  };
}

/** Frontend IP configuration of an application gateway. */
export interface ApplicationGatewayFrontendIPConfiguration extends SubResource {
  etag?: string;
  name?: string;
  properties?: {
    privateIPAddress?: string;
    privateIPAllocationMethod?: "Static" | "Dynamic" | string;
    subnet?: SubResource;
    publicIPAddress?: SubResource;
    provisioningState?: string;
  };
}

/** Frontend port of an application gateway. */
export interface ApplicationGatewayFrontendPort extends SubResource {
  etag?: string;
  name?: string;
  properties?: {
    port?: number;
    provisioningState?: string;
  };
}

/** HTTP listener of an application gateway. */
export interface ApplicationGatewayHttpListener extends SubResource {
  etag?: string;
  name?: string;
  properties?: {
    frontendIPConfiguration?: SubResource;
    frontendPort?: SubResource;
    protocol?: "Http" | "Https" | string;
    hostName?: string;
    sslCertificate?: SubResource;
    requireServerNameIndication?: boolean;
    provisioningState?: string;
  };
}

/** IP configuration of an application gateway. */
export interface ApplicationGatewayIPConfiguration extends SubResource {
  etag?: string;
  name?: string;
  properties?: {
    subnet?: SubResource;
    provisioningState?: string;
  };
}

/** Probe of an application gateway. */
export interface ApplicationGatewayProbe extends SubResource {
  etag?: string;
  name?: string;
  properties?: {
    protocol?: "Http" | "Https" | string;
    host?: string;
    path?: string;
    interval?: number;
    timeout?: number;
    unhealthyThreshold?: number;
    provisioningState?: string;
  };
}

/** Request routing rule of an application gateway. */
export interface ApplicationGatewayRequestRoutingRule extends SubResource {
  etag?: string;
  name?: string;
  properties?: {
    ruleType?: "Basic" | "PathBasedRouting" | string;
    backendAddressPool?: SubResource;
    backendHttpSettings?: SubResource;
    httpListener?: SubResource;
    urlPathMap?: SubResource;
    provisioningState?: string;
  };
}

/** SSL certificate of an application gateway. */
export interface ApplicationGatewaySslCertificate extends SubResource {
  etag?: string;
  name?: string;
  properties?: {
    data?: string;
    password?: string;
    publicCertData?: string;
    provisioningState?: string;
  };
}

/** Path rule of a URL path map. */
export interface ApplicationGatewayPathRule extends SubResource {
  etag?: string;
  name?: string;
  properties?: {
    paths?: string[];
    backendAddressPool?: SubResource;
    backendHttpSettings?: SubResource;
    provisioningState?: string;
  };
}

/** URL path map of an application gateway. */
export interface ApplicationGatewayUrlPathMap extends SubResource {
  etag?: string;
  name?: string;
  properties?: {
    defaultBackendAddressPool?: SubResource;
    defaultBackendHttpSettings?: SubResource;
    pathRules?: ApplicationGatewayPathRule[];
    provisioningState?: string;
  };
}

/** Properties of an application gateway. */
export interface ApplicationGatewayPropertiesFormat {
  sku?: ApplicationGatewaySku;
  sslPolicy?: ApplicationGatewaySslPolicy;
  operationalState?: "Stopped" | "Starting" | "Running" | "Stopping" | string;
  provisioningState?: string;
  resourceGuid?: string;
  authenticationCertificates?: ApplicationGatewayAuthenticationCertificate[];
  sslCertificates?: ApplicationGatewaySslCertificate[];
  frontendIPConfigurations?: ApplicationGatewayFrontendIPConfiguration[];
  frontendPorts?: ApplicationGatewayFrontendPort[];
  probes?: ApplicationGatewayProbe[];
  gatewayIPConfigurations?: ApplicationGatewayIPConfiguration[];
  backendAddressPools?: ApplicationGatewayBackendAddressPool[];
  backendHttpSettingsCollection?: ApplicationGatewayBackendHttpSettings[];
  httpListeners?: ApplicationGatewayHttpListener[];
  urlPathMaps?: ApplicationGatewayUrlPathMap[];
  requestRoutingRules?: ApplicationGatewayRequestRoutingRule[];
  webApplicationFirewallConfiguration?: ApplicationGatewayWebApplicationFirewallConfiguration;
}

/** Application gateway resource. */
export interface ApplicationGateway extends Resource {
  etag?: string;
  properties?: ApplicationGatewayPropertiesFormat;
}

/** Response for the list application gateways operations. */
export interface ApplicationGatewayListResult {
  value?: ApplicationGateway[];
  nextLink?: string;
}

/** Health of a single backend server. */
export interface ApplicationGatewayBackendHealthServer {
  address?: string;
  health?: "Unknown" | "Up" | "Down" | "Partial" | string;
  ipConfiguration?: SubResource;
}

/** Backend health HTTP settings. */
export interface ApplicationGatewayBackendHealthHttpSettings {
  backendHttpSettings?: ApplicationGatewayBackendHttpSettings;
  servers?: ApplicationGatewayBackendHealthServer[];
}

/** Backend health pool. */
export interface ApplicationGatewayBackendHealthPool {
  backendAddressPool?: ApplicationGatewayBackendAddressPool;
  backendHttpSettingsCollection?: ApplicationGatewayBackendHealthHttpSettings[];
}

/** List of backend health pool resources. */
export interface ApplicationGatewayBackendHealth {
  backendAddressPools?: ApplicationGatewayBackendHealthPool[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Subscription credentials that uniquely identify the Azure subscription. */
  subscriptionId?: string;
  /** Client API version, defaults to `2016-09-01`. */
  apiVersion?: string;
  /** Bearer token sent as the `Authorization` header. */
  accessToken?: string;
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

/** Per-call options shared by every SDK method. */
export interface CallOptions {
  /** Overrides the client subscription id for this call. */
  subscriptionId?: string;
  /** Overrides the client api-version for this call. */
  apiVersion?: string;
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
const DEFAULT_API_VERSION = "2016-09-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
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

interface RequestInit0 {
  pathParams?: Record<string, string>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  options?: CallOptions;
}

/**
 * Typed client for Azure Network Management application gateways.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken });
 * const gateways = await client.listApplicationGateways("my-rg");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId ?? "";
    this.accessToken = options.accessToken;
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGateways` */
  async listAllApplicationGateways(call: CallOptions = {}): Promise<ApplicationGatewayListResult> {
    return this.request<ApplicationGatewayListResult>("GET", PATH_LIST_ALL, {
      pathParams: { subscriptionId: this.requireSubscription(call) },
      query: { "api-version": call.apiVersion ?? this.apiVersion },
      options: call,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways` */
  async listApplicationGateways(
    resourceGroupName: string,
    call: CallOptions = {}
  ): Promise<ApplicationGatewayListResult> {
    return this.request<ApplicationGatewayListResult>("GET", PATH_LIST, {
      pathParams: { subscriptionId: this.requireSubscription(call), resourceGroupName },
      query: { "api-version": call.apiVersion ?? this.apiVersion },
      options: call,
    });
  }

  /** `GET .../applicationGateways/{applicationGatewayName}` */
  async getApplicationGateway(
    resourceGroupName: string,
    applicationGatewayName: string,
    call: CallOptions = {}
  ): Promise<ApplicationGateway> {
    return this.request<ApplicationGateway>("GET", PATH_BY_NAME, {
      pathParams: {
        subscriptionId: this.requireSubscription(call),
        resourceGroupName,
        applicationGatewayName,
      },
      query: { "api-version": call.apiVersion ?? this.apiVersion },
      options: call,
    });
  }

  /** `PUT .../applicationGateways/{applicationGatewayName}` */
  async createOrUpdateApplicationGateway(
    resourceGroupName: string,
    applicationGatewayName: string,
    body: ApplicationGateway,
    call: CallOptions = {}
  ): Promise<ApplicationGateway> {
    return this.request<ApplicationGateway>("PUT", PATH_BY_NAME, {
      pathParams: {
        subscriptionId: this.requireSubscription(call),
        resourceGroupName,
        applicationGatewayName,
      },
      query: { "api-version": call.apiVersion ?? this.apiVersion },
      body,
      options: call,
    });
  }

  /** `DELETE .../applicationGateways/{applicationGatewayName}` */
  async deleteApplicationGateway(
    resourceGroupName: string,
    applicationGatewayName: string,
    call: CallOptions = {}
  ): Promise<void> {
    await this.request<undefined>("DELETE", PATH_BY_NAME, {
      pathParams: {
        subscriptionId: this.requireSubscription(call),
        resourceGroupName,
        applicationGatewayName,
      },
      query: { "api-version": call.apiVersion ?? this.apiVersion },
      options: call,
    });
  }

  /** `POST .../applicationGateways/{applicationGatewayName}/backendhealth` */
  async getBackendHealth(
    resourceGroupName: string,
    applicationGatewayName: string,
    expand?: string,
    call: CallOptions = {}
  ): Promise<ApplicationGatewayBackendHealth> {
    return this.request<ApplicationGatewayBackendHealth>("POST", PATH_BACKEND_HEALTH, {
      pathParams: {
        subscriptionId: this.requireSubscription(call),
        resourceGroupName,
        applicationGatewayName,
      },
      query: { "api-version": call.apiVersion ?? this.apiVersion, $expand: expand },
      options: call,
    });
  }

  /** `POST .../applicationGateways/{applicationGatewayName}/start` */
  async startApplicationGateway(
    resourceGroupName: string,
    applicationGatewayName: string,
    call: CallOptions = {}
  ): Promise<void> {
    await this.request<undefined>("POST", PATH_START, {
      pathParams: {
        subscriptionId: this.requireSubscription(call),
        resourceGroupName,
        applicationGatewayName,
      },
      query: { "api-version": call.apiVersion ?? this.apiVersion },
      options: call,
    });
  }

  /** `POST .../applicationGateways/{applicationGatewayName}/stop` */
  async stopApplicationGateway(
    resourceGroupName: string,
    applicationGatewayName: string,
    call: CallOptions = {}
  ): Promise<void> {
    await this.request<undefined>("POST", PATH_STOP, {
      pathParams: {
        subscriptionId: this.requireSubscription(call),
        resourceGroupName,
        applicationGatewayName,
      },
      query: { "api-version": call.apiVersion ?? this.apiVersion },
      options: call,
    });
  }

  private requireSubscription(call: CallOptions): string {
    const subscriptionId = call.subscriptionId ?? this.subscriptionId;
    if (subscriptionId.length === 0) {
      throw new Error("subscriptionId is required");
    }
    return subscriptionId;
  }

  private async request<T>(method: string, template: string, init: RequestInit0): Promise<T> {
    const options = init.options ?? {};
    const url = this.buildUrl(fillPath(template, init.pathParams ?? {}), init.query);
    const payload = init.body === undefined ? undefined : JSON.stringify(init.body);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const requestInit: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          requestInit.body = payload;
        }

        const response = await this.fetchFn(url, requestInit);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${url.pathname}`, response.status, parsed);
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
