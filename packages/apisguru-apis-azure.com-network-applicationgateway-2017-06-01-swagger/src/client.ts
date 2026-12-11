/**
 * Zero-dependency TypeScript SDK for the Azure Network Application Gateway
 * management API (`apisguru-apis-azure.com-network-applicationgateway-2017-06-01-swagger`).
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `Headers` and
 * `AbortController`. Every OpenAPI operation is one row of {@link SDK_ENDPOINTS}
 * and is executed by a single generic request function.
 */
import {
  assertSafePathParam,
  assertSafeQueryKey,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  serializeJsonBody,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** `METHOD /path/{param} operationId` rows, one per OpenAPI operation. */
const ROWS: readonly string[] = [
  "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default ApplicationGateways_ListAvailableSslOptions",
  "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies ApplicationGateways_ListAvailableSslPredefinedPolicies",
  "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies/{predefinedPolicyName} ApplicationGateways_GetSslPredefinedPolicy",
  "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableWafRuleSets ApplicationGateways_ListAvailableWafRuleSets",
  "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGateways ApplicationGateways_ListAll",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways ApplicationGateways_List",
  "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName} ApplicationGateways_Delete",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName} ApplicationGateways_Get",
  "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName} ApplicationGateways_CreateOrUpdate",
  "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/backendhealth ApplicationGateways_BackendHealth",
  "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/start ApplicationGateways_Start",
  "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/stop ApplicationGateways_Stop",
];

function row(spec: string): EndpointSpec {
  const [method, path, operationId] = spec.split(" ");
  return { method: method ?? "", path: path ?? "", operationId: operationId ?? "" };
}

/** 100% of the operations defined in the Application Gateway OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(row);

/** Names of the path parameters of a template, in template order. */
export function pathParams(template: string): readonly string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const key = match[1];
    if (key !== undefined && !names.includes(key)) {
      names.push(key);
    }
  }
  return names;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** Common Azure resource representation. */
export interface Resource extends SubResource {
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Ssl cipher suites supported by an application gateway. */
export type CipherSuitesEnum =
  | "TLS_ECDHE_RSA_WITH_AES_256_CBC_SHA384"
  | "TLS_ECDHE_RSA_WITH_AES_128_CBC_SHA256"
  | "TLS_ECDHE_RSA_WITH_AES_256_CBC_SHA"
  | "TLS_ECDHE_RSA_WITH_AES_128_CBC_SHA"
  | "TLS_DHE_RSA_WITH_AES_256_GCM_SHA384"
  | "TLS_DHE_RSA_WITH_AES_128_GCM_SHA256"
  | "TLS_DHE_RSA_WITH_AES_256_CBC_SHA"
  | "TLS_DHE_RSA_WITH_AES_128_CBC_SHA"
  | "TLS_RSA_WITH_AES_256_GCM_SHA384"
  | "TLS_RSA_WITH_AES_128_GCM_SHA256"
  | "TLS_RSA_WITH_AES_256_CBC_SHA256"
  | "TLS_RSA_WITH_AES_128_CBC_SHA256"
  | "TLS_RSA_WITH_AES_256_CBC_SHA"
  | "TLS_RSA_WITH_AES_128_CBC_SHA"
  | "TLS_ECDHE_ECDSA_WITH_AES_256_GCM_SHA384"
  | "TLS_ECDHE_ECDSA_WITH_AES_128_GCM_SHA256"
  | "TLS_ECDHE_ECDSA_WITH_AES_256_CBC_SHA384"
  | "TLS_ECDHE_ECDSA_WITH_AES_128_CBC_SHA256"
  | "TLS_ECDHE_ECDSA_WITH_AES_256_CBC_SHA"
  | "TLS_ECDHE_ECDSA_WITH_AES_128_CBC_SHA"
  | "TLS_DHE_DSS_WITH_AES_256_CBC_SHA256"
  | "TLS_DHE_DSS_WITH_AES_128_CBC_SHA256"
  | "TLS_DHE_DSS_WITH_AES_256_CBC_SHA"
  | "TLS_DHE_DSS_WITH_AES_128_CBC_SHA"
  | "TLS_RSA_WITH_3DES_EDE_CBC_SHA"
  | "TLS_DHE_DSS_WITH_3DES_EDE_CBC_SHA"
  | "TLS_ECDHE_RSA_WITH_AES_128_GCM_SHA256"
  | "TLS_ECDHE_RSA_WITH_AES_256_GCM_SHA384";

/** Ssl protocol versions supported by an application gateway. */
export type ProtocolsEnum = "TLSv1_0" | "TLSv1_1" | "TLSv1_2";

/** Predefined Ssl policy names. */
export type PolicyNameEnum = "AppGwSslPolicy20150501" | "AppGwSslPolicy20170401" | "AppGwSslPolicy20170401S";

/** Redirect type of a redirect configuration. */
export type RedirectTypeEnum = "Permanent" | "Found" | "SeeOther" | "Temporary";

/** Application gateway Ssl policy. */
export interface ApplicationGatewaySslPolicy {
  readonly cipherSuites?: readonly CipherSuitesEnum[];
  readonly disabledSslProtocols?: readonly ProtocolsEnum[];
  readonly minProtocolVersion?: ProtocolsEnum;
  readonly policyName?: PolicyNameEnum;
  readonly policyType?: "Predefined" | "Custom";
}

/** SKU of an application gateway. */
export interface ApplicationGatewaySku {
  readonly capacity?: number;
  readonly name?: "Standard_Small" | "Standard_Medium" | "Standard_Large" | "WAF_Medium" | "WAF_Large";
  readonly tier?: "Standard" | "WAF";
}

/** Connection draining configuration of a backend http setting. */
export interface ApplicationGatewayConnectionDraining {
  readonly drainTimeoutInSec: number;
  readonly enabled: boolean;
}

/** A disabled web application firewall rule group. */
export interface ApplicationGatewayFirewallDisabledRuleGroup {
  readonly ruleGroupName: string;
  readonly rules?: readonly number[];
}

/** Web application firewall configuration of an application gateway. */
export interface ApplicationGatewayWebApplicationFirewallConfiguration {
  readonly disabledRuleGroups?: readonly ApplicationGatewayFirewallDisabledRuleGroup[];
  readonly enabled: boolean;
  readonly firewallMode: "Detection" | "Prevention";
  readonly ruleSetType: string;
  readonly ruleSetVersion: string;
}

/** Properties of an application gateway. */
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
  readonly redirectConfigurations?: readonly ApplicationGatewayRedirectConfiguration[];
  readonly requestRoutingRules?: readonly ApplicationGatewayRequestRoutingRule[];
  readonly resourceGuid?: string;
  readonly sku?: ApplicationGatewaySku;
  readonly sslCertificates?: readonly ApplicationGatewaySslCertificate[];
  readonly sslPolicy?: ApplicationGatewaySslPolicy;
  readonly urlPathMaps?: readonly ApplicationGatewayUrlPathMap[];
  readonly webApplicationFirewallConfiguration?: ApplicationGatewayWebApplicationFirewallConfiguration;
}

/** Application gateway resource. */
export interface ApplicationGateway extends Resource {
  readonly etag?: string;
  readonly properties?: ApplicationGatewayPropertiesFormat;
}

/** Response for a list of application gateways. */
export interface ApplicationGatewayListResult {
  readonly nextLink?: string;
  readonly value?: readonly ApplicationGateway[];
}

/** Backend address of an application gateway. */
export interface ApplicationGatewayBackendAddress {
  readonly fqdn?: string;
  readonly ipAddress?: string;
}

/** Backend address pool of an application gateway. */
export interface ApplicationGatewayBackendAddressPool extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: {
    readonly backendAddresses?: readonly ApplicationGatewayBackendAddress[];
    readonly backendIPConfigurations?: readonly SubResource[];
    readonly provisioningState?: string;
  };
  readonly type?: string;
}

/** Backend http settings of an application gateway. */
export interface ApplicationGatewayBackendHttpSettings extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: {
    readonly affinityCookieName?: string;
    readonly authenticationCertificates?: readonly SubResource[];
    readonly connectionDraining?: ApplicationGatewayConnectionDraining;
    readonly cookieBasedAffinity?: "Enabled" | "Disabled";
    readonly hostName?: string;
    readonly path?: string;
    readonly pickHostNameFromBackendAddress?: boolean;
    readonly port?: number;
    readonly probe?: SubResource;
    readonly probeEnabled?: boolean;
    readonly protocol?: "Http" | "Https";
    readonly provisioningState?: string;
    readonly requestTimeout?: number;
  };
  readonly type?: string;
}

/** Health of a backend server. */
export interface ApplicationGatewayBackendHealthServer {
  readonly address?: string;
  readonly health?: "Unknown" | "Up" | "Down" | "Partial" | "Draining";
  readonly ipConfiguration?: SubResource;
}

/** Backend health http settings. */
export interface ApplicationGatewayBackendHealthHttpSettings {
  readonly backendHttpSettings?: ApplicationGatewayBackendHttpSettings;
  readonly servers?: readonly ApplicationGatewayBackendHealthServer[];
}

/** Backend health pool. */
export interface ApplicationGatewayBackendHealthPool {
  readonly backendAddressPool?: ApplicationGatewayBackendAddressPool;
  readonly backendHttpSettingsCollection?: readonly ApplicationGatewayBackendHealthHttpSettings[];
}

/** Backend health of an application gateway. */
export interface ApplicationGatewayBackendHealth {
  readonly backendAddressPools?: readonly ApplicationGatewayBackendHealthPool[];
}

/** Frontend IP configuration of an application gateway. */
export interface ApplicationGatewayFrontendIPConfiguration extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: {
    readonly privateIPAddress?: string;
    readonly privateIPAllocationMethod?: "Static" | "Dynamic";
    readonly provisioningState?: string;
    readonly publicIPAddress?: SubResource;
    readonly subnet?: SubResource;
  };
  readonly type?: string;
}

/** Frontend port of an application gateway. */
export interface ApplicationGatewayFrontendPort extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: {
    readonly port?: number;
    readonly provisioningState?: string;
  };
  readonly type?: string;
}

/** IP configuration of an application gateway. */
export interface ApplicationGatewayIPConfiguration extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: {
    readonly provisioningState?: string;
    readonly subnet?: SubResource;
  };
  readonly type?: string;
}

/** Http listener of an application gateway. */
export interface ApplicationGatewayHttpListener extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: {
    readonly frontendIPConfiguration?: SubResource;
    readonly frontendPort?: SubResource;
    readonly hostName?: string;
    readonly protocol?: "Http" | "Https";
    readonly provisioningState?: string;
    readonly requireServerNameIndication?: boolean;
    readonly sslCertificate?: SubResource;
  };
  readonly type?: string;
}

/** Probe of an application gateway. */
export interface ApplicationGatewayProbe extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: {
    readonly host?: string;
    readonly interval?: number;
    readonly match?: ApplicationGatewayProbeHealthResponseMatch;
    readonly minServers?: number;
    readonly path?: string;
    readonly pickHostNameFromBackendHttpSettings?: boolean;
    readonly protocol?: "Http" | "Https";
    readonly provisioningState?: string;
    readonly timeout?: number;
    readonly unhealthyThreshold?: number;
  };
  readonly type?: string;
}

/** Probe health response match. */
export interface ApplicationGatewayProbeHealthResponseMatch {
  readonly body?: string;
  readonly statusCodes?: readonly string[];
}

/** Redirect configuration of an application gateway. */
export interface ApplicationGatewayRedirectConfiguration extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: {
    readonly includePath?: boolean;
    readonly includeQueryString?: boolean;
    readonly pathRules?: readonly SubResource[];
    readonly redirectType?: RedirectTypeEnum;
    readonly requestRoutingRules?: readonly SubResource[];
    readonly targetListener?: SubResource;
    readonly targetUrl?: string;
    readonly urlPathMaps?: readonly SubResource[];
  };
  readonly type?: string;
}

/** Request routing rule of an application gateway. */
export interface ApplicationGatewayRequestRoutingRule extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: {
    readonly backendAddressPool?: SubResource;
    readonly backendHttpSettings?: SubResource;
    readonly httpListener?: SubResource;
    readonly provisioningState?: string;
    readonly redirectConfiguration?: SubResource;
    readonly ruleType?: "Basic" | "PathBasedRouting";
    readonly urlPathMap?: SubResource;
  };
  readonly type?: string;
}

/** Ssl certificate of an application gateway. */
export interface ApplicationGatewaySslCertificate extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: {
    readonly data?: string;
    readonly password?: string;
    readonly provisioningState?: string;
    readonly publicCertData?: string;
  };
  readonly type?: string;
}

/** Url path map of an application gateway. */
export interface ApplicationGatewayUrlPathMap extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: {
    readonly defaultBackendAddressPool?: SubResource;
    readonly defaultBackendHttpSettings?: SubResource;
    readonly defaultRedirectConfiguration?: SubResource;
    readonly pathRules?: readonly ApplicationGatewayPathRule[];
    readonly provisioningState?: string;
  };
  readonly type?: string;
}

/** Path rule of a url path map. */
export interface ApplicationGatewayPathRule extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: {
    readonly backendAddressPool?: SubResource;
    readonly backendHttpSettings?: SubResource;
    readonly paths?: readonly string[];
    readonly provisioningState?: string;
    readonly redirectConfiguration?: SubResource;
  };
  readonly type?: string;
}

/** Response for the available Ssl options call. */
export interface ApplicationGatewayAvailableSslOptions extends Resource {
  readonly properties?: {
    readonly availableCipherSuites?: readonly CipherSuitesEnum[];
    readonly availableProtocols?: readonly ProtocolsEnum[];
    readonly defaultPolicy?: PolicyNameEnum;
    readonly predefinedPolicies?: readonly SubResource[];
  };
}

/** An Ssl predefined policy. */
export interface ApplicationGatewaySslPredefinedPolicy extends SubResource {
  readonly name?: string;
  readonly properties?: {
    readonly cipherSuites?: readonly CipherSuitesEnum[];
    readonly minProtocolVersion?: ProtocolsEnum;
  };
}

/** Response listing the Ssl predefined policies. */
export interface ApplicationGatewayAvailableSslPredefinedPolicies {
  readonly nextLink?: string;
  readonly value?: readonly ApplicationGatewaySslPredefinedPolicy[];
}

/** A web application firewall rule. */
export interface ApplicationGatewayFirewallRule {
  readonly description?: string;
  readonly ruleId: number;
}

/** A web application firewall rule group. */
export interface ApplicationGatewayFirewallRuleGroup {
  readonly description?: string;
  readonly ruleGroupName: string;
  readonly rules: readonly ApplicationGatewayFirewallRule[];
}

/** A web application firewall rule set. */
export interface ApplicationGatewayFirewallRuleSet extends Resource {
  readonly properties?: {
    readonly provisioningState?: string;
    readonly ruleGroups: readonly ApplicationGatewayFirewallRuleGroup[];
    readonly ruleSetType: string;
    readonly ruleSetVersion: string;
  };
}

/** Response listing the available web application firewall rule sets. */
export interface ApplicationGatewayAvailableWafRuleSetsResult {
  readonly value?: readonly ApplicationGatewayFirewallRuleSet[];
}

/** Constructor options for {@link ApplicationGatewayClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2017-06-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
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
  readonly signal?: AbortSignal;
}

/** Options of one generic request. */
export interface CallOptions extends RequestOptions {
  readonly path?: Readonly<Record<string, string | undefined>>;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: unknown;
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
const DEFAULT_API_VERSION = "2017-06-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    assertSafePathParam(key, value);
    return encodeURIComponent(value);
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
 * Typed client for the Azure Application Gateway management API.
 *
 * @example
 * const client = new ApplicationGatewayClient({ token: azureAccessToken });
 * const gateways = await client.call("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGateways", { path: { subscriptionId } });
 */
export class ApplicationGatewayClient {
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
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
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
      assertSafeQueryKey(key);
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute one OpenAPI operation described by a path template. */
  async call<T>(method: string, template: string, options: CallOptions = {}): Promise<T> {
    const path = fillPath(template, options.path ?? {});
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : serializeJsonBody(options.body);

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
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
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${path}`, this.token),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        if (error instanceof Error) {
          throw new Error(redactSecrets(error.message, this.token));
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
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
