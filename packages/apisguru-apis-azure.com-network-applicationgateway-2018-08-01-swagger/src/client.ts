/**
 * Zero-dependency TypeScript SDK for the Azure Network Application Gateway API
 * (`apisguru-apis-azure.com-network-applicationgateway-2018-08-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every URL, path parameter, header and body passes through the defensive
 * primitives in `./security` before it can reach the network.
 */

import {
  SingleFlightToken,
  assertSafeBaseUrl,
  assertSafePathParam,
  assertSafeQuery,
  assertSafeRequestPath,
  redactError,
  redactSecrets,
  sanitizeHeader,
  serializeBody,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION = "/subscriptions/{subscriptionId}";
const RG = `${SUBSCRIPTION}/resourceGroups/{resourceGroupName}`;
const GATEWAY = `${RG}/providers/Microsoft.Network/applicationGateways`;
const GATEWAY_NAME = `${GATEWAY}/{applicationGatewayName}`;
const SSL_OPTIONS = `${SUBSCRIPTION}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default`;
const WAF_RULE_SETS = `${SUBSCRIPTION}/providers/Microsoft.Network/applicationGatewayAvailableWafRuleSets`;
const ALL_GATEWAYS = `${SUBSCRIPTION}/providers/Microsoft.Network/applicationGateways`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SSL_OPTIONS, operationId: "ApplicationGateways_ListAvailableSslOptions" },
  {
    method: "GET",
    path: `${SSL_OPTIONS}/predefinedPolicies`,
    operationId: "ApplicationGateways_ListAvailableSslPredefinedPolicies",
  },
  {
    method: "GET",
    path: `${SSL_OPTIONS}/predefinedPolicies/{predefinedPolicyName}`,
    operationId: "ApplicationGateways_GetSslPredefinedPolicy",
  },
  { method: "GET", path: WAF_RULE_SETS, operationId: "ApplicationGateways_ListAvailableWafRuleSets" },
  { method: "GET", path: ALL_GATEWAYS, operationId: "ApplicationGateways_ListAll" },
  { method: "GET", path: GATEWAY, operationId: "ApplicationGateways_List" },
  { method: "DELETE", path: GATEWAY_NAME, operationId: "ApplicationGateways_Delete" },
  { method: "GET", path: GATEWAY_NAME, operationId: "ApplicationGateways_Get" },
  { method: "PATCH", path: GATEWAY_NAME, operationId: "ApplicationGateways_UpdateTags" },
  { method: "PUT", path: GATEWAY_NAME, operationId: "ApplicationGateways_CreateOrUpdate" },
  { method: "POST", path: `${GATEWAY_NAME}/backendhealth`, operationId: "ApplicationGateways_BackendHealth" },
  { method: "POST", path: `${GATEWAY_NAME}/start`, operationId: "ApplicationGateways_Start" },
  { method: "POST", path: `${GATEWAY_NAME}/stop`, operationId: "ApplicationGateways_Stop" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Common sub-resource shape used across the Azure resource model. */
export interface SubResource {
  readonly id?: string;
}

/** Common tracked-resource shape used across the Azure resource model. */
export interface Resource extends SubResource {
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
}

/** Child resource of an application gateway. */
export interface ApplicationGatewayChildResource extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly type?: string;
}

/** SKU of an application gateway. */
export interface ApplicationGatewaySku {
  readonly name?: string;
  readonly tier?: string;
  readonly capacity?: number;
}

/** Application Gateway Ssl policy. */
export interface ApplicationGatewaySslPolicy {
  readonly disabledSslProtocols?: readonly string[];
  readonly policyType?: string;
  readonly policyName?: string;
  readonly cipherSuites?: readonly string[];
  readonly minProtocolVersion?: string;
}

/** Application Gateway autoscale configuration. */
export interface ApplicationGatewayAutoscaleConfiguration {
  readonly minCapacity: number;
}

/** Custom error of an application gateway. */
export interface ApplicationGatewayCustomError {
  readonly statusCode?: string;
  readonly customErrorPageUrl?: string;
}

/** Authentication certificate of an application gateway. */
export interface ApplicationGatewayAuthenticationCertificate extends ApplicationGatewayChildResource {
  readonly properties?: { readonly data?: string; readonly provisioningState?: string };
}

/** IP configuration of an application gateway. */
export interface ApplicationGatewayIPConfiguration extends ApplicationGatewayChildResource {
  readonly properties?: { readonly subnet?: SubResource; readonly provisioningState?: string };
}

/** Frontend IP configuration of an application gateway. */
export interface ApplicationGatewayFrontendIPConfiguration extends ApplicationGatewayChildResource {
  readonly properties?: {
    readonly privateIPAddress?: string;
    readonly privateIPAllocationMethod?: string;
    readonly subnet?: SubResource;
    readonly publicIPAddress?: SubResource;
    readonly provisioningState?: string;
  };
}

/** Frontend port of an application gateway. */
export interface ApplicationGatewayFrontendPort extends ApplicationGatewayChildResource {
  readonly properties?: { readonly port?: number; readonly provisioningState?: string };
}

/** Backend address of an application gateway. */
export interface ApplicationGatewayBackendAddress {
  readonly fqdn?: string;
  readonly ipAddress?: string;
}

/** Backend address pool of an application gateway. */
export interface ApplicationGatewayBackendAddressPool extends ApplicationGatewayChildResource {
  readonly properties?: {
    readonly backendAddresses?: readonly ApplicationGatewayBackendAddress[];
    readonly provisioningState?: string;
  };
}

/** Backend HTTP settings of an application gateway. */
export interface ApplicationGatewayBackendHttpSettings extends ApplicationGatewayChildResource {
  readonly properties?: {
    readonly port?: number;
    readonly protocol?: string;
    readonly cookieBasedAffinity?: string;
    readonly requestTimeout?: number;
    readonly probeEnabled?: boolean;
    readonly path?: string;
    readonly hostName?: string;
    readonly affinityCookieName?: string;
    readonly pickHostNameFromBackendAddress?: boolean;
    readonly provisioningState?: string;
    readonly authenticationCertificates?: readonly SubResource[];
    readonly trustedRootCertificates?: readonly SubResource[];
    readonly probe?: SubResource;
    readonly connectionDraining?: { readonly enabled: boolean; readonly drainTimeoutInSec: number };
  };
}

/** HTTP listener of an application gateway. */
export interface ApplicationGatewayHttpListener extends ApplicationGatewayChildResource {
  readonly properties?: {
    readonly frontendIPConfiguration?: SubResource;
    readonly frontendPort?: SubResource;
    readonly protocol?: string;
    readonly hostName?: string;
    readonly sslCertificate?: SubResource;
    readonly requireServerNameIndication?: boolean;
    readonly provisioningState?: string;
    readonly customErrorConfigurations?: readonly ApplicationGatewayCustomError[];
  };
}

/** Request routing rule of an application gateway. */
export interface ApplicationGatewayRequestRoutingRule extends ApplicationGatewayChildResource {
  readonly properties?: {
    readonly ruleType?: string;
    readonly backendAddressPool?: SubResource;
    readonly backendHttpSettings?: SubResource;
    readonly httpListener?: SubResource;
    readonly urlPathMap?: SubResource;
    readonly redirectConfiguration?: SubResource;
    readonly provisioningState?: string;
  };
}

/** Probe of an application gateway. */
export interface ApplicationGatewayProbe extends ApplicationGatewayChildResource {
  readonly properties?: {
    readonly protocol?: string;
    readonly host?: string;
    readonly path?: string;
    readonly interval?: number;
    readonly timeout?: number;
    readonly unhealthyThreshold?: number;
    readonly pickHostNameFromBackendHttpSettings?: boolean;
    readonly minServers?: number;
    readonly provisioningState?: string;
    readonly match?: { readonly body?: string; readonly statusCodes?: readonly string[] };
  };
}

/** Path rule of a URL path map. */
export interface ApplicationGatewayPathRule extends ApplicationGatewayChildResource {
  readonly properties?: {
    readonly paths?: readonly string[];
    readonly backendAddressPool?: SubResource;
    readonly backendHttpSettings?: SubResource;
    readonly redirectConfiguration?: SubResource;
    readonly provisioningState?: string;
  };
}

/** URL path map of an application gateway. */
export interface ApplicationGatewayUrlPathMap extends ApplicationGatewayChildResource {
  readonly properties?: {
    readonly defaultBackendAddressPool?: SubResource;
    readonly defaultBackendHttpSettings?: SubResource;
    readonly defaultRedirectConfiguration?: SubResource;
    readonly pathRules?: readonly ApplicationGatewayPathRule[];
    readonly provisioningState?: string;
  };
}

/** Redirect configuration of an application gateway. */
export interface ApplicationGatewayRedirectConfiguration extends ApplicationGatewayChildResource {
  readonly properties?: {
    readonly redirectType?: string;
    readonly targetListener?: SubResource;
    readonly targetUrl?: string;
    readonly includePath?: boolean;
    readonly includeQueryString?: boolean;
    readonly requestRoutingRules?: readonly SubResource[];
    readonly urlPathMaps?: readonly SubResource[];
    readonly pathRules?: readonly SubResource[];
  };
}

/** SSL certificate of an application gateway. */
export interface ApplicationGatewaySslCertificate extends ApplicationGatewayChildResource {
  readonly properties?: {
    readonly data?: string;
    readonly password?: string;
    readonly publicCertData?: string;
    readonly provisioningState?: string;
  };
}

/** Trusted root certificate of an application gateway. */
export interface ApplicationGatewayTrustedRootCertificate extends ApplicationGatewayChildResource {
  readonly properties?: {
    readonly data?: string;
    readonly keyvaultSecretId?: string;
    readonly provisioningState?: string;
  };
}

/** Web application firewall configuration of an application gateway. */
export interface ApplicationGatewayWebApplicationFirewallConfiguration {
  readonly enabled: boolean;
  readonly firewallMode: string;
  readonly ruleSetType: string;
  readonly ruleSetVersion: string;
  readonly disabledRuleGroups?: readonly { readonly ruleGroupName: string; readonly rules?: readonly number[] }[];
  readonly requestBodyCheck?: boolean;
  readonly maxRequestBodySizeInKb?: number;
  readonly fileUploadLimitInMb?: number;
  readonly exclusions?: readonly {
    readonly matchVariable: string;
    readonly selectorMatchOperator: string;
    readonly selector: string;
  }[];
}

/** Properties of an application gateway. */
export interface ApplicationGatewayPropertiesFormat {
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
  readonly operationalState?: string;
  readonly sku?: ApplicationGatewaySku;
  readonly sslPolicy?: ApplicationGatewaySslPolicy;
  readonly autoscaleConfiguration?: ApplicationGatewayAutoscaleConfiguration;
  readonly gatewayIPConfigurations?: readonly ApplicationGatewayIPConfiguration[];
  readonly frontendIPConfigurations?: readonly ApplicationGatewayFrontendIPConfiguration[];
  readonly frontendPorts?: readonly ApplicationGatewayFrontendPort[];
  readonly backendAddressPools?: readonly ApplicationGatewayBackendAddressPool[];
  readonly backendHttpSettingsCollection?: readonly ApplicationGatewayBackendHttpSettings[];
  readonly httpListeners?: readonly ApplicationGatewayHttpListener[];
  readonly requestRoutingRules?: readonly ApplicationGatewayRequestRoutingRule[];
  readonly probes?: readonly ApplicationGatewayProbe[];
  readonly urlPathMaps?: readonly ApplicationGatewayUrlPathMap[];
  readonly redirectConfigurations?: readonly ApplicationGatewayRedirectConfiguration[];
  readonly sslCertificates?: readonly ApplicationGatewaySslCertificate[];
  readonly trustedRootCertificates?: readonly ApplicationGatewayTrustedRootCertificate[];
  readonly authenticationCertificates?: readonly ApplicationGatewayAuthenticationCertificate[];
  readonly customErrorConfigurations?: readonly ApplicationGatewayCustomError[];
  readonly webApplicationFirewallConfiguration?: ApplicationGatewayWebApplicationFirewallConfiguration;
  readonly enableHttp2?: boolean;
  readonly enableFips?: boolean;
}

/** Application gateway resource. */
export interface ApplicationGateway extends Resource {
  readonly etag?: string;
  readonly zones?: readonly string[];
  readonly properties?: ApplicationGatewayPropertiesFormat;
}

/** Response for the ListApplicationGateways API call. */
export interface ApplicationGatewayListResult {
  readonly value?: readonly ApplicationGateway[];
  readonly nextLink?: string;
}

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Response for the ApplicationGatewayAvailableSslOptions API call. */
export interface ApplicationGatewayAvailableSslOptions extends Resource {
  readonly properties?: {
    readonly defaultPolicy?: string;
    readonly availableProtocols?: readonly string[];
    readonly availableCipherSuites?: readonly string[];
    readonly predefinedPolicies?: readonly SubResource[];
  };
}

/** An SSL predefined policy. */
export interface ApplicationGatewaySslPredefinedPolicy extends SubResource {
  readonly name?: string;
  readonly properties?: { readonly cipherSuites?: readonly string[]; readonly minProtocolVersion?: string };
}

/** Response for the ListAvailableSslPredefinedPolicies API call. */
export interface ApplicationGatewayAvailableSslPredefinedPolicies {
  readonly value?: readonly ApplicationGatewaySslPredefinedPolicy[];
  readonly nextLink?: string;
}

/** A web application firewall rule. */
export interface ApplicationGatewayFirewallRule {
  readonly ruleId: number;
  readonly description?: string;
}

/** A web application firewall rule group. */
export interface ApplicationGatewayFirewallRuleGroup {
  readonly ruleGroupName: string;
  readonly description?: string;
  readonly rules: readonly ApplicationGatewayFirewallRule[];
}

/** A web application firewall rule set. */
export interface ApplicationGatewayFirewallRuleSet extends Resource {
  readonly properties?: {
    readonly provisioningState?: string;
    readonly ruleSetType?: string;
    readonly ruleSetVersion?: string;
    readonly ruleGroups?: readonly ApplicationGatewayFirewallRuleGroup[];
  };
}

/** Response for the ApplicationGatewayAvailableWafRuleSets API call. */
export interface ApplicationGatewayAvailableWafRuleSetsResult {
  readonly value?: readonly ApplicationGatewayFirewallRuleSet[];
}

/** Backend health server of an application gateway. */
export interface ApplicationGatewayBackendHealthServer {
  readonly address?: string;
  readonly health?: string;
  readonly ipConfiguration?: SubResource;
}

/** Backend health HTTP settings of an application gateway. */
export interface ApplicationGatewayBackendHealthHttpSettings {
  readonly backendHttpSettings?: ApplicationGatewayBackendHttpSettings;
  readonly servers?: readonly ApplicationGatewayBackendHealthServer[];
}

/** Backend health pool of an application gateway. */
export interface ApplicationGatewayBackendHealthPool {
  readonly backendAddressPool?: ApplicationGatewayBackendAddressPool;
  readonly backendHttpSettingsCollection?: readonly ApplicationGatewayBackendHealthHttpSettings[];
}

/** List of ApplicationGatewayBackendHealthPool resources. */
export interface ApplicationGatewayBackendHealth {
  readonly backendAddressPools?: readonly ApplicationGatewayBackendHealthPool[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure management API version (default `2018-08-01`). */
  apiVersion?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Bearer token, or an async provider refreshed with single-flight semantics. */
  token?: string | (() => Promise<string>);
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
    super(redactSecrets(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-08-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM = /\{([A-Za-z0-9_]+)\}/g;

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
 * Substitute `{name}` placeholders after validating each value.
 *
 * Values are percent-encoded, so a separator, `%2e%2e` or a CRLF payload can
 * never escape its path segment.
 */
function fillPath(template: string, params: Record<string, string>): string {
  assertSafeRequestPath(template);
  const filled = template.replace(PATH_PARAM, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(assertSafePathParam(key, value));
  });
  return assertSafeRequestPath(filled);
}

/**
 * Typed client for the Azure Network Application Gateway API.
 *
 * @example
 * const client = new OrchidClient();
 * const gateway = await client.getApplicationGateway("sub-id", "rg1", "appgw");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly tokenSource: SingleFlightToken | null;
  private readonly staticToken: string | null;
  private origin: string;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.origin = "";
    if (typeof options.token === "function") {
      this.tokenSource = new SingleFlightToken(options.token);
      this.staticToken = null;
    } else {
      this.tokenSource = null;
      this.staticToken = options.token ?? null;
    }
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * The path is validated against traversal payloads and the resulting URL is
   * pinned to the configured origin, so a parameter can never redirect the
   * request to an attacker-controlled host.
   */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    assertSafeRequestPath(path);
    const base = assertSafeBaseUrl(this.baseUrl);
    this.origin = base.origin;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${this.baseUrl}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== this.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.username.length > 0 || url.password.length > 0) {
      throw new Error("Credentials in request URL are not allowed");
    }
    assertSafeQuery(query ?? {});
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET` available SSL options for application gateway configuration. */
  async listAvailableSslOptions(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayAvailableSslOptions> {
    return (await this.request("GET", fillPath(SSL_OPTIONS, { subscriptionId }), {}, undefined, options)) as
      ApplicationGatewayAvailableSslOptions;
  }

  /** `GET` all SSL predefined policies. */
  async listAvailableSslPredefinedPolicies(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayAvailableSslPredefinedPolicies> {
    return (await this.request(
      "GET",
      fillPath(`${SSL_OPTIONS}/predefinedPolicies`, { subscriptionId }),
      {},
      undefined,
      options
    )) as ApplicationGatewayAvailableSslPredefinedPolicies;
  }

  /** `GET` one SSL predefined policy by name. */
  async getSslPredefinedPolicy(
    subscriptionId: string,
    predefinedPolicyName: string,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewaySslPredefinedPolicy> {
    return (await this.request(
      "GET",
      fillPath(`${SSL_OPTIONS}/predefinedPolicies/{predefinedPolicyName}`, { subscriptionId, predefinedPolicyName }),
      {},
      undefined,
      options
    )) as ApplicationGatewaySslPredefinedPolicy;
  }

  /** `GET` all available web application firewall rule sets. */
  async listAvailableWafRuleSets(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayAvailableWafRuleSetsResult> {
    return (await this.request("GET", fillPath(WAF_RULE_SETS, { subscriptionId }), {}, undefined, options)) as
      ApplicationGatewayAvailableWafRuleSetsResult;
  }

  /** `GET` all application gateways in a subscription. */
  async listAllApplicationGateways(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayListResult> {
    return (await this.request("GET", fillPath(ALL_GATEWAYS, { subscriptionId }), {}, undefined, options)) as
      ApplicationGatewayListResult;
  }

  /** `GET` all application gateways in a resource group. */
  async listApplicationGateways(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayListResult> {
    return (await this.request(
      "GET",
      fillPath(GATEWAY, { subscriptionId, resourceGroupName }),
      {},
      undefined,
      options
    )) as ApplicationGatewayListResult;
  }

  /** `GET` one application gateway. */
  async getApplicationGateway(
    subscriptionId: string,
    resourceGroupName: string,
    applicationGatewayName: string,
    options: RequestOptions = {}
  ): Promise<ApplicationGateway> {
    return (await this.request(
      "GET",
      fillPath(GATEWAY_NAME, { subscriptionId, resourceGroupName, applicationGatewayName }),
      {},
      undefined,
      options
    )) as ApplicationGateway;
  }

  /** `PUT` create or update an application gateway. */
  async createOrUpdateApplicationGateway(
    subscriptionId: string,
    resourceGroupName: string,
    applicationGatewayName: string,
    body: ApplicationGateway,
    options: RequestOptions = {}
  ): Promise<ApplicationGateway> {
    return (await this.request(
      "PUT",
      fillPath(GATEWAY_NAME, { subscriptionId, resourceGroupName, applicationGatewayName }),
      {},
      body,
      options
    )) as ApplicationGateway;
  }

  /** `PATCH` update the tags of an application gateway. */
  async updateApplicationGatewayTags(
    subscriptionId: string,
    resourceGroupName: string,
    applicationGatewayName: string,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<ApplicationGateway> {
    return (await this.request(
      "PATCH",
      fillPath(GATEWAY_NAME, { subscriptionId, resourceGroupName, applicationGatewayName }),
      {},
      body,
      options
    )) as ApplicationGateway;
  }

  /** `DELETE` an application gateway. */
  async deleteApplicationGateway(
    subscriptionId: string,
    resourceGroupName: string,
    applicationGatewayName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request(
      "DELETE",
      fillPath(GATEWAY_NAME, { subscriptionId, resourceGroupName, applicationGatewayName }),
      {},
      undefined,
      options
    );
  }

  /** `POST` query the backend health of an application gateway. */
  async backendHealth(
    subscriptionId: string,
    resourceGroupName: string,
    applicationGatewayName: string,
    expand?: string,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayBackendHealth> {
    return (await this.request(
      "POST",
      fillPath(`${GATEWAY_NAME}/backendhealth`, { subscriptionId, resourceGroupName, applicationGatewayName }),
      { $expand: expand },
      undefined,
      options
    )) as ApplicationGatewayBackendHealth;
  }

  /** `POST` start an application gateway. */
  async startApplicationGateway(
    subscriptionId: string,
    resourceGroupName: string,
    applicationGatewayName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request(
      "POST",
      fillPath(`${GATEWAY_NAME}/start`, { subscriptionId, resourceGroupName, applicationGatewayName }),
      {},
      undefined,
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
    await this.request(
      "POST",
      fillPath(`${GATEWAY_NAME}/stop`, { subscriptionId, resourceGroupName, applicationGatewayName }),
      {},
      undefined,
      options
    );
  }

  private async resolveToken(): Promise<string | null> {
    if (this.tokenSource !== null) {
      return this.tokenSource.current();
    }
    return this.staticToken;
  }

  private async request(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<unknown> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
    const payload = serializeBody(body);
    let token = await this.resolveToken();
    let refreshed = false;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [name, value] of Object.entries(this.headers)) {
          headers.set(name, sanitizeHeader(name, value));
        }
        if (token !== null && token.length > 0) {
          headers.set("Authorization", sanitizeHeader("Authorization", `Bearer ${token.replace(/[\r\n]/g, "")}`));
        }
        headers.set("Accept", "application/json");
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
          return parsed;
        }
        if (response.status === 401 && this.tokenSource !== null && !refreshed) {
          refreshed = true;
          token = await this.tokenSource.refreshIfStale(token ?? "");
          continue;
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
        lastError = redactError(error);
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw lastError;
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
