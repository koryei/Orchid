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
    super(redact(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const BASE_URL = "https://management.azure.com";
const API_VERSION = "2019-02-01";
const SUB = "/subscriptions/{subscriptionId}";
const NET = `${SUB}/providers/Microsoft.Network`;
const GW = `${SUB}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways`;
const RETRYABLE = new Set<number>([429, 502, 503, 504]);

/** Maximum accepted length of one path parameter. */
const MAX_SEGMENT = 512;
/** Maximum accepted length of one query value. */
const MAX_QUERY = 2048;
/** Maximum accepted nesting depth of a JSON request body. */
const MAX_DEPTH = 32;
/** Maximum accepted node count of a JSON request body. */
const MAX_NODES = 20000;

/** Keys that would rewrite an object's prototype chain. */
const FORBIDDEN_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);

const BEARER = /\bBearer\s+[^\s"',;]+/gi;

/** Strip bearer credentials from a message before it can reach a log. */
export function redact(message: string): string {
  return message.replace(BEARER, "Bearer [redacted]");
}

type Route = readonly [method: string, path: string, operationId: string];

const ROUTES: readonly Route[] = [
  ["GET", `${NET}/applicationGatewayAvailableRequestHeaders`, "ApplicationGateways_ListAvailableRequestHeaders"],
  ["GET", `${NET}/applicationGatewayAvailableResponseHeaders`, "ApplicationGateways_ListAvailableResponseHeaders"],
  ["GET", `${NET}/applicationGatewayAvailableServerVariables`, "ApplicationGateways_ListAvailableServerVariables"],
  ["GET", `${NET}/applicationGatewayAvailableSslOptions/default`, "ApplicationGateways_ListAvailableSslOptions"],
  ["GET", `${NET}/applicationGatewayAvailableSslOptions/default/predefinedPolicies`, "ApplicationGateways_ListAvailableSslPredefinedPolicies"],
  ["GET", `${NET}/applicationGatewayAvailableSslOptions/default/predefinedPolicies/{predefinedPolicyName}`, "ApplicationGateways_GetSslPredefinedPolicy"],
  ["GET", `${NET}/applicationGatewayAvailableWafRuleSets`, "ApplicationGateways_ListAvailableWafRuleSets"],
  ["GET", `${NET}/applicationGateways`, "ApplicationGateways_ListAll"],
  ["GET", GW, "ApplicationGateways_List"],
  ["DELETE", `${GW}/{applicationGatewayName}`, "ApplicationGateways_Delete"],
  ["GET", `${GW}/{applicationGatewayName}`, "ApplicationGateways_Get"],
  ["PATCH", `${GW}/{applicationGatewayName}`, "ApplicationGateways_UpdateTags"],
  ["PUT", `${GW}/{applicationGatewayName}`, "ApplicationGateways_CreateOrUpdate"],
  ["POST", `${GW}/{applicationGatewayName}/backendhealth`, "ApplicationGateways_BackendHealth"],
  ["POST", `${GW}/{applicationGatewayName}/getBackendHealthOnDemand`, "ApplicationGateways_BackendHealthOnDemand"],
  ["POST", `${GW}/{applicationGatewayName}/start`, "ApplicationGateways_Start"],
  ["POST", `${GW}/{applicationGatewayName}/stop`, "ApplicationGateways_Stop"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Path templates of the operations, keyed by operation id. */
export const OPERATION_PATHS: Readonly<Record<string, string>> = Object.fromEntries(
  ROUTES.map(([, path, operationId]) => [operationId, path])
);

/** Reject header values that could split the request into two messages. */
function clean(value: string, label: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in header value: ${label}`);
  }
  return value;
}

/** Reject header names that are not RFC 7230 tokens. */
function headerName(name: string): string {
  if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(name)) {
    throw new Error(`Invalid header name: ${name.slice(0, 32)}`);
  }
  return name;
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** True when a path segment tries to escape its position or smuggle a URL. */
function hostile(probe: string): boolean {
  return (
    probe.includes("..") ||
    probe.includes("/") ||
    probe.includes("\\") ||
    probe.includes("\u0000") ||
    /[\r\n]/.test(probe) ||
    FORBIDDEN_KEYS.has(probe.toLowerCase()) ||
    /^[a-z][a-z0-9+.-]*:/i.test(probe)
  );
}

/** Validate and percent-encode one path parameter. */
function seg(value: string, label: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (value.length > MAX_SEGMENT) {
    throw new Error(`Path parameter too long: ${label}`);
  }
  let probe = value;
  for (let round = 0; round < 3; round += 1) {
    if (hostile(probe)) {
      throw new Error(`Unsafe path parameter: ${label}`);
    }
    const decoded = safeDecode(probe);
    if (decoded === probe) {
      break;
    }
    probe = decoded;
  }
  return encodeURIComponent(value);
}

/** Validate the `api-version` query parameter. */
function version(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}(-preview)?$/.test(value)) {
    throw new Error("Invalid api-version parameter");
  }
  return value;
}

/** Validate one query value before it reaches the URL. */
function queryValue(key: string, value: QueryValue): string | undefined {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }
  const text = String(value);
  if (text.length > MAX_QUERY) {
    throw new Error(`Query parameter too long: ${key}`);
  }
  if (/[\r\n\u0000]/.test(text)) {
    throw new Error(`Invalid CRLF sequence in query parameter: ${key}`);
  }
  return text;
}

function walk(value: unknown, depth: number, budget: { nodes: number }): unknown {
  budget.nodes += 1;
  if (budget.nodes > MAX_NODES) {
    throw new Error("Request body exceeds the node limit");
  }
  if (depth > MAX_DEPTH) {
    throw new Error("Request body exceeds the nesting limit");
  }
  if (value === null || typeof value === "boolean" || typeof value === "number") {
    return value;
  }
  if (typeof value === "string") {
    if (value.includes("\u0000")) {
      throw new Error("Request body contains a NUL byte");
    }
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((entry) => walk(entry, depth + 1, budget));
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`Request body contains a forbidden key: ${key}`);
      }
      out[key] = walk(entry, depth + 1, budget);
    }
    return out;
  }
  return undefined;
}

/**
 * Deep-copy a request body, rejecting prototype-polluting keys and
 * pathological nesting so a hostile payload can never reach `JSON.stringify`.
 */
export function sanitizeBody(value: unknown): unknown {
  return walk(value, 0, { nodes: 0 });
}

function sub(p: SubscriptionParams): string {
  return `/subscriptions/${seg(p.subscriptionId, "subscriptionId")}/providers/Microsoft.Network`;
}

function group(p: ResourceGroupParams): string {
  return (
    `/subscriptions/${seg(p.subscriptionId, "subscriptionId")}` +
    `/resourceGroups/${seg(p.resourceGroupName, "resourceGroupName")}` +
    "/providers/Microsoft.Network/applicationGateways"
  );
}

function gateway(p: ApplicationGatewayParams): string {
  return `${group(p)}/${seg(p.applicationGatewayName, "applicationGatewayName")}`;
}

/** Abortable backoff; rejects as soon as `signal` aborts. */
function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted === true) {
    return Promise.reject(new Error("Request aborted by caller"));
  }
  return new Promise((resolve, reject) => {
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new Error("Request aborted by caller"));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function parse(text: string, ok: boolean): unknown {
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

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : "Request failed";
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
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.apiVersion = options.apiVersion ?? API_VERSION;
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
    const root = new URL(base);
    if (root.protocol !== "https:" && root.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${root.protocol}`);
    }
    if (root.username !== "" || root.password !== "") {
      throw new Error("Credentials in the base URL are not allowed");
    }
    if (!path.startsWith("/") || path.startsWith("//") || path.includes("..") || /^[a-z][a-z0-9+.-]*:/i.test(path)) {
      throw new Error("Invalid endpoint path");
    }
    if (/[\r\n\u0000]/.test(path)) {
      throw new Error("Invalid CRLF sequence in endpoint path");
    }
    const url = new URL(`${base}${path}`);
    if (url.origin !== root.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      const text = queryValue(key, value);
      if (text !== undefined) {
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /** `GET .../applicationGatewayAvailableRequestHeaders` */
  listAvailableRequestHeaders(p: SubscriptionParams, o?: RequestOptions): Promise<readonly string[]> {
    return this.call("GET", `${sub(p)}/applicationGatewayAvailableRequestHeaders`, this.q(p), undefined, o);
  }

  /** `GET .../applicationGatewayAvailableResponseHeaders` */
  listAvailableResponseHeaders(p: SubscriptionParams, o?: RequestOptions): Promise<readonly string[]> {
    return this.call("GET", `${sub(p)}/applicationGatewayAvailableResponseHeaders`, this.q(p), undefined, o);
  }

  /** `GET .../applicationGatewayAvailableServerVariables` */
  listAvailableServerVariables(p: SubscriptionParams, o?: RequestOptions): Promise<readonly string[]> {
    return this.call("GET", `${sub(p)}/applicationGatewayAvailableServerVariables`, this.q(p), undefined, o);
  }

  /** `GET .../applicationGatewayAvailableSslOptions/default` */
  listAvailableSslOptions(p: SubscriptionParams, o?: RequestOptions): Promise<ApplicationGatewayAvailableSslOptions> {
    return this.call("GET", `${sub(p)}/applicationGatewayAvailableSslOptions/default`, this.q(p), undefined, o);
  }

  /** `GET .../applicationGatewayAvailableSslOptions/default/predefinedPolicies` */
  listAvailableSslPredefinedPolicies(
    p: SubscriptionParams,
    o?: RequestOptions
  ): Promise<ApplicationGatewayAvailableSslPredefinedPolicies> {
    return this.call(
      "GET",
      `${sub(p)}/applicationGatewayAvailableSslOptions/default/predefinedPolicies`,
      this.q(p),
      undefined,
      o
    );
  }

  /** `GET .../applicationGatewayAvailableSslOptions/default/predefinedPolicies/{predefinedPolicyName}` */
  getSslPredefinedPolicy(
    p: SslPredefinedPolicyParams,
    o?: RequestOptions
  ): Promise<ApplicationGatewaySslPredefinedPolicy> {
    const path =
      `${sub(p)}/applicationGatewayAvailableSslOptions/default/predefinedPolicies/` +
      seg(p.predefinedPolicyName, "predefinedPolicyName");
    return this.call("GET", path, this.q(p), undefined, o);
  }

  /** `GET .../applicationGatewayAvailableWafRuleSets` */
  listAvailableWafRuleSets(
    p: SubscriptionParams,
    o?: RequestOptions
  ): Promise<ApplicationGatewayAvailableWafRuleSetsResult> {
    return this.call("GET", `${sub(p)}/applicationGatewayAvailableWafRuleSets`, this.q(p), undefined, o);
  }

  /** `GET .../applicationGateways` (subscription scope) */
  listAll(p: SubscriptionParams, o?: RequestOptions): Promise<ApplicationGatewayListResult> {
    return this.call("GET", `${sub(p)}/applicationGateways`, this.q(p), undefined, o);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../applicationGateways` */
  list(p: ResourceGroupParams, o?: RequestOptions): Promise<ApplicationGatewayListResult> {
    return this.call("GET", group(p), this.q(p), undefined, o);
  }

  /** `DELETE .../applicationGateways/{applicationGatewayName}` */
  delete(p: ApplicationGatewayParams, o?: RequestOptions): Promise<undefined> {
    return this.call("DELETE", gateway(p), this.q(p), undefined, o);
  }

  /** `GET .../applicationGateways/{applicationGatewayName}` */
  get(p: ApplicationGatewayParams, o?: RequestOptions): Promise<ApplicationGateway> {
    return this.call("GET", gateway(p), this.q(p), undefined, o);
  }

  /** `PATCH .../applicationGateways/{applicationGatewayName}` */
  updateTags(p: UpdateTagsParams, o?: RequestOptions): Promise<ApplicationGateway> {
    return this.call("PATCH", gateway(p), this.q(p), p.body, o);
  }

  /** `PUT .../applicationGateways/{applicationGatewayName}` */
  createOrUpdate(p: CreateOrUpdateParams, o?: RequestOptions): Promise<ApplicationGateway> {
    return this.call("PUT", gateway(p), this.q(p), p.body, o);
  }

  /** `POST .../applicationGateways/{applicationGatewayName}/backendhealth` */
  backendHealth(
    p: BackendHealthParams,
    o?: RequestOptions
  ): Promise<ApplicationGatewayBackendHealth | undefined> {
    return this.call(
      "POST",
      `${gateway(p)}/backendhealth`,
      { ...this.q(p), $expand: p.expand },
      undefined,
      o
    );
  }

  /** `POST .../applicationGateways/{applicationGatewayName}/getBackendHealthOnDemand` */
  backendHealthOnDemand(
    p: BackendHealthOnDemandParams,
    o?: RequestOptions
  ): Promise<ApplicationGatewayBackendHealthOnDemand | undefined> {
    return this.call(
      "POST",
      `${gateway(p)}/getBackendHealthOnDemand`,
      { ...this.q(p), $expand: p.expand },
      p.body,
      o
    );
  }

  /** `POST .../applicationGateways/{applicationGatewayName}/start` */
  start(p: ApplicationGatewayParams, o?: RequestOptions): Promise<undefined> {
    return this.call("POST", `${gateway(p)}/start`, this.q(p), undefined, o);
  }

  /** `POST .../applicationGateways/{applicationGatewayName}/stop` */
  stop(p: ApplicationGatewayParams, o?: RequestOptions): Promise<undefined> {
    return this.call("POST", `${gateway(p)}/stop`, this.q(p), undefined, o);
  }

  private q(p: CommonParams): Record<string, QueryValue> {
    return { "api-version": version(p.apiVersion ?? this.apiVersion) };
  }

  private headersFor(body: unknown): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      if (key.toLowerCase() === "authorization") {
        continue;
      }
      headers.set(headerName(key), clean(value, key));
    }
    headers.set("Accept", "application/json");
    if (this.accessToken !== undefined) {
      headers.set("Authorization", `Bearer ${clean(this.accessToken, "accessToken")}`);
    }
    if (body !== undefined) {
      headers.set("Content-Type", "application/json");
    }
    return headers;
  }

  private async call<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(sanitizeBody(body));
    for (let attempt = 0; ; attempt += 1) {
      if (options.signal?.aborted === true) {
        throw new Error("Request aborted by caller");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const relay = (): void => controller.abort();
      options.signal?.addEventListener("abort", relay, { once: true });
      try {
        const headers = this.headersFor(payload);
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const parsed = parse(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.delay(response, attempt), options.signal);
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1), options.signal);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", relay);
      }
    }
  }

  private delay(response: Response, attempt: number): number {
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
