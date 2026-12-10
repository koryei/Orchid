/**
 * Zero-dependency TypeScript SDK for the Azure Application Gateway service
 * (`apisguru-apis-azure.com-network-applicationgateway-2017-09-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SSL_OPTIONS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default";
const PREDEFINED_POLICIES_PATH = `${SSL_OPTIONS_PATH}/predefinedPolicies`;
const PREDEFINED_POLICY_PATH = `${PREDEFINED_POLICIES_PATH}/{predefinedPolicyName}`;
const WAF_RULE_SETS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableWafRuleSets";
const GATEWAYS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGateways";
const GROUP_GATEWAYS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways";
const GATEWAY_PATH = `${GROUP_GATEWAYS_PATH}/{applicationGatewayName}`;
const BACKEND_HEALTH_PATH = `${GATEWAY_PATH}/backendhealth`;
const START_PATH = `${GATEWAY_PATH}/start`;
const STOP_PATH = `${GATEWAY_PATH}/stop`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SSL_OPTIONS_PATH, operationId: "ApplicationGateways_ListAvailableSslOptions" },
  {
    method: "GET",
    path: PREDEFINED_POLICIES_PATH,
    operationId: "ApplicationGateways_ListAvailableSslPredefinedPolicies",
  },
  { method: "GET", path: PREDEFINED_POLICY_PATH, operationId: "ApplicationGateways_GetSslPredefinedPolicy" },
  { method: "GET", path: WAF_RULE_SETS_PATH, operationId: "ApplicationGateways_ListAvailableWafRuleSets" },
  { method: "GET", path: GATEWAYS_PATH, operationId: "ApplicationGateways_ListAll" },
  { method: "GET", path: GROUP_GATEWAYS_PATH, operationId: "ApplicationGateways_List" },
  { method: "DELETE", path: GATEWAY_PATH, operationId: "ApplicationGateways_Delete" },
  { method: "GET", path: GATEWAY_PATH, operationId: "ApplicationGateways_Get" },
  { method: "PATCH", path: GATEWAY_PATH, operationId: "ApplicationGateways_UpdateTags" },
  { method: "PUT", path: GATEWAY_PATH, operationId: "ApplicationGateways_CreateOrUpdate" },
  { method: "POST", path: BACKEND_HEALTH_PATH, operationId: "ApplicationGateways_BackendHealth" },
  { method: "POST", path: START_PATH, operationId: "ApplicationGateways_Start" },
  { method: "POST", path: STOP_PATH, operationId: "ApplicationGateways_Stop" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Resource tags map. */
export type Tags = Record<string, string>;

/** Common Azure resource representation. */
export interface SubResource {
  readonly id?: string;
}

/** Common Azure resource representation with location, name, tags and type. */
export interface Resource extends SubResource {
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Tags;
  readonly type?: string;
}

/** Azure resource with an `etag` and a typed `properties` bag. */
export interface TrackedChildResource extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Ssl cipher suite enum. */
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

/** Ssl protocol enum. */
export type ProtocolsEnum = "TLSv1_0" | "TLSv1_1" | "TLSv1_2";

/** Ssl predefined policy name enum. */
export type PolicyNameEnum = "AppGwSslPolicy20150501" | "AppGwSslPolicy20170401" | "AppGwSslPolicy20170401S";

/** Redirect type enum. */
export type RedirectTypeEnum = "Permanent" | "Found" | "SeeOther" | "Temporary";

/** Ssl predefined policy. */
export interface ApplicationGatewaySslPredefinedPolicy extends SubResource {
  readonly name?: string;
  readonly properties?: {
    readonly cipherSuites?: readonly CipherSuitesEnum[];
    readonly minProtocolVersion?: ProtocolsEnum;
  };
}

/** Response of the Ssl predefined policies list call. */
export interface ApplicationGatewayAvailableSslPredefinedPolicies {
  readonly nextLink?: string;
  readonly value?: readonly ApplicationGatewaySslPredefinedPolicy[];
}

/** Properties of the available Ssl options resource. */
export interface ApplicationGatewayAvailableSslOptionsPropertiesFormat {
  readonly availableCipherSuites?: readonly CipherSuitesEnum[];
  readonly availableProtocols?: readonly ProtocolsEnum[];
  readonly defaultPolicy?: PolicyNameEnum;
  readonly predefinedPolicies?: readonly SubResource[];
}

/** Response of the available Ssl options call. */
export interface ApplicationGatewayAvailableSslOptions extends Resource {
  readonly properties?: ApplicationGatewayAvailableSslOptionsPropertiesFormat;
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

/** Properties of a web application firewall rule set. */
export interface ApplicationGatewayFirewallRuleSetPropertiesFormat {
  readonly provisioningState?: string;
  readonly ruleGroups: readonly ApplicationGatewayFirewallRuleGroup[];
  readonly ruleSetType: string;
  readonly ruleSetVersion: string;
}

/** A web application firewall rule set. */
export interface ApplicationGatewayFirewallRuleSet extends Resource {
  readonly properties?: ApplicationGatewayFirewallRuleSetPropertiesFormat;
}

/** Response of the available WAF rule sets call. */
export interface ApplicationGatewayAvailableWafRuleSetsResult {
  readonly value?: readonly ApplicationGatewayFirewallRuleSet[];
}

/** Sku of an application gateway. */
export interface ApplicationGatewaySku {
  readonly capacity?: number;
  readonly name?: "Standard_Small" | "Standard_Medium" | "Standard_Large" | "WAF_Medium" | "WAF_Large";
  readonly tier?: "Standard" | "WAF";
}

/** Ssl policy of an application gateway. */
export interface ApplicationGatewaySslPolicy {
  readonly cipherSuites?: readonly CipherSuitesEnum[];
  readonly disabledSslProtocols?: readonly ProtocolsEnum[];
  readonly minProtocolVersion?: ProtocolsEnum;
  readonly policyName?: PolicyNameEnum;
  readonly policyType?: "Predefined" | "Custom";
}

/** Web application firewall configuration of an application gateway. */
export interface ApplicationGatewayWebApplicationFirewallConfiguration {
  readonly disabledRuleGroups?: readonly {
    readonly ruleGroupName: string;
    readonly rules?: readonly number[];
  }[];
  readonly enabled: boolean;
  readonly firewallMode: "Detection" | "Prevention";
  readonly ruleSetType: string;
  readonly ruleSetVersion: string;
}

/** Properties of an application gateway. */
export interface ApplicationGatewayPropertiesFormat {
  readonly authenticationCertificates?: readonly TrackedChildResource[];
  readonly backendAddressPools?: readonly TrackedChildResource[];
  readonly backendHttpSettingsCollection?: readonly TrackedChildResource[];
  readonly frontendIPConfigurations?: readonly TrackedChildResource[];
  readonly frontendPorts?: readonly TrackedChildResource[];
  readonly gatewayIPConfigurations?: readonly TrackedChildResource[];
  readonly httpListeners?: readonly TrackedChildResource[];
  readonly operationalState?: "Stopped" | "Starting" | "Running" | "Stopping";
  readonly probes?: readonly TrackedChildResource[];
  readonly provisioningState?: string;
  readonly redirectConfigurations?: readonly TrackedChildResource[];
  readonly requestRoutingRules?: readonly TrackedChildResource[];
  readonly resourceGuid?: string;
  readonly sku?: ApplicationGatewaySku;
  readonly sslCertificates?: readonly TrackedChildResource[];
  readonly sslPolicy?: ApplicationGatewaySslPolicy;
  readonly urlPathMaps?: readonly TrackedChildResource[];
  readonly webApplicationFirewallConfiguration?: ApplicationGatewayWebApplicationFirewallConfiguration;
}

/** Application gateway resource. */
export interface ApplicationGateway extends Resource {
  readonly etag?: string;
  readonly properties?: ApplicationGatewayPropertiesFormat;
}

/** Response for the application gateway list calls. */
export interface ApplicationGatewayListResult {
  readonly nextLink?: string;
  readonly value?: readonly ApplicationGateway[];
}

/** Backend health of one server. */
export interface ApplicationGatewayBackendHealthServer {
  readonly address?: string;
  readonly health?: "Unknown" | "Up" | "Down" | "Partial" | "Draining";
  readonly ipConfiguration?: SubResource;
}

/** Backend health http settings. */
export interface ApplicationGatewayBackendHealthHttpSettings {
  readonly backendHttpSettings?: TrackedChildResource;
  readonly servers?: readonly ApplicationGatewayBackendHealthServer[];
}

/** Backend health pool. */
export interface ApplicationGatewayBackendHealthPool {
  readonly backendAddressPool?: TrackedChildResource;
  readonly backendHttpSettingsCollection?: readonly ApplicationGatewayBackendHealthHttpSettings[];
}

/** Response of the backend health call. */
export interface ApplicationGatewayBackendHealth {
  readonly backendAddressPools?: readonly ApplicationGatewayBackendHealthPool[];
}

/** Tags object accepted by PATCH operations. */
export interface TagsObject {
  readonly tags?: Tags;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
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
  signal?: AbortSignal;
}

/** Options accepted by subscription-wide operations. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by the predefined Ssl policy lookup. */
export interface PredefinedPolicyParams extends SubscriptionParams {
  predefinedPolicyName: string;
}

/** Options accepted by resource-group scoped list operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Options accepted by single application gateway operations. */
export interface ApplicationGatewayParams extends ResourceGroupParams {
  applicationGatewayName: string;
}

/** Options accepted by the backend health operation. */
export interface BackendHealthParams extends ApplicationGatewayParams {
  expand?: string;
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
const DEFAULT_API_VERSION = "2017-09-01";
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

/**
 * Typed client for the Azure Application Gateway service.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const gateways = await client.applicationGatewaysListAll({ subscriptionId: "sub" });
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

  /** `GET .../applicationGatewayAvailableSslOptions/default` — list available Ssl options. */
  async applicationGatewaysListAvailableSslOptions(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayAvailableSslOptions> {
    return this.request<ApplicationGatewayAvailableSslOptions>(
      "GET",
      this.subscriptionPath(params.subscriptionId, "/applicationGatewayAvailableSslOptions/default"),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../predefinedPolicies` — list all Ssl predefined policies. */
  async applicationGatewaysListAvailableSslPredefinedPolicies(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayAvailableSslPredefinedPolicies> {
    return this.request<ApplicationGatewayAvailableSslPredefinedPolicies>(
      "GET",
      this.subscriptionPath(
        params.subscriptionId,
        "/applicationGatewayAvailableSslOptions/default/predefinedPolicies"
      ),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../predefinedPolicies/{predefinedPolicyName}` — get one Ssl predefined policy. */
  async applicationGatewaysGetSslPredefinedPolicy(
    params: PredefinedPolicyParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewaySslPredefinedPolicy> {
    return this.request<ApplicationGatewaySslPredefinedPolicy>(
      "GET",
      this.subscriptionPath(
        params.subscriptionId,
        `/applicationGatewayAvailableSslOptions/default/predefinedPolicies/${encodeSegment(
          params.predefinedPolicyName,
          "predefinedPolicyName"
        )}`
      ),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../applicationGatewayAvailableWafRuleSets` — list available WAF rule sets. */
  async applicationGatewaysListAvailableWafRuleSets(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayAvailableWafRuleSetsResult> {
    return this.request<ApplicationGatewayAvailableWafRuleSetsResult>(
      "GET",
      this.subscriptionPath(params.subscriptionId, "/applicationGatewayAvailableWafRuleSets"),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGateways` — list all. */
  async applicationGatewaysListAll(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayListResult> {
    return this.request<ApplicationGatewayListResult>(
      "GET",
      this.subscriptionPath(params.subscriptionId, "/applicationGateways"),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../applicationGateways` — list in a group. */
  async applicationGatewaysList(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayListResult> {
    return this.request<ApplicationGatewayListResult>(
      "GET",
      this.groupPath(params.resourceGroupName, params.subscriptionId, ""),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../applicationGateways/{applicationGatewayName}` — get one gateway. */
  async applicationGatewaysGet(
    params: ApplicationGatewayParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGateway> {
    return this.request<ApplicationGateway>(
      "GET",
      this.gatewayPath(params, ""),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PUT .../applicationGateways/{applicationGatewayName}` — create or update a gateway. */
  async applicationGatewaysCreateOrUpdate(
    params: ApplicationGatewayParams,
    body: ApplicationGateway,
    options: RequestOptions = {}
  ): Promise<ApplicationGateway> {
    return this.request<ApplicationGateway>(
      "PUT",
      this.gatewayPath(params, ""),
      this.versionQuery(params.apiVersion),
      body,
      options
    );
  }

  /** `PATCH .../applicationGateways/{applicationGatewayName}` — update gateway tags. */
  async applicationGatewaysUpdateTags(
    params: ApplicationGatewayParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<ApplicationGateway> {
    return this.request<ApplicationGateway>(
      "PATCH",
      this.gatewayPath(params, ""),
      this.versionQuery(params.apiVersion),
      body,
      options
    );
  }

  /** `DELETE .../applicationGateways/{applicationGatewayName}` — delete a gateway. */
  async applicationGatewaysDelete(
    params: ApplicationGatewayParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.gatewayPath(params, ""),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `POST .../applicationGateways/{applicationGatewayName}/backendhealth` — backend health. */
  async applicationGatewaysBackendHealth(
    params: BackendHealthParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayBackendHealth> {
    return this.request<ApplicationGatewayBackendHealth>(
      "POST",
      this.gatewayPath(params, "/backendhealth"),
      { ...this.versionQuery(params.apiVersion), $expand: params.expand },
      undefined,
      options
    );
  }

  /** `POST .../applicationGateways/{applicationGatewayName}/start` — start a gateway. */
  async applicationGatewaysStart(
    params: ApplicationGatewayParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "POST",
      this.gatewayPath(params, "/start"),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `POST .../applicationGateways/{applicationGatewayName}/stop` — stop a gateway. */
  async applicationGatewaysStop(
    params: ApplicationGatewayParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "POST",
      this.gatewayPath(params, "/stop"),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  private versionQuery(apiVersion?: string): Record<string, QueryValue> {
    return { "api-version": apiVersion ?? this.apiVersion };
  }

  private subscriptionPath(subscriptionId: string, suffix: string): string {
    return `/subscriptions/${encodeSegment(subscriptionId, "subscriptionId")}/providers/Microsoft.Network${suffix}`;
  }

  private groupPath(resourceGroupName: string, subscriptionId: string, suffix: string): string {
    return (
      `/subscriptions/${encodeSegment(subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(resourceGroupName, "resourceGroupName")}` +
      `/providers/Microsoft.Network/applicationGateways${suffix}`
    );
  }

  private gatewayPath(params: ApplicationGatewayParams, suffix: string): string {
    return `${this.groupPath(params.resourceGroupName, params.subscriptionId, "")}/${encodeSegment(
      params.applicationGatewayName,
      "applicationGatewayName"
    )}${suffix}`;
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
