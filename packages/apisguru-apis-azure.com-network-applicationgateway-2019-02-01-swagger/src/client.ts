/**
 * Zero-dependency TypeScript SDK for the Azure Network management plane's
 * Application Gateway API (`apisguru-apis-azure.com-network-applicationgateway-2019-02-01-swagger`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/getBackendHealthOnDemand",
    operationId: "ApplicationGateways_BackendHealthOnDemand",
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

/** Web-Standard fetch subset the SDK depends on. */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Health of a backend server as reported by the gateway. */
export type ApplicationGatewayBackendHealthServerHealth =
  | "Unknown"
  | "Up"
  | "Down"
  | "Partial"
  | "Draining";

/** Transport protocol accepted by an application gateway listener. */
export type ApplicationGatewayProtocol = "Http" | "Https";

/** Reference to another sub resource. */
export interface SubResource {
  readonly id?: string;
}

/** Common ARM resource representation. */
export interface Resource extends SubResource {
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** SKU of an application gateway. */
export interface ApplicationGatewaySku {
  readonly capacity?: number;
  readonly name?: string;
  readonly tier?: string;
}

/** Autoscale configuration of an application gateway. */
export interface ApplicationGatewayAutoscaleConfiguration {
  readonly maxCapacity?: number;
  readonly minCapacity: number;
}

/** Ssl policy of an application gateway. */
export interface ApplicationGatewaySslPolicy {
  readonly cipherSuites?: readonly string[];
  readonly disabledSslProtocols?: readonly string[];
  readonly minProtocolVersion?: string;
  readonly policyName?: string;
  readonly policyType?: "Predefined" | "Custom";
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
  readonly type?: string;
  readonly properties?: {
    readonly backendAddresses?: readonly ApplicationGatewayBackendAddress[];
    readonly provisioningState?: string;
  };
}

/** Backend http settings of an application gateway. */
export interface ApplicationGatewayBackendHttpSettings extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly affinityCookieName?: string;
    readonly connectionDraining?: { readonly drainTimeoutInSec?: number; readonly enabled?: boolean };
    readonly cookieBasedAffinity?: "Enabled" | "Disabled";
    readonly hostName?: string;
    readonly path?: string;
    readonly pickHostNameFromBackendAddress?: boolean;
    readonly port?: number;
    readonly probeEnabled?: boolean;
    readonly protocol?: ApplicationGatewayProtocol;
    readonly provisioningState?: string;
    readonly requestTimeout?: number;
  };
}

/** Frontend IP configuration of an application gateway. */
export interface ApplicationGatewayFrontendIPConfiguration extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly privateIPAddress?: string;
    readonly privateIPAllocationMethod?: "Static" | "Dynamic";
    readonly provisioningState?: string;
    readonly publicIPAddress?: SubResource;
    readonly subnet?: SubResource;
  };
}

/** Frontend port of an application gateway. */
export interface ApplicationGatewayFrontendPort extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: { readonly port?: number; readonly provisioningState?: string };
}

/** IP configuration of an application gateway. */
export interface ApplicationGatewayIPConfiguration extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: { readonly provisioningState?: string; readonly subnet?: SubResource };
}

/** Http listener of an application gateway. */
export interface ApplicationGatewayHttpListener extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly customErrorConfigurations?: readonly ApplicationGatewayCustomError[];
    readonly frontendIPConfiguration?: SubResource;
    readonly frontendPort?: SubResource;
    readonly hostName?: string;
    readonly protocol?: ApplicationGatewayProtocol;
    readonly provisioningState?: string;
    readonly requireServerNameIndication?: boolean;
    readonly sslCertificate?: SubResource;
  };
}

/** Custom error of an application gateway. */
export interface ApplicationGatewayCustomError {
  readonly customErrorPageUrl?: string;
  readonly statusCode?: "HttpStatus403" | "HttpStatus502";
}

/** Probe of the application gateway. */
export interface ApplicationGatewayProbe extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly host?: string;
    readonly interval?: number;
    readonly match?: ApplicationGatewayProbeHealthResponseMatch;
    readonly minServers?: number;
    readonly path?: string;
    readonly pickHostNameFromBackendHttpSettings?: boolean;
    readonly protocol?: ApplicationGatewayProtocol;
    readonly provisioningState?: string;
    readonly timeout?: number;
    readonly unhealthyThreshold?: number;
  };
}

/** Application gateway probe health response match. */
export interface ApplicationGatewayProbeHealthResponseMatch {
  readonly body?: string;
  readonly statusCodes?: readonly string[];
}

/** Request routing rule of an application gateway. */
export interface ApplicationGatewayRequestRoutingRule extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly backendAddressPool?: SubResource;
    readonly backendHttpSettings?: SubResource;
    readonly httpListener?: SubResource;
    readonly provisioningState?: string;
    readonly redirectConfiguration?: SubResource;
    readonly rewriteRuleSet?: SubResource;
    readonly ruleType?: "Basic" | "PathBasedRouting";
    readonly urlPathMap?: SubResource;
  };
}

/** Rewrite rule set of an application gateway. */
export interface ApplicationGatewayRewriteRuleSet extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: {
    readonly provisioningState?: string;
    readonly rewriteRules?: readonly ApplicationGatewayRewriteRule[];
  };
}

/** Rewrite rule of an application gateway. */
export interface ApplicationGatewayRewriteRule {
  readonly actionSet?: {
    readonly requestHeaderConfigurations?: readonly ApplicationGatewayHeaderConfiguration[];
    readonly responseHeaderConfigurations?: readonly ApplicationGatewayHeaderConfiguration[];
  };
  readonly conditions?: readonly ApplicationGatewayRewriteRuleCondition[];
  readonly name?: string;
  readonly ruleSequence?: number;
}

/** Header configuration of a rewrite action set. */
export interface ApplicationGatewayHeaderConfiguration {
  readonly headerName?: string;
  readonly headerValue?: string;
}

/** Condition of a rewrite rule. */
export interface ApplicationGatewayRewriteRuleCondition {
  readonly ignoreCase?: boolean;
  readonly negate?: boolean;
  readonly pattern?: string;
  readonly variable?: string;
}

/** SSL certificate of an application gateway. */
export interface ApplicationGatewaySslCertificate extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly data?: string;
    readonly keyVaultSecretId?: string;
    readonly password?: string;
    readonly provisioningState?: string;
    readonly publicCertData?: string;
  };
}

/** Trusted root certificate of an application gateway. */
export interface ApplicationGatewayTrustedRootCertificate extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly data?: string;
    readonly keyVaultSecretId?: string;
    readonly provisioningState?: string;
  };
}

/** URL path map of an application gateway. */
export interface ApplicationGatewayUrlPathMap extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly defaultBackendAddressPool?: SubResource;
    readonly defaultBackendHttpSettings?: SubResource;
    readonly defaultRedirectConfiguration?: SubResource;
    readonly defaultRewriteRuleSet?: SubResource;
    readonly pathRules?: readonly ApplicationGatewayPathRule[];
    readonly provisioningState?: string;
  };
}

/** Path rule of a URL path map. */
export interface ApplicationGatewayPathRule extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly backendAddressPool?: SubResource;
    readonly backendHttpSettings?: SubResource;
    readonly paths?: readonly string[];
    readonly provisioningState?: string;
    readonly redirectConfiguration?: SubResource;
    readonly rewriteRuleSet?: SubResource;
  };
}

/** Web application firewall configuration of an application gateway. */
export interface ApplicationGatewayWebApplicationFirewallConfiguration {
  readonly disabledRuleGroups?: readonly ApplicationGatewayFirewallDisabledRuleGroup[];
  readonly enabled: boolean;
  readonly exclusions?: readonly ApplicationGatewayFirewallExclusion[];
  readonly fileUploadLimitInMb?: number;
  readonly firewallMode: "Detection" | "Prevention";
  readonly maxRequestBodySize?: number;
  readonly maxRequestBodySizeInKb?: number;
  readonly requestBodyCheck?: boolean;
  readonly ruleSetType: string;
  readonly ruleSetVersion: string;
}

/** Allows to disable rules within a rule group. */
export interface ApplicationGatewayFirewallDisabledRuleGroup {
  readonly ruleGroupName: string;
  readonly rules?: readonly number[];
}

/** Exclusion entry of the WAF check. */
export interface ApplicationGatewayFirewallExclusion {
  readonly matchVariable: string;
  readonly selector: string;
  readonly selectorMatchOperator: string;
}

/** Properties of the application gateway. */
export interface ApplicationGatewayPropertiesFormat {
  readonly authenticationCertificates?: readonly SubResource[];
  readonly autoscaleConfiguration?: ApplicationGatewayAutoscaleConfiguration;
  readonly backendAddressPools?: readonly ApplicationGatewayBackendAddressPool[];
  readonly backendHttpSettingsCollection?: readonly ApplicationGatewayBackendHttpSettings[];
  readonly customErrorConfigurations?: readonly ApplicationGatewayCustomError[];
  readonly enableFips?: boolean;
  readonly enableHttp2?: boolean;
  readonly firewallPolicy?: SubResource;
  readonly frontendIPConfigurations?: readonly ApplicationGatewayFrontendIPConfiguration[];
  readonly frontendPorts?: readonly ApplicationGatewayFrontendPort[];
  readonly gatewayIPConfigurations?: readonly ApplicationGatewayIPConfiguration[];
  readonly httpListeners?: readonly ApplicationGatewayHttpListener[];
  readonly operationalState?: "Stopped" | "Starting" | "Running" | "Stopping";
  readonly probes?: readonly ApplicationGatewayProbe[];
  readonly provisioningState?: string;
  readonly redirectConfigurations?: readonly SubResource[];
  readonly requestRoutingRules?: readonly ApplicationGatewayRequestRoutingRule[];
  readonly resourceGuid?: string;
  readonly rewriteRuleSets?: readonly ApplicationGatewayRewriteRuleSet[];
  readonly sku?: ApplicationGatewaySku;
  readonly sslCertificates?: readonly ApplicationGatewaySslCertificate[];
  readonly sslPolicy?: ApplicationGatewaySslPolicy;
  readonly trustedRootCertificates?: readonly ApplicationGatewayTrustedRootCertificate[];
  readonly urlPathMaps?: readonly ApplicationGatewayUrlPathMap[];
  readonly webApplicationFirewallConfiguration?: ApplicationGatewayWebApplicationFirewallConfiguration;
}

/** Application gateway resource. */
export interface ApplicationGateway extends Resource {
  readonly etag?: string;
  readonly identity?: {
    readonly principalId?: string;
    readonly tenantId?: string;
    readonly type?: "SystemAssigned" | "UserAssigned" | "SystemAssigned, UserAssigned" | "None";
    readonly userAssignedIdentities?: Record<string, { readonly clientId?: string; readonly principalId?: string }>;
  };
  readonly properties?: ApplicationGatewayPropertiesFormat;
  readonly zones?: readonly string[];
}

/** Response for the ListApplicationGateways API service call. */
export interface ApplicationGatewayListResult {
  readonly nextLink?: string;
  readonly value?: readonly ApplicationGateway[];
}

/** Backend health server entry. */
export interface ApplicationGatewayBackendHealthServer {
  readonly address?: string;
  readonly health?: ApplicationGatewayBackendHealthServerHealth;
  readonly healthProbeLog?: string;
  readonly ipConfiguration?: SubResource;
}

/** Backend health http settings. */
export interface ApplicationGatewayBackendHealthHttpSettings {
  readonly backendHttpSettings?: ApplicationGatewayBackendHttpSettings;
  readonly servers?: readonly ApplicationGatewayBackendHealthServer[];
}

/** Backend health pool entry. */
export interface ApplicationGatewayBackendHealthPool {
  readonly backendAddressPool?: ApplicationGatewayBackendAddressPool;
  readonly backendHttpSettingsCollection?: readonly ApplicationGatewayBackendHealthHttpSettings[];
}

/** Response for the BackendHealth API service call. */
export interface ApplicationGatewayBackendHealth {
  readonly backendAddressPools?: readonly ApplicationGatewayBackendHealthPool[];
}

/** Result of an on-demand test probe. */
export interface ApplicationGatewayBackendHealthOnDemand {
  readonly backendAddressPool?: ApplicationGatewayBackendAddressPool;
  readonly backendHealthHttpSettings?: ApplicationGatewayBackendHealthHttpSettings;
}

/** Details of an on-demand test probe request. */
export interface ApplicationGatewayOnDemandProbe {
  readonly backendAddressPool?: SubResource;
  readonly backendHttpSettings?: SubResource;
  readonly host?: string;
  readonly match?: ApplicationGatewayProbeHealthResponseMatch;
  readonly path?: string;
  readonly pickHostNameFromBackendHttpSettings?: boolean;
  readonly protocol?: ApplicationGatewayProtocol;
  readonly timeout?: number;
}

/** Response for the ListAvailableSslOptions API service call. */
export interface ApplicationGatewayAvailableSslOptions extends Resource {
  readonly properties?: {
    readonly availableCipherSuites?: readonly string[];
    readonly availableProtocols?: readonly string[];
    readonly defaultPolicy?: string;
    readonly predefinedPolicies?: readonly SubResource[];
  };
}

/** An Ssl predefined policy. */
export interface ApplicationGatewaySslPredefinedPolicy extends SubResource {
  readonly name?: string;
  readonly properties?: {
    readonly cipherSuites?: readonly string[];
    readonly minProtocolVersion?: string;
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
  readonly ruleId?: number;
}

/** A web application firewall rule group. */
export interface ApplicationGatewayFirewallRuleGroup {
  readonly description?: string;
  readonly ruleGroupName?: string;
  readonly rules?: readonly ApplicationGatewayFirewallRule[];
}

/** A web application firewall rule set. */
export interface ApplicationGatewayFirewallRuleSet extends Resource {
  readonly properties?: {
    readonly provisioningState?: string;
    readonly ruleGroups?: readonly ApplicationGatewayFirewallRuleGroup[];
    readonly ruleSetType?: string;
    readonly ruleSetVersion?: string;
  };
}

/** Response for the ListAvailableWafRuleSets API service call. */
export interface ApplicationGatewayAvailableWafRuleSetsResult {
  readonly value?: readonly ApplicationGatewayFirewallRuleSet[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root; defaults to the OpenAPI server. */
  baseUrl?: string;
  /** Default `api-version` query parameter. */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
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

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Options shared by every operation. */
export interface CommonParams {
  readonly apiVersion?: string;
}

/** Options addressing a subscription. */
export interface SubscriptionParams extends CommonParams {
  readonly subscriptionId: string;
}

/** Options addressing a resource group inside a subscription. */
export interface ResourceGroupParams extends SubscriptionParams {
  readonly resourceGroupName: string;
}

/** Options addressing one application gateway. */
export interface ApplicationGatewayParams extends ResourceGroupParams {
  readonly applicationGatewayName: string;
}

/** Options for `ApplicationGateways_GetSslPredefinedPolicy`. */
export interface SslPredefinedPolicyParams extends SubscriptionParams {
  readonly predefinedPolicyName: string;
}

/** Options for `ApplicationGateways_UpdateTags`. */
export interface UpdateTagsParams extends ApplicationGatewayParams {
  readonly body: TagsObject;
}

/** Options for `ApplicationGateways_CreateOrUpdate`. */
export interface CreateOrUpdateParams extends ApplicationGatewayParams {
  readonly body: ApplicationGateway;
}

/** Options for `ApplicationGateways_BackendHealth`. */
export interface BackendHealthParams extends ApplicationGatewayParams {
  readonly expand?: string;
}

/** Options for `ApplicationGateways_BackendHealthOnDemand`. */
export interface BackendHealthOnDemandParams extends ApplicationGatewayParams {
  readonly expand?: string;
  readonly body: ApplicationGatewayOnDemandProbe;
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
const DEFAULT_API_VERSION = "2019-02-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const SUB_ROOT = "/subscriptions/{subscriptionId}/providers/Microsoft.Network";
const GW_ROOT = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (value.includes("..") || value.includes("/") || value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${label}`);
  }
  return encodeURIComponent(value);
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
 * Typed client for the Azure Application Gateway management plane.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const gateway = await client.get({ subscriptionId, resourceGroupName, applicationGatewayName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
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

  /** `GET .../applicationGatewayAvailableRequestHeaders` */
  async listAvailableRequestHeaders(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<readonly string[]> {
    return this.request<readonly string[]>(
      "GET",
      `${this.subPath(params)}/applicationGatewayAvailableRequestHeaders`,
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../applicationGatewayAvailableResponseHeaders` */
  async listAvailableResponseHeaders(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<readonly string[]> {
    return this.request<readonly string[]>(
      "GET",
      `${this.subPath(params)}/applicationGatewayAvailableResponseHeaders`,
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../applicationGatewayAvailableServerVariables` */
  async listAvailableServerVariables(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<readonly string[]> {
    return this.request<readonly string[]>(
      "GET",
      `${this.subPath(params)}/applicationGatewayAvailableServerVariables`,
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../applicationGatewayAvailableSslOptions/default` */
  async listAvailableSslOptions(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayAvailableSslOptions> {
    return this.request<ApplicationGatewayAvailableSslOptions>(
      "GET",
      `${this.subPath(params)}/applicationGatewayAvailableSslOptions/default`,
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../applicationGatewayAvailableSslOptions/default/predefinedPolicies` */
  async listAvailableSslPredefinedPolicies(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayAvailableSslPredefinedPolicies> {
    return this.request<ApplicationGatewayAvailableSslPredefinedPolicies>(
      "GET",
      `${this.subPath(params)}/applicationGatewayAvailableSslOptions/default/predefinedPolicies`,
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../applicationGatewayAvailableSslOptions/default/predefinedPolicies/{predefinedPolicyName}` */
  async getSslPredefinedPolicy(
    params: SslPredefinedPolicyParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewaySslPredefinedPolicy> {
    const path =
      `${this.subPath(params)}/applicationGatewayAvailableSslOptions/default/predefinedPolicies/` +
      encodeSegment(params.predefinedPolicyName, "predefinedPolicyName");
    return this.request<ApplicationGatewaySslPredefinedPolicy>(
      "GET",
      path,
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../applicationGatewayAvailableWafRuleSets` */
  async listAvailableWafRuleSets(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayAvailableWafRuleSetsResult> {
    return this.request<ApplicationGatewayAvailableWafRuleSetsResult>(
      "GET",
      `${this.subPath(params)}/applicationGatewayAvailableWafRuleSets`,
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../applicationGateways` (subscription scope) */
  async listAll(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayListResult> {
    return this.request<ApplicationGatewayListResult>(
      "GET",
      `${this.subPath(params)}/applicationGateways`,
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../applicationGateways` */
  async list(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayListResult> {
    return this.request<ApplicationGatewayListResult>(
      "GET",
      this.groupPath(params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `DELETE .../applicationGateways/{applicationGatewayName}` */
  async delete(params: ApplicationGatewayParams, options: RequestOptions = {}): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.gatewayPath(params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../applicationGateways/{applicationGatewayName}` */
  async get(
    params: ApplicationGatewayParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGateway> {
    return this.request<ApplicationGateway>(
      "GET",
      this.gatewayPath(params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `PATCH .../applicationGateways/{applicationGatewayName}` */
  async updateTags(
    params: UpdateTagsParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGateway> {
    return this.request<ApplicationGateway>(
      "PATCH",
      this.gatewayPath(params),
      this.versionQuery(params),
      params.body,
      options
    );
  }

  /** `PUT .../applicationGateways/{applicationGatewayName}` */
  async createOrUpdate(
    params: CreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGateway> {
    return this.request<ApplicationGateway>(
      "PUT",
      this.gatewayPath(params),
      this.versionQuery(params),
      params.body,
      options
    );
  }

  /** `POST .../applicationGateways/{applicationGatewayName}/backendhealth` */
  async backendHealth(
    params: BackendHealthParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayBackendHealth | undefined> {
    return this.request<ApplicationGatewayBackendHealth | undefined>(
      "POST",
      `${this.gatewayPath(params)}/backendhealth`,
      { ...this.versionQuery(params), $expand: params.expand },
      undefined,
      options
    );
  }

  /** `POST .../applicationGateways/{applicationGatewayName}/getBackendHealthOnDemand` */
  async backendHealthOnDemand(
    params: BackendHealthOnDemandParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayBackendHealthOnDemand | undefined> {
    return this.request<ApplicationGatewayBackendHealthOnDemand | undefined>(
      "POST",
      `${this.gatewayPath(params)}/getBackendHealthOnDemand`,
      { ...this.versionQuery(params), $expand: params.expand },
      params.body,
      options
    );
  }

  /** `POST .../applicationGateways/{applicationGatewayName}/start` */
  async start(params: ApplicationGatewayParams, options: RequestOptions = {}): Promise<undefined> {
    return this.request<undefined>(
      "POST",
      `${this.gatewayPath(params)}/start`,
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `POST .../applicationGateways/{applicationGatewayName}/stop` */
  async stop(params: ApplicationGatewayParams, options: RequestOptions = {}): Promise<undefined> {
    return this.request<undefined>(
      "POST",
      `${this.gatewayPath(params)}/stop`,
      this.versionQuery(params),
      undefined,
      options
    );
  }

  private versionQuery(params: CommonParams): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? this.apiVersion };
  }

  private subPath(params: SubscriptionParams): string {
    return `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Network`;
  }

  private groupPath(params: ResourceGroupParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Network/applicationGateways"
    );
  }

  private gatewayPath(params: ApplicationGatewayParams): string {
    return `${this.groupPath(params)}/${encodeSegment(params.applicationGatewayName, "applicationGatewayName")}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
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
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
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

/** Path templates of the operations, keyed by operation id. */
export const OPERATION_PATHS: Readonly<Record<string, string>> = {
  ApplicationGateways_ListAvailableRequestHeaders: `${SUB_ROOT}/applicationGatewayAvailableRequestHeaders`,
  ApplicationGateways_ListAvailableResponseHeaders: `${SUB_ROOT}/applicationGatewayAvailableResponseHeaders`,
  ApplicationGateways_ListAvailableServerVariables: `${SUB_ROOT}/applicationGatewayAvailableServerVariables`,
  ApplicationGateways_ListAvailableSslOptions: `${SUB_ROOT}/applicationGatewayAvailableSslOptions/default`,
  ApplicationGateways_ListAvailableSslPredefinedPolicies: `${SUB_ROOT}/applicationGatewayAvailableSslOptions/default/predefinedPolicies`,
  ApplicationGateways_GetSslPredefinedPolicy: `${SUB_ROOT}/applicationGatewayAvailableSslOptions/default/predefinedPolicies/{predefinedPolicyName}`,
  ApplicationGateways_ListAvailableWafRuleSets: `${SUB_ROOT}/applicationGatewayAvailableWafRuleSets`,
  ApplicationGateways_ListAll: `${SUB_ROOT}/applicationGateways`,
  ApplicationGateways_List: GW_ROOT,
  ApplicationGateways_Delete: `${GW_ROOT}/{applicationGatewayName}`,
  ApplicationGateways_Get: `${GW_ROOT}/{applicationGatewayName}`,
  ApplicationGateways_UpdateTags: `${GW_ROOT}/{applicationGatewayName}`,
  ApplicationGateways_CreateOrUpdate: `${GW_ROOT}/{applicationGatewayName}`,
  ApplicationGateways_BackendHealth: `${GW_ROOT}/{applicationGatewayName}/backendhealth`,
  ApplicationGateways_BackendHealthOnDemand: `${GW_ROOT}/{applicationGatewayName}/getBackendHealthOnDemand`,
  ApplicationGateways_Start: `${GW_ROOT}/{applicationGatewayName}/start`,
  ApplicationGateways_Stop: `${GW_ROOT}/{applicationGatewayName}/stop`,
};
