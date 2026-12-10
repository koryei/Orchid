/**
 * Zero-dependency TypeScript SDK for the Azure Front Door management API
 * (`apisguru-apis-azure.com-frontdoor-2020-01-01-swagger`).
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
    method: "POST",
    path: "/providers/Microsoft.Network/checkFrontDoorNameAvailability",
    operationId: "CheckFrontDoorNameAvailability",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/checkFrontDoorNameAvailability",
    operationId: "CheckFrontDoorNameAvailabilityWithSubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/frontDoors",
    operationId: "FrontDoors_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors",
    operationId: "FrontDoors_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}",
    operationId: "FrontDoors_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}",
    operationId: "FrontDoors_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}",
    operationId: "FrontDoors_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/frontendEndpoints",
    operationId: "FrontendEndpoints_ListByFrontDoor",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/frontendEndpoints/{frontendEndpointName}",
    operationId: "FrontendEndpoints_Get",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/frontendEndpoints/{frontendEndpointName}/disableHttps",
    operationId: "FrontendEndpoints_DisableHttps",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/frontendEndpoints/{frontendEndpointName}/enableHttps",
    operationId: "FrontendEndpoints_EnableHttps",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/purge",
    operationId: "Endpoints_PurgeContent",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/rulesEngines",
    operationId: "RulesEngines_ListByFrontDoor",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/rulesEngines/{rulesEngineName}",
    operationId: "RulesEngines_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/rulesEngines/{rulesEngineName}",
    operationId: "RulesEngines_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/rulesEngines/{rulesEngineName}",
    operationId: "RulesEngines_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/validateCustomDomain",
    operationId: "FrontDoors_ValidateCustomDomain",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Sub-resource reference used throughout the Front Door model. */
export interface SubResource {
  id?: string;
}

/** Common Azure resource envelope. */
export interface Resource extends SubResource {
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
}

/** Resource state of a Front Door or one of its sub-resources. */
export type ResourceState =
  | "Creating"
  | "Enabling"
  | "Enabled"
  | "Disabling"
  | "Disabled"
  | "Deleting";

/** Input of the name availability check. */
export interface CheckNameAvailabilityInput {
  name: string;
  type: "Microsoft.Network/frontDoors" | "Microsoft.Network/frontDoors/frontendEndpoints";
}

/** Output of the name availability check. */
export interface CheckNameAvailabilityOutput {
  readonly nameAvailability?: "Available" | "Unavailable";
  readonly reason?: string;
  readonly message?: string;
}

/** A front Door error response body. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** A single backend address of a backend pool. */
export interface Backend {
  address?: string;
  backendHostHeader?: string;
  enabledState?: "Enabled" | "Disabled";
  httpPort?: number;
  httpsPort?: number;
  location?: string;
  priority?: number;
  privateLinkId?: string;
  weight?: number;
}

/** Parameters shared by backend pool create and read models. */
export interface BackendPoolUpdateParameters {
  backends?: Backend[];
  healthProbeSettings?: SubResource;
  loadBalancingSettings?: SubResource;
}

/** Backend pool properties. */
export interface BackendPoolProperties extends BackendPoolUpdateParameters {
  resourceState?: ResourceState;
}

/** A backend pool is a collection of backends that can be routed to. */
export interface BackendPool extends SubResource {
  name?: string;
  readonly type?: string;
  properties?: BackendPoolProperties;
}

/** A page of backend pools. */
export interface BackendPoolListResult {
  readonly value?: BackendPool[];
  nextLink?: string;
}

/** Settings that apply to all backend pools. */
export interface BackendPoolsSettings {
  enforceCertificateNameCheck?: "Enabled" | "Disabled";
  sendRecvTimeoutSeconds?: number;
}

/** Caching settings for a caching-type route. */
export interface CacheConfiguration {
  dynamicCompression?: "Enabled" | "Disabled";
  queryParameterStripDirective?: "StripNone" | "StripAll";
}

/** Parameters required for enabling SSL with Front Door-managed certificates. */
export interface FrontDoorCertificateSourceParameters {
  certificateType?: "Dedicated";
}

/** The Key Vault containing the SSL certificate. */
export interface KeyVaultCertificateSourceParameters {
  secretName?: string;
  secretVersion?: string;
  vault?: SubResource;
}

/** Https settings for a frontend endpoint. */
export interface CustomHttpsConfiguration {
  certificateSource: "AzureKeyVault" | "FrontDoor";
  minimumTlsVersion: "1.0" | "1.2";
  protocolType: "ServerNameIndication";
  frontDoorCertificateSourceParameters?: FrontDoorCertificateSourceParameters;
  keyVaultCertificateSourceParameters?: KeyVaultCertificateSourceParameters;
}

/** Frontend endpoint update model. */
export interface FrontendEndpointUpdateParameters {
  hostName?: string;
  sessionAffinityEnabledState?: "Enabled" | "Disabled";
  sessionAffinityTtlSeconds?: number;
  webApplicationFirewallPolicyLink?: SubResource;
}

/** Frontend endpoint read model properties. */
export interface FrontendEndpointProperties extends FrontendEndpointUpdateParameters {
  readonly customHttpsConfiguration?: CustomHttpsConfiguration;
  readonly customHttpsProvisioningState?: "Enabling" | "Enabled" | "Disabling" | "Disabled" | "Failed";
  readonly customHttpsProvisioningSubstate?: string;
  readonly resourceState?: ResourceState;
}

/** A frontend endpoint used for routing. */
export interface FrontendEndpoint extends SubResource {
  name?: string;
  readonly type?: string;
  properties?: FrontendEndpointProperties;
}

/** A page of frontend endpoints. */
export interface FrontendEndpointsListResult {
  readonly value?: FrontendEndpoint[];
  nextLink?: string;
}

/** Health probe settings update model. */
export interface HealthProbeSettingsUpdateParameters {
  enabledState?: "Enabled" | "Disabled";
  healthProbeMethod?: "GET" | "HEAD";
  intervalInSeconds?: number;
  path?: string;
  protocol?: "Http" | "Https";
}

/** Health probe settings read model properties. */
export interface HealthProbeSettingsProperties extends HealthProbeSettingsUpdateParameters {
  readonly resourceState?: ResourceState;
}

/** Health probe settings model. */
export interface HealthProbeSettingsModel extends SubResource {
  name?: string;
  readonly type?: string;
  properties?: HealthProbeSettingsProperties;
}

/** A page of health probe settings. */
export interface HealthProbeSettingsListResult {
  readonly value?: HealthProbeSettingsModel[];
  nextLink?: string;
}

/** Load balancing settings update model. */
export interface LoadBalancingSettingsUpdateParameters {
  additionalLatencyMilliseconds?: number;
  sampleSize?: number;
  successfulSamplesRequired?: number;
}

/** Load balancing settings read model properties. */
export interface LoadBalancingSettingsProperties extends LoadBalancingSettingsUpdateParameters {
  readonly resourceState?: ResourceState;
}

/** Load balancing settings model. */
export interface LoadBalancingSettingsModel extends SubResource {
  name?: string;
  readonly type?: string;
  properties?: LoadBalancingSettingsProperties;
}

/** A page of load balancing settings. */
export interface LoadBalancingSettingsListResult {
  readonly value?: LoadBalancingSettingsModel[];
  nextLink?: string;
}

/** Base class for every route configuration. */
export interface RouteConfiguration {
  "@odata.type": string;
}

/** Describes a forwarding route. */
export interface ForwardingConfiguration extends RouteConfiguration {
  backendPool?: SubResource;
  cacheConfiguration?: CacheConfiguration;
  customForwardingPath?: string;
  forwardingProtocol?: "HttpOnly" | "HttpsOnly" | "MatchRequest";
}

/** Describes a redirect route. */
export interface RedirectConfiguration extends RouteConfiguration {
  customFragment?: string;
  customHost?: string;
  customPath?: string;
  customQueryString?: string;
  redirectProtocol?: "HttpOnly" | "HttpsOnly" | "MatchRequest";
  redirectType?: "Moved" | "Found" | "TemporaryRedirect" | "PermanentRedirect";
}

/** Header manipulation action used by rules engine rules. */
export interface HeaderAction {
  headerActionType: "Append" | "Delete" | "Overwrite";
  headerName: string;
  value?: string;
}

/** One or more actions executed by a rules engine rule. */
export interface RulesEngineAction {
  requestHeaderActions?: HeaderAction[];
  responseHeaderActions?: HeaderAction[];
  routeConfigurationOverride?: RouteConfiguration;
}

/** Match condition of a rules engine rule. */
export interface RulesEngineMatchCondition {
  rulesEngineMatchVariable:
    | "IsMobile"
    | "RemoteAddr"
    | "RequestMethod"
    | "QueryString"
    | "PostArgs"
    | "RequestUri"
    | "RequestPath"
    | "RequestFilename"
    | "RequestFilenameExtension"
    | "RequestHeader"
    | "RequestBody"
    | "RequestScheme";
  rulesEngineOperator:
    | "Any"
    | "IPMatch"
    | "GeoMatch"
    | "Equal"
    | "Contains"
    | "LessThan"
    | "GreaterThan"
    | "LessThanOrEqual"
    | "GreaterThanOrEqual"
    | "BeginsWith"
    | "EndsWith";
  rulesEngineMatchValue: string[];
  negateCondition?: boolean;
  selector?: string;
  transforms?: ("Lowercase" | "Uppercase" | "Trim" | "UrlDecode" | "UrlEncode" | "RemoveNulls")[];
}

/** A rules engine rule. */
export interface RulesEngineRule {
  action: RulesEngineAction;
  name: string;
  priority: number;
  matchConditions?: RulesEngineMatchCondition[];
  matchProcessingBehavior?: "Continue" | "Stop";
}

/** Rules engine update model. */
export interface RulesEngineUpdateParameters {
  rules?: RulesEngineRule[];
}

/** Rules engine read model properties. */
export interface RulesEngineProperties extends RulesEngineUpdateParameters {
  readonly resourceState?: ResourceState;
}

/** A rules engine configuration. */
export interface RulesEngine extends SubResource {
  readonly name?: string;
  readonly type?: string;
  properties?: RulesEngineProperties;
}

/** A page of rules engine configurations. */
export interface RulesEngineListResult {
  readonly value?: RulesEngine[];
  nextLink?: string;
}

/** Routing rule update model. */
export interface RoutingRuleUpdateParameters {
  acceptedProtocols?: ("Http" | "Https")[];
  enabledState?: "Enabled" | "Disabled";
  frontendEndpoints?: SubResource[];
  patternsToMatch?: string[];
  routeConfiguration?: RouteConfiguration;
  rulesEngine?: SubResource;
}

/** Routing rule read model properties. */
export interface RoutingRuleProperties extends RoutingRuleUpdateParameters {
  readonly resourceState?: ResourceState;
}

/** A routing rule. */
export interface RoutingRule extends SubResource {
  name?: string;
  readonly type?: string;
  properties?: RoutingRuleProperties;
}

/** A page of routing rules. */
export interface RoutingRuleListResult {
  readonly value?: RoutingRule[];
  nextLink?: string;
}

/** Front Door update model. */
export interface FrontDoorUpdateParameters {
  backendPools?: BackendPool[];
  backendPoolsSettings?: BackendPoolsSettings;
  enabledState?: "Enabled" | "Disabled";
  friendlyName?: string;
  frontendEndpoints?: FrontendEndpoint[];
  healthProbeSettings?: HealthProbeSettingsModel[];
  loadBalancingSettings?: LoadBalancingSettingsModel[];
  routingRules?: RoutingRule[];
}

/** Front Door read model properties. */
export interface FrontDoorProperties extends FrontDoorUpdateParameters {
  readonly cname?: string;
  readonly frontdoorId?: string;
  readonly provisioningState?: string;
  readonly resourceState?: ResourceState;
  readonly rulesEngines?: RulesEngine[];
}

/** A Front Door resource. */
export interface FrontDoor extends Resource {
  properties?: FrontDoorProperties;
}

/** A page of Front Doors. */
export interface FrontDoorListResult {
  readonly value?: FrontDoor[];
  nextLink?: string;
}

/** Parameters required for content purge. */
export interface PurgeParameters {
  contentPaths: string[];
}

/** Input of the custom domain validation. */
export interface ValidateCustomDomainInput {
  hostName: string;
}

/** Output of the custom domain validation. */
export interface ValidateCustomDomainOutput {
  readonly customDomainValidated?: boolean;
  readonly reason?: string;
  readonly message?: string;
}

/** Constructor options for {@link FrontDoorClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** ARM API version, defaults to `2020-01-01`. */
  apiVersion?: string;
  /** Default subscription id used by subscription-scoped operations. */
  subscriptionId?: string;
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

/** Options accepted by `listFrontDoors`. */
export interface ListFrontDoorsParams {
  subscriptionId?: string;
}

/** Options accepted by `listFrontDoorsByResourceGroup`. */
export interface ListByResourceGroupParams {
  subscriptionId?: string;
  resourceGroupName: string;
}

/** Options accepted by `getFrontDoor` / `deleteFrontDoor`. */
export interface FrontDoorKeyParams {
  subscriptionId?: string;
  resourceGroupName: string;
  frontDoorName: string;
}

/** Options accepted by `createOrUpdateFrontDoor`. */
export interface CreateFrontDoorParams extends FrontDoorKeyParams {
  body: FrontDoor;
}

/** Options accepted by `listFrontendEndpoints`. */
export interface FrontendEndpointListParams extends FrontDoorKeyParams {}

/** Options accepted by `getFrontendEndpoint`. */
export interface FrontendEndpointKeyParams extends FrontDoorKeyParams {
  frontendEndpointName: string;
}

/** Options accepted by `enableHttps`. */
export interface EnableHttpsParams extends FrontendEndpointKeyParams {
  body: CustomHttpsConfiguration;
}

/** Options accepted by `purgeContent`. */
export interface PurgeContentParams extends FrontDoorKeyParams {
  body: PurgeParameters;
}

/** Options accepted by `listRulesEngines`. */
export interface RulesEngineListParams extends FrontDoorKeyParams {}

/** Options accepted by `getRulesEngine` / `deleteRulesEngine`. */
export interface RulesEngineKeyParams extends FrontDoorKeyParams {
  rulesEngineName: string;
}

/** Options accepted by `createOrUpdateRulesEngine`. */
export interface CreateRulesEngineParams extends RulesEngineKeyParams {
  body: RulesEngine;
}

/** Options accepted by `validateCustomDomain`. */
export interface ValidateCustomDomainParams extends FrontDoorKeyParams {
  body: ValidateCustomDomainInput;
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
const DEFAULT_API_VERSION = "2020-01-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (/[\r\n]/.test(raw)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (raw.includes("..") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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
 * Typed client for the Azure Front Door management API.
 *
 * @example
 * const client = new FrontDoorClient({ subscriptionId: process.env.AZURE_SUBSCRIPTION_ID });
 * const doors = await client.listFrontDoors();
 */
export class FrontDoorClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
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

  private subscriptionOf(subscriptionId: string | undefined): string {
    const resolved = subscriptionId ?? this.subscriptionId;
    if (!resolved) {
      throw new Error("Missing required path parameter: subscriptionId");
    }
    return resolved;
  }

  private resourceGroupPath(sub: string, resourceGroupName: string): string {
    return `/subscriptions/${encodeSegment(sub)}/resourceGroups/${encodeSegment(resourceGroupName)}/providers/Microsoft.Network/frontDoors`;
  }

  private frontDoorPath(params: FrontDoorKeyParams): string {
    const sub = this.subscriptionOf(params.subscriptionId);
    return `${this.resourceGroupPath(sub, params.resourceGroupName)}/${encodeSegment(params.frontDoorName)}`;
  }

  /** `POST /providers/Microsoft.Network/checkFrontDoorNameAvailability`. */
  async checkNameAvailability(
    body: CheckNameAvailabilityInput,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityOutput> {
    return this.request<CheckNameAvailabilityOutput>(
      "POST",
      "/providers/Microsoft.Network/checkFrontDoorNameAvailability",
      {},
      body,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Network/checkFrontDoorNameAvailability`. */
  async checkNameAvailabilityWithSubscription(
    body: CheckNameAvailabilityInput,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityOutput> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<CheckNameAvailabilityOutput>(
      "POST",
      `/subscriptions/${encodeSegment(sub)}/providers/Microsoft.Network/checkFrontDoorNameAvailability`,
      {},
      body,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/frontDoors`. */
  async listFrontDoors(
    params: ListFrontDoorsParams = {},
    options: RequestOptions = {}
  ): Promise<FrontDoorListResult> {
    const sub = this.subscriptionOf(params.subscriptionId);
    return this.request<FrontDoorListResult>(
      "GET",
      `/subscriptions/${encodeSegment(sub)}/providers/Microsoft.Network/frontDoors`,
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors`. */
  async listFrontDoorsByResourceGroup(
    params: ListByResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<FrontDoorListResult> {
    const sub = this.subscriptionOf(params.subscriptionId);
    return this.request<FrontDoorListResult>(
      "GET",
      this.resourceGroupPath(sub, params.resourceGroupName),
      {},
      undefined,
      options
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}`. */
  async deleteFrontDoor(params: FrontDoorKeyParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.frontDoorPath(params), {}, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}`. */
  async getFrontDoor(params: FrontDoorKeyParams, options: RequestOptions = {}): Promise<FrontDoor> {
    return this.request<FrontDoor>("GET", this.frontDoorPath(params), {}, undefined, options);
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}`. */
  async createOrUpdateFrontDoor(params: CreateFrontDoorParams, options: RequestOptions = {}): Promise<FrontDoor> {
    return this.request<FrontDoor>("PUT", this.frontDoorPath(params), {}, params.body, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/frontendEndpoints`. */
  async listFrontendEndpoints(
    params: FrontendEndpointListParams,
    options: RequestOptions = {}
  ): Promise<FrontendEndpointsListResult> {
    return this.request<FrontendEndpointsListResult>(
      "GET",
      `${this.frontDoorPath(params)}/frontendEndpoints`,
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/frontendEndpoints/{frontendEndpointName}`. */
  async getFrontendEndpoint(
    params: FrontendEndpointKeyParams,
    options: RequestOptions = {}
  ): Promise<FrontendEndpoint> {
    return this.request<FrontendEndpoint>(
      "GET",
      `${this.frontDoorPath(params)}/frontendEndpoints/${encodeSegment(params.frontendEndpointName)}`,
      {},
      undefined,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/frontendEndpoints/{frontendEndpointName}/disableHttps`. */
  async disableHttps(params: FrontendEndpointKeyParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "POST",
      `${this.frontDoorPath(params)}/frontendEndpoints/${encodeSegment(params.frontendEndpointName)}/disableHttps`,
      {},
      undefined,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/frontendEndpoints/{frontendEndpointName}/enableHttps`. */
  async enableHttps(params: EnableHttpsParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "POST",
      `${this.frontDoorPath(params)}/frontendEndpoints/${encodeSegment(params.frontendEndpointName)}/enableHttps`,
      {},
      params.body,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/purge`. */
  async purgeContent(params: PurgeContentParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("POST", `${this.frontDoorPath(params)}/purge`, {}, params.body, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/rulesEngines`. */
  async listRulesEngines(
    params: RulesEngineListParams,
    options: RequestOptions = {}
  ): Promise<RulesEngineListResult> {
    return this.request<RulesEngineListResult>(
      "GET",
      `${this.frontDoorPath(params)}/rulesEngines`,
      {},
      undefined,
      options
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/rulesEngines/{rulesEngineName}`. */
  async deleteRulesEngine(params: RulesEngineKeyParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      `${this.frontDoorPath(params)}/rulesEngines/${encodeSegment(params.rulesEngineName)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/rulesEngines/{rulesEngineName}`. */
  async getRulesEngine(params: RulesEngineKeyParams, options: RequestOptions = {}): Promise<RulesEngine> {
    return this.request<RulesEngine>(
      "GET",
      `${this.frontDoorPath(params)}/rulesEngines/${encodeSegment(params.rulesEngineName)}`,
      {},
      undefined,
      options
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/rulesEngines/{rulesEngineName}`. */
  async createOrUpdateRulesEngine(
    params: CreateRulesEngineParams,
    options: RequestOptions = {}
  ): Promise<RulesEngine> {
    return this.request<RulesEngine>(
      "PUT",
      `${this.frontDoorPath(params)}/rulesEngines/${encodeSegment(params.rulesEngineName)}`,
      {},
      params.body,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/validateCustomDomain`. */
  async validateCustomDomain(
    params: ValidateCustomDomainParams,
    options: RequestOptions = {}
  ): Promise<ValidateCustomDomainOutput> {
    return this.request<ValidateCustomDomainOutput>(
      "POST",
      `${this.frontDoorPath(params)}/validateCustomDomain`,
      {},
      params.body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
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

/** Convenience factory mirroring `new FrontDoorClient(options)`. */
export function createClient(options: ClientOptions = {}): FrontDoorClient {
  return new FrontDoorClient(options);
}
