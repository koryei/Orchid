/**
 * Zero-dependency TypeScript SDK for the Azure Network Application Gateway API
 * (`apisguru-apis-azure.com-network-applicationgateway-2015-06-15-swagger`).
 *
 * Built purely on Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUB_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGateways";
const GROUP_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways";
const GATEWAY_BASE = `${GROUP_BASE}/{applicationGatewayName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SUB_BASE, operationId: "ApplicationGateways_ListAll" },
  { method: "GET", path: GROUP_BASE, operationId: "ApplicationGateways_List" },
  { method: "DELETE", path: GATEWAY_BASE, operationId: "ApplicationGateways_Delete" },
  { method: "GET", path: GATEWAY_BASE, operationId: "ApplicationGateways_Get" },
  { method: "PUT", path: GATEWAY_BASE, operationId: "ApplicationGateways_CreateOrUpdate" },
  { method: "POST", path: `${GATEWAY_BASE}/start`, operationId: "ApplicationGateways_Start" },
  { method: "POST", path: `${GATEWAY_BASE}/stop`, operationId: "ApplicationGateways_Stop" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated routes. */
export type PathValue = string | number | boolean;

/** A sub-resource reference identified by its ARM resource id. */
export interface SubResource {
  readonly id?: string;
}

/** Common ARM resource envelope fields. */
export interface ResourceBase extends SubResource {
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Backend address of an application gateway. */
export interface ApplicationGatewayBackendAddress {
  readonly fqdn?: string;
  readonly ipAddress?: string;
}

/** Properties of a backend address pool. */
export interface ApplicationGatewayBackendAddressPoolPropertiesFormat {
  readonly backendAddresses?: readonly ApplicationGatewayBackendAddress[];
  readonly backendIPConfigurations?: readonly SubResource[];
  readonly provisioningState?: string;
}

/** Backend address pool of an application gateway. */
export interface ApplicationGatewayBackendAddressPool extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: ApplicationGatewayBackendAddressPoolPropertiesFormat;
}

/** Properties of backend HTTP settings. */
export interface ApplicationGatewayBackendHttpSettingsPropertiesFormat {
  readonly cookieBasedAffinity?: "Enabled" | "Disabled";
  readonly port?: number;
  readonly probe?: SubResource;
  readonly protocol?: "Http" | "Https";
  readonly provisioningState?: string;
  readonly requestTimeout?: number;
}

/** Backend address pool settings of an application gateway. */
export interface ApplicationGatewayBackendHttpSettings extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: ApplicationGatewayBackendHttpSettingsPropertiesFormat;
}

/** Properties of a frontend IP configuration. */
export interface ApplicationGatewayFrontendIPConfigurationPropertiesFormat {
  readonly privateIPAddress?: string;
  readonly privateIPAllocationMethod?: "Static" | "Dynamic";
  readonly provisioningState?: string;
  readonly publicIPAddress?: SubResource;
  readonly subnet?: SubResource;
}

/** Frontend IP configuration of an application gateway. */
export interface ApplicationGatewayFrontendIPConfiguration extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: ApplicationGatewayFrontendIPConfigurationPropertiesFormat;
}

/** Properties of a frontend port. */
export interface ApplicationGatewayFrontendPortPropertiesFormat {
  readonly port?: number;
  readonly provisioningState?: string;
}

/** Frontend port of an application gateway. */
export interface ApplicationGatewayFrontendPort extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: ApplicationGatewayFrontendPortPropertiesFormat;
}

/** Properties of an HTTP listener. */
export interface ApplicationGatewayHttpListenerPropertiesFormat {
  readonly frontendIPConfiguration?: SubResource;
  readonly frontendPort?: SubResource;
  readonly hostName?: string;
  readonly protocol?: "Http" | "Https";
  readonly provisioningState?: string;
  readonly requireServerNameIndication?: boolean;
  readonly sslCertificate?: SubResource;
}

/** HTTP listener of an application gateway. */
export interface ApplicationGatewayHttpListener extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: ApplicationGatewayHttpListenerPropertiesFormat;
}

/** Properties of an application gateway IP configuration. */
export interface ApplicationGatewayIPConfigurationPropertiesFormat {
  readonly provisioningState?: string;
  readonly subnet?: SubResource;
}

/** IP configuration of an application gateway. */
export interface ApplicationGatewayIPConfiguration extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: ApplicationGatewayIPConfigurationPropertiesFormat;
}

/** Path rule of a URL path map. */
export interface ApplicationGatewayPathRulePropertiesFormat {
  readonly backendAddressPool?: SubResource;
  readonly backendHttpSettings?: SubResource;
  readonly paths?: readonly string[];
  readonly provisioningState?: string;
}

/** Path rule of URL path map of an application gateway. */
export interface ApplicationGatewayPathRule extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: ApplicationGatewayPathRulePropertiesFormat;
}

/** Properties of a probe. */
export interface ApplicationGatewayProbePropertiesFormat {
  readonly host?: string;
  readonly interval?: number;
  readonly path?: string;
  readonly protocol?: "Http" | "Https";
  readonly provisioningState?: string;
  readonly timeout?: number;
  readonly unhealthyThreshold?: number;
}

/** Probe of the application gateway. */
export interface ApplicationGatewayProbe extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: ApplicationGatewayProbePropertiesFormat;
}

/** Properties of a request routing rule. */
export interface ApplicationGatewayRequestRoutingRulePropertiesFormat {
  readonly backendAddressPool?: SubResource;
  readonly backendHttpSettings?: SubResource;
  readonly httpListener?: SubResource;
  readonly provisioningState?: string;
  readonly ruleType?: "Basic" | "PathBasedRouting";
  readonly urlPathMap?: SubResource;
}

/** Request routing rule of an application gateway. */
export interface ApplicationGatewayRequestRoutingRule extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: ApplicationGatewayRequestRoutingRulePropertiesFormat;
}

/** SKU of an application gateway. */
export interface ApplicationGatewaySku {
  readonly capacity?: number;
  readonly name?: "Standard_Small" | "Standard_Medium" | "Standard_Large";
  readonly tier?: "Standard";
}

/** Properties of an SSL certificate. */
export interface ApplicationGatewaySslCertificatePropertiesFormat {
  readonly data?: string;
  readonly password?: string;
  readonly provisioningState?: string;
  readonly publicCertData?: string;
}

/** SSL certificate of an application gateway. */
export interface ApplicationGatewaySslCertificate extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: ApplicationGatewaySslCertificatePropertiesFormat;
}

/** Properties of a URL path map. */
export interface ApplicationGatewayUrlPathMapPropertiesFormat {
  readonly defaultBackendAddressPool?: SubResource;
  readonly defaultBackendHttpSettings?: SubResource;
  readonly pathRules?: readonly ApplicationGatewayPathRule[];
  readonly provisioningState?: string;
}

/** URL path map of an application gateway. */
export interface ApplicationGatewayUrlPathMap extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: ApplicationGatewayUrlPathMapPropertiesFormat;
}

/** Properties of the application gateway. */
export interface ApplicationGatewayPropertiesFormat {
  readonly backendAddressPools?: readonly ApplicationGatewayBackendAddressPool[];
  readonly backendHttpSettingsCollection?: readonly ApplicationGatewayBackendHttpSettings[];
  readonly frontendIPConfigurations?: readonly ApplicationGatewayFrontendIPConfiguration[];
  readonly frontendPorts?: readonly ApplicationGatewayFrontendPort[];
  readonly gatewayIPConfigurations?: readonly ApplicationGatewayIPConfiguration[];
  readonly httpListeners?: readonly ApplicationGatewayHttpListener[];
  readonly operationalState?: "Stopped" | "Starting" | "Running" | "Stopping";
  readonly probes?: readonly ApplicationGatewayProbe[];
  readonly provisioningState?: string;
  readonly requestRoutingRules?: readonly ApplicationGatewayRequestRoutingRule[];
  readonly resourceGuid?: string;
  readonly sku?: ApplicationGatewaySku;
  readonly sslCertificates?: readonly ApplicationGatewaySslCertificate[];
  readonly urlPathMaps?: readonly ApplicationGatewayUrlPathMap[];
}

/** Application gateway resource. */
export interface ApplicationGateway extends ResourceBase {
  readonly etag?: string;
  readonly properties?: ApplicationGatewayPropertiesFormat;
}

/** Response for the ListApplicationGateways API service call. */
export interface ApplicationGatewayListResult {
  readonly nextLink?: string;
  readonly value?: readonly ApplicationGateway[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
  apiVersion?: string;
}

/** Subscription scoped parameters. */
export interface SubscriptionParams {
  subscriptionId: string;
}

/** Subscription + resource group scoped parameters. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Subscription + resource group + gateway scoped parameters. */
export interface ApplicationGatewayParams extends ResourceGroupParams {
  applicationGatewayName: string;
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
const DEFAULT_API_VERSION = "2015-06-15";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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
 * Typed client for the Azure Network Application Gateway API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const gateways = await client.applicationGatewaysListAll(subscriptionId);
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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
      const value = pathParams[key];
      if (value === undefined) {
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGateways`. */
  async applicationGatewaysListAll(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayListResult> {
    return this.request<ApplicationGatewayListResult>(
      "GET",
      SUB_BASE,
      { subscriptionId: params.subscriptionId },
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways`. */
  async applicationGatewaysList(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayListResult> {
    return this.request<ApplicationGatewayListResult>("GET", GROUP_BASE, this.groupPath(params), options);
  }

  /** `DELETE .../applicationGateways/{applicationGatewayName}`. */
  async applicationGatewaysDelete(params: ApplicationGatewayParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", GATEWAY_BASE, this.gatewayPath(params), options);
  }

  /** `GET .../applicationGateways/{applicationGatewayName}`. */
  async applicationGatewaysGet(
    params: ApplicationGatewayParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGateway> {
    return this.request<ApplicationGateway>("GET", GATEWAY_BASE, this.gatewayPath(params), options);
  }

  /** `PUT .../applicationGateways/{applicationGatewayName}`. */
  async applicationGatewaysCreateOrUpdate(
    params: ApplicationGatewayParams,
    body: ApplicationGateway,
    options: RequestOptions = {}
  ): Promise<ApplicationGateway> {
    return this.request<ApplicationGateway>("PUT", GATEWAY_BASE, this.gatewayPath(params), options, body);
  }

  /** `POST .../applicationGateways/{applicationGatewayName}/start`. */
  async applicationGatewaysStart(params: ApplicationGatewayParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", `${GATEWAY_BASE}/start`, this.gatewayPath(params), options);
  }

  /** `POST .../applicationGateways/{applicationGatewayName}/stop`. */
  async applicationGatewaysStop(params: ApplicationGatewayParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", `${GATEWAY_BASE}/stop`, this.gatewayPath(params), options);
  }

  private groupPath(params: ResourceGroupParams): Record<string, PathValue> {
    return { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName };
  }

  private gatewayPath(params: ApplicationGatewayParams): Record<string, PathValue> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      applicationGatewayName: params.applicationGatewayName,
    };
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
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      "api-version": options.apiVersion ?? this.apiVersion,
    });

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
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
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
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
