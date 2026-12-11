/**
 * Zero-dependency TypeScript SDK for the Azure Application Gateway resource
 * provider (`Microsoft.Network/applicationGateways`, api-version 2019-08-01).
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;
export type QueryValue = string | number | boolean | null | undefined;
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";
export type ApplicationGatewayOperationalState = "Stopped" | "Starting" | "Running" | "Stopping";
export type ApplicationGatewaySkuName =
  | "Standard_Small"
  | "Standard_Medium"
  | "Standard_Large"
  | "WAF_Medium"
  | "WAF_Large"
  | "Standard_v2"
  | "WAF_v2";
export type ApplicationGatewayTier = "Standard" | "WAF" | "Standard_v2" | "WAF_v2";
export type ApplicationGatewayProtocol = "Http" | "Https";
export type ApplicationGatewayBackendHealthServerHealth = "Unknown" | "Up" | "Down" | "Partial" | "Draining";

export interface SubResource {
  readonly id?: string;
}

export interface ApplicationGatewaySku {
  readonly name?: ApplicationGatewaySkuName;
  readonly tier?: ApplicationGatewayTier;
  readonly capacity?: number;
}

export interface ApplicationGatewayPropertiesFormat {
  readonly provisioningState?: ProvisioningState;
  readonly operationalState?: ApplicationGatewayOperationalState;
  readonly resourceGuid?: string;
  readonly sku?: ApplicationGatewaySku;
  readonly sslCertificates?: readonly SubResource[];
  readonly frontendIPConfigurations?: readonly SubResource[];
  readonly frontendPorts?: readonly SubResource[];
  readonly gatewayIPConfigurations?: readonly SubResource[];
  readonly httpListeners?: readonly SubResource[];
  readonly backendAddressPools?: readonly SubResource[];
  readonly backendHttpSettingsCollection?: readonly SubResource[];
  readonly requestRoutingRules?: readonly SubResource[];
  readonly probes?: readonly SubResource[];
  readonly rewriteRuleSets?: readonly SubResource[];
  readonly urlPathMaps?: readonly SubResource[];
  readonly redirectConfigurations?: readonly SubResource[];
  readonly authenticationCertificates?: readonly SubResource[];
  readonly trustedRootCertificates?: readonly SubResource[];
  readonly customErrorConfigurations?: readonly SubResource[];
  readonly enableHttp2?: boolean;
  readonly enableFips?: boolean;
}

export interface ResourceIdentity {
  readonly type?: "SystemAssigned" | "UserAssigned" | "SystemAssigned, UserAssigned" | "None";
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly userAssignedIdentities?: Record<string, { readonly principalId?: string; readonly clientId?: string }>;
}

export interface ApplicationGateway {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly etag?: string;
  readonly tags?: Record<string, string>;
  readonly identity?: ResourceIdentity;
  readonly properties?: ApplicationGatewayPropertiesFormat;
  readonly sku?: ApplicationGatewaySku;
  readonly zones?: readonly string[];
}

export interface ApplicationGatewayListResult {
  readonly value?: readonly ApplicationGateway[];
  readonly nextLink?: string;
}

export interface TagsObject {
  readonly tags?: Record<string, string>;
}

export interface ApplicationGatewayBackendHealthServer {
  readonly address?: string;
  readonly health?: ApplicationGatewayBackendHealthServerHealth;
  readonly healthProbeLog?: string;
  readonly ipConfiguration?: SubResource;
}

export interface ApplicationGatewayBackendHealthHttpSettings {
  readonly backendHttpSettings?: SubResource;
  readonly servers?: readonly ApplicationGatewayBackendHealthServer[];
}

export interface ApplicationGatewayBackendHealthPool {
  readonly backendAddressPool?: SubResource;
  readonly backendHttpSettingsCollection?: readonly ApplicationGatewayBackendHealthHttpSettings[];
}

export interface ApplicationGatewayBackendHealth {
  readonly backendAddressPools?: readonly ApplicationGatewayBackendHealthPool[];
}

export interface ApplicationGatewayBackendHealthOnDemand {
  readonly backendAddressPool?: SubResource;
  readonly backendHealthHttpSettings?: ApplicationGatewayBackendHealthHttpSettings;
}

export interface ApplicationGatewayProbeHealthResponseMatch {
  readonly body?: string;
  readonly statusCodes?: readonly string[];
}

export interface ApplicationGatewayOnDemandProbe {
  readonly backendAddressPool?: SubResource;
  readonly backendHttpSettings?: SubResource;
  readonly host?: string;
  readonly path?: string;
  readonly protocol?: ApplicationGatewayProtocol;
  readonly timeout?: number;
  readonly pickHostNameFromBackendHttpSettings?: boolean;
  readonly match?: ApplicationGatewayProbeHealthResponseMatch;
}

export interface ApplicationGatewayAvailableSslOptionsPropertiesFormat {
  readonly defaultPolicy?: string;
  readonly availableProtocols?: readonly string[];
  readonly availableCipherSuites?: readonly string[];
  readonly predefinedPolicies?: readonly SubResource[];
}

export interface ApplicationGatewayAvailableSslOptions {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: ApplicationGatewayAvailableSslOptionsPropertiesFormat;
}

export interface ApplicationGatewaySslPredefinedPolicyPropertiesFormat {
  readonly cipherSuites?: readonly string[];
  readonly minProtocolVersion?: string;
}

export interface ApplicationGatewaySslPredefinedPolicy {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: ApplicationGatewaySslPredefinedPolicyPropertiesFormat;
}

export interface ApplicationGatewayAvailableSslPredefinedPolicies {
  readonly value?: readonly ApplicationGatewaySslPredefinedPolicy[];
  readonly nextLink?: string;
}

export interface ApplicationGatewayFirewallRule {
  readonly ruleId: number;
  readonly description?: string;
}

export interface ApplicationGatewayFirewallRuleGroup {
  readonly ruleGroupName: string;
  readonly description?: string;
  readonly rules: readonly ApplicationGatewayFirewallRule[];
}

export interface ApplicationGatewayFirewallRuleSet {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly properties?: {
    readonly provisioningState?: ProvisioningState;
    readonly ruleSetType?: string;
    readonly ruleSetVersion?: string;
    readonly ruleGroups?: readonly ApplicationGatewayFirewallRuleGroup[];
  };
}

export interface ApplicationGatewayAvailableWafRuleSetsResult {
  readonly value?: readonly ApplicationGatewayFirewallRuleSet[];
}

export interface ErrorDetails {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
  readonly innerError?: string;
  readonly details?: readonly ErrorDetails[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  baseUrl?: string;
  apiVersion?: string;
  accessToken?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  fetch?: FetchLike;
}

export interface RequestOptions {
  signal?: AbortSignal;
  /** Extra query parameters merged into the request. */
  query?: Record<string, QueryValue>;
}

export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

export interface AppGatewayParams extends ResourceGroupParams {
  applicationGatewayName: string;
}

export interface PredefinedPolicyParams extends SubscriptionParams {
  predefinedPolicyName: string;
}

export interface BackendHealthParams extends AppGatewayParams {
  expand?: string;
}

export interface BackendHealthOnDemandParams extends BackendHealthParams {
  probe: ApplicationGatewayOnDemandProbe;
}

export interface UpdateTagsParams extends AppGatewayParams {
  tags: Record<string, string>;
}

export interface CreateOrUpdateParams extends AppGatewayParams {
  body: ApplicationGateway;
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

const SUB = "/subscriptions/{subscriptionId}";
const NET = "/providers/Microsoft.Network";
const COLLECTION = `${SUB}/resourceGroups/{resourceGroupName}${NET}/applicationGateways`;
const GATEWAY = `${COLLECTION}/{applicationGatewayName}`;
const AVAILABLE = `${SUB}${NET}/applicationGatewayAvailable`;
const SSL_OPTIONS = `${AVAILABLE}SslOptions/default`;
const PREDEFINED = `${SSL_OPTIONS}/predefinedPolicies`;
const LIST_ALL = `${SUB}${NET}/applicationGateways`;

/** [method, path template, operation suffix] for 100% of the OpenAPI operations. */
const ROWS: readonly (readonly [string, string, string])[] = [
  ["GET", `${AVAILABLE}RequestHeaders`, "ListAvailableRequestHeaders"],
  ["GET", `${AVAILABLE}ResponseHeaders`, "ListAvailableResponseHeaders"],
  ["GET", `${AVAILABLE}ServerVariables`, "ListAvailableServerVariables"],
  ["GET", SSL_OPTIONS, "ListAvailableSslOptions"],
  ["GET", PREDEFINED, "ListAvailableSslPredefinedPolicies"],
  ["GET", `${PREDEFINED}/{predefinedPolicyName}`, "GetSslPredefinedPolicy"],
  ["GET", `${AVAILABLE}WafRuleSets`, "ListAvailableWafRuleSets"],
  ["GET", LIST_ALL, "ListAll"],
  ["GET", COLLECTION, "List"],
  ["DELETE", GATEWAY, "Delete"],
  ["GET", GATEWAY, "Get"],
  ["PATCH", GATEWAY, "UpdateTags"],
  ["PUT", GATEWAY, "CreateOrUpdate"],
  ["POST", `${GATEWAY}/backendhealth`, "BackendHealth"],
  ["POST", `${GATEWAY}/getBackendHealthOnDemand`, "BackendHealthOnDemand"],
  ["POST", `${GATEWAY}/start`, "Start"],
  ["POST", `${GATEWAY}/stop`, "Stop"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId: `ApplicationGateways_${operationId}`,
}));

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-08-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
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

/** Typed client for the Azure Application Gateway resource provider. */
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
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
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

  /**
   * Execute one endpoint by its OpenAPI path template, interpolating every
   * `{param}` from `params` and adding `api-version` (plus `$expand`).
   */
  call(method: string, template: string, params?: object, body?: unknown, options?: RequestOptions): Promise<unknown> {
    const bag = (params ?? {}) as Record<string, unknown>;
    const path = template.replace(/\{(\w+)\}/g, (_match: string, key: string) =>
      encodeSegment(String(bag[key] ?? ""), key)
    );
    const apiVersion = typeof bag.apiVersion === "string" ? bag.apiVersion : this.apiVersion;
    const expand = typeof bag.expand === "string" ? bag.expand : undefined;
    const query: Record<string, QueryValue> = {
      "api-version": apiVersion,
      $expand: expand,
      ...(options?.query ?? {}),
    };
    return this.request<unknown>(method, path, query, body, options ?? {});
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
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
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Typed convenience methods, one per OpenAPI operation. */
export interface OrchidClient {
  listAvailableRequestHeaders(p: SubscriptionParams, o?: RequestOptions): Promise<readonly string[]>;
  listAvailableResponseHeaders(p: SubscriptionParams, o?: RequestOptions): Promise<readonly string[]>;
  listAvailableServerVariables(p: SubscriptionParams, o?: RequestOptions): Promise<readonly string[]>;
  listAvailableSslOptions(p: SubscriptionParams, o?: RequestOptions): Promise<ApplicationGatewayAvailableSslOptions>;
  listAvailableSslPredefinedPolicies(
    p: SubscriptionParams,
    o?: RequestOptions
  ): Promise<ApplicationGatewayAvailableSslPredefinedPolicies>;
  getSslPredefinedPolicy(p: PredefinedPolicyParams, o?: RequestOptions): Promise<ApplicationGatewaySslPredefinedPolicy>;
  listAvailableWafRuleSets(
    p: SubscriptionParams,
    o?: RequestOptions
  ): Promise<ApplicationGatewayAvailableWafRuleSetsResult>;
  listAll(p: SubscriptionParams, o?: RequestOptions): Promise<ApplicationGatewayListResult>;
  list(p: ResourceGroupParams, o?: RequestOptions): Promise<ApplicationGatewayListResult>;
  get(p: AppGatewayParams, o?: RequestOptions): Promise<ApplicationGateway>;
  createOrUpdate(p: CreateOrUpdateParams, o?: RequestOptions): Promise<ApplicationGateway>;
  updateTags(p: UpdateTagsParams, o?: RequestOptions): Promise<ApplicationGateway>;
  delete(p: AppGatewayParams, o?: RequestOptions): Promise<void>;
  start(p: AppGatewayParams, o?: RequestOptions): Promise<void>;
  stop(p: AppGatewayParams, o?: RequestOptions): Promise<void>;
  backendHealth(p: BackendHealthParams, o?: RequestOptions): Promise<ApplicationGatewayBackendHealth>;
  backendHealthOnDemand(
    p: BackendHealthOnDemandParams,
    o?: RequestOptions
  ): Promise<ApplicationGatewayBackendHealthOnDemand>;
}

/** Request-body field (in the params object) per operation suffix. */
const BODY_FIELD: Readonly<Record<string, string>> = {
  CreateOrUpdate: "body",
  UpdateTags: "tags",
  BackendHealthOnDemand: "probe",
};

type OperationMethod = (this: OrchidClient, p: Record<string, unknown>, o?: RequestOptions) => Promise<unknown>;

const PROTO = OrchidClient.prototype as unknown as Record<string, OperationMethod>;

for (const [method, path, suffix] of ROWS) {
  const name = suffix.charAt(0).toLowerCase() + suffix.slice(1);
  PROTO[name] = function (p, o) {
    const field = BODY_FIELD[suffix];
    const body = field === undefined ? undefined : field === "tags" ? { tags: p.tags } : p[field];
    return this.call(method, path, p, body, o);
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
