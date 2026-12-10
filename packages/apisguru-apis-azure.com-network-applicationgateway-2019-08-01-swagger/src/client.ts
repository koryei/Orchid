/**
 * Zero-dependency TypeScript SDK for the Azure Application Gateway resource
 * provider (`Microsoft.Network/applicationGateways`, api-version 2019-08-01).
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

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Current provisioning state of a resource. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** Operational state of an application gateway. */
export type ApplicationGatewayOperationalState = "Stopped" | "Starting" | "Running" | "Stopping";

/** Name of an application gateway SKU. */
export type ApplicationGatewaySkuName =
  | "Standard_Small"
  | "Standard_Medium"
  | "Standard_Large"
  | "WAF_Medium"
  | "WAF_Large"
  | "Standard_v2"
  | "WAF_v2";

/** Tier of an application gateway SKU. */
export type ApplicationGatewayTier = "Standard" | "WAF" | "Standard_v2" | "WAF_v2";

/** Transport protocol accepted by listeners, probes and settings. */
export type ApplicationGatewayProtocol = "Http" | "Https";

/** Health of one backend server. */
export type ApplicationGatewayBackendHealthServerHealth = "Unknown" | "Up" | "Down" | "Partial" | "Draining";

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** SKU of an application gateway. */
export interface ApplicationGatewaySku {
  readonly name?: ApplicationGatewaySkuName;
  readonly tier?: ApplicationGatewayTier;
  readonly capacity?: number;
}

/** Properties of the application gateway resource. */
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

/** Identity assigned to a resource. */
export interface ResourceIdentity {
  readonly type?: "SystemAssigned" | "UserAssigned" | "SystemAssigned, UserAssigned" | "None";
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly userAssignedIdentities?: Record<string, { readonly principalId?: string; readonly clientId?: string }>;
}

/** The Application Gateway resource. */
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

/** Result of listing application gateways. */
export interface ApplicationGatewayListResult {
  readonly value?: readonly ApplicationGateway[];
  readonly nextLink?: string;
}

/** Tags-only payload used by PATCH operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Health of one backend server. */
export interface ApplicationGatewayBackendHealthServer {
  readonly address?: string;
  readonly health?: ApplicationGatewayBackendHealthServerHealth;
  readonly healthProbeLog?: string;
  readonly ipConfiguration?: SubResource;
}

/** Backend health of one HTTP settings collection. */
export interface ApplicationGatewayBackendHealthHttpSettings {
  readonly backendHttpSettings?: SubResource;
  readonly servers?: readonly ApplicationGatewayBackendHealthServer[];
}

/** Backend health of one address pool. */
export interface ApplicationGatewayBackendHealthPool {
  readonly backendAddressPool?: SubResource;
  readonly backendHttpSettingsCollection?: readonly ApplicationGatewayBackendHealthHttpSettings[];
}

/** Response of the backend health operation. */
export interface ApplicationGatewayBackendHealth {
  readonly backendAddressPools?: readonly ApplicationGatewayBackendHealthPool[];
}

/** Response of the on-demand backend health operation. */
export interface ApplicationGatewayBackendHealthOnDemand {
  readonly backendAddressPool?: SubResource;
  readonly backendHealthHttpSettings?: ApplicationGatewayBackendHealthHttpSettings;
}

/** Health response match configuration of an on-demand probe. */
export interface ApplicationGatewayProbeHealthResponseMatch {
  readonly body?: string;
  readonly statusCodes?: readonly string[];
}

/** On-demand test probe request body. */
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

/** Properties of the available SSL options. */
export interface ApplicationGatewayAvailableSslOptionsPropertiesFormat {
  readonly defaultPolicy?: string;
  readonly availableProtocols?: readonly string[];
  readonly availableCipherSuites?: readonly string[];
  readonly predefinedPolicies?: readonly SubResource[];
}

/** Response of the available SSL options operation. */
export interface ApplicationGatewayAvailableSslOptions {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: ApplicationGatewayAvailableSslOptionsPropertiesFormat;
}

/** Properties of a predefined SSL policy. */
export interface ApplicationGatewaySslPredefinedPolicyPropertiesFormat {
  readonly cipherSuites?: readonly string[];
  readonly minProtocolVersion?: string;
}

/** One predefined SSL policy. */
export interface ApplicationGatewaySslPredefinedPolicy {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: ApplicationGatewaySslPredefinedPolicyPropertiesFormat;
}

/** Paged list of predefined SSL policies. */
export interface ApplicationGatewayAvailableSslPredefinedPolicies {
  readonly value?: readonly ApplicationGatewaySslPredefinedPolicy[];
  readonly nextLink?: string;
}

/** One web application firewall rule. */
export interface ApplicationGatewayFirewallRule {
  readonly ruleId: number;
  readonly description?: string;
}

/** Group of web application firewall rules. */
export interface ApplicationGatewayFirewallRuleGroup {
  readonly ruleGroupName: string;
  readonly description?: string;
  readonly rules: readonly ApplicationGatewayFirewallRule[];
}

/** One web application firewall rule set. */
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

/** Response of the available WAF rule sets operation. */
export interface ApplicationGatewayAvailableWafRuleSetsResult {
  readonly value?: readonly ApplicationGatewayFirewallRuleSet[];
}

/** Common error details. */
export interface ErrorDetails {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error envelope returned by ARM. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
  readonly innerError?: string;
  readonly details?: readonly ErrorDetails[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to `2019-08-01`). */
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

/** Scope identifying an Azure subscription. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Scope identifying a resource group inside a subscription. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Scope identifying a single application gateway. */
export interface AppGatewayParams extends ResourceGroupParams {
  applicationGatewayName: string;
}

/** Parameters of the predefined SSL policy lookup. */
export interface PredefinedPolicyParams extends SubscriptionParams {
  predefinedPolicyName: string;
}

/** Parameters of the backend health operation. */
export interface BackendHealthParams extends AppGatewayParams {
  expand?: string;
}

/** Parameters of the on-demand backend health operation. */
export interface BackendHealthOnDemandParams extends BackendHealthParams {
  probe: ApplicationGatewayOnDemandProbe;
}

/** Parameters of the tag update operation. */
export interface UpdateTagsParams extends AppGatewayParams {
  tags: Record<string, string>;
}

/** Parameters of the create-or-update operation. */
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

/**
 * Typed client for the Azure Application Gateway resource provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const gateways = await client.listAll({ subscriptionId: "sub" });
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

  /** `GET .../applicationGatewayAvailableRequestHeaders` — list available request headers. */
  async listAvailableRequestHeaders(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<readonly string[]> {
    return this.request<readonly string[]>(
      "GET",
      this.subscriptionPath(params, "/applicationGatewayAvailableRequestHeaders"),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../applicationGatewayAvailableResponseHeaders` — list available response headers. */
  async listAvailableResponseHeaders(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<readonly string[]> {
    return this.request<readonly string[]>(
      "GET",
      this.subscriptionPath(params, "/applicationGatewayAvailableResponseHeaders"),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../applicationGatewayAvailableServerVariables` — list available server variables. */
  async listAvailableServerVariables(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<readonly string[]> {
    return this.request<readonly string[]>(
      "GET",
      this.subscriptionPath(params, "/applicationGatewayAvailableServerVariables"),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../applicationGatewayAvailableSslOptions/default` — available SSL options. */
  async listAvailableSslOptions(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayAvailableSslOptions> {
    return this.request<ApplicationGatewayAvailableSslOptions>(
      "GET",
      this.subscriptionPath(params, "/applicationGatewayAvailableSslOptions/default"),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../predefinedPolicies` — all predefined SSL policies. */
  async listAvailableSslPredefinedPolicies(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayAvailableSslPredefinedPolicies> {
    return this.request<ApplicationGatewayAvailableSslPredefinedPolicies>(
      "GET",
      this.subscriptionPath(params, "/applicationGatewayAvailableSslOptions/default/predefinedPolicies"),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../predefinedPolicies/{predefinedPolicyName}` — one predefined SSL policy. */
  async getSslPredefinedPolicy(
    params: PredefinedPolicyParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewaySslPredefinedPolicy> {
    const path =
      this.subscriptionPath(params, "/applicationGatewayAvailableSslOptions/default/predefinedPolicies") +
      `/${encodeSegment(params.predefinedPolicyName, "predefinedPolicyName")}`;
    return this.request<ApplicationGatewaySslPredefinedPolicy>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../applicationGatewayAvailableWafRuleSets` — available WAF rule sets. */
  async listAvailableWafRuleSets(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayAvailableWafRuleSetsResult> {
    return this.request<ApplicationGatewayAvailableWafRuleSetsResult>(
      "GET",
      this.subscriptionPath(params, "/applicationGatewayAvailableWafRuleSets"),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../applicationGateways` (subscription scope) — all gateways in the subscription. */
  async listAll(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayListResult> {
    return this.request<ApplicationGatewayListResult>(
      "GET",
      this.subscriptionPath(params, "/applicationGateways"),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../applicationGateways` — gateways in a group. */
  async list(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayListResult> {
    return this.request<ApplicationGatewayListResult>(
      "GET",
      this.gatewayCollectionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../applicationGateways/{applicationGatewayName}` — one gateway. */
  async get(params: AppGatewayParams, options: RequestOptions = {}): Promise<ApplicationGateway> {
    return this.request<ApplicationGateway>(
      "GET",
      this.gatewayPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../applicationGateways/{applicationGatewayName}` — create or update. */
  async createOrUpdate(
    params: CreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGateway> {
    return this.request<ApplicationGateway>(
      "PUT",
      this.gatewayPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PATCH .../applicationGateways/{applicationGatewayName}` — update tags. */
  async updateTags(
    params: UpdateTagsParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGateway> {
    return this.request<ApplicationGateway>(
      "PATCH",
      this.gatewayPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      { tags: params.tags },
      options
    );
  }

  /** `DELETE .../applicationGateways/{applicationGatewayName}` — delete. */
  async delete(params: AppGatewayParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.gatewayPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../applicationGateways/{applicationGatewayName}/start` — start. */
  async start(params: AppGatewayParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "POST",
      `${this.gatewayPath(params)}/start`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../applicationGateways/{applicationGatewayName}/stop` — stop. */
  async stop(params: AppGatewayParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "POST",
      `${this.gatewayPath(params)}/stop`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../applicationGateways/{applicationGatewayName}/backendhealth` — backend health. */
  async backendHealth(
    params: BackendHealthParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayBackendHealth> {
    return this.request<ApplicationGatewayBackendHealth>(
      "POST",
      `${this.gatewayPath(params)}/backendhealth`,
      { "api-version": params.apiVersion ?? this.apiVersion, $expand: params.expand },
      undefined,
      options
    );
  }

  /** `POST .../getBackendHealthOnDemand` — probe a pool/settings combination. */
  async backendHealthOnDemand(
    params: BackendHealthOnDemandParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayBackendHealthOnDemand> {
    return this.request<ApplicationGatewayBackendHealthOnDemand>(
      "POST",
      `${this.gatewayPath(params)}/getBackendHealthOnDemand`,
      { "api-version": params.apiVersion ?? this.apiVersion, $expand: params.expand },
      params.probe,
      options
    );
  }

  private subscriptionPath(params: SubscriptionParams, suffix: string): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/providers/Microsoft.Network${suffix}`
    );
  }

  private gatewayCollectionPath(params: ResourceGroupParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Network/applicationGateways"
    );
  }

  private gatewayPath(params: AppGatewayParams): string {
    return (
      this.gatewayCollectionPath(params) +
      `/${encodeSegment(params.applicationGatewayName, "applicationGatewayName")}`
    );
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
