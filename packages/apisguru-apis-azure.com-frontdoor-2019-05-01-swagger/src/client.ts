/**
 * Zero-dependency TypeScript SDK for the Azure Front Door Management client
 * (`apisguru-apis-azure.com-frontdoor-2019-05-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const FRONT_DOOR_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}";
const FRONTEND_ENDPOINT_PATH = `${FRONT_DOOR_PATH}/frontendEndpoints/{frontendEndpointName}`;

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
  { method: "DELETE", path: FRONT_DOOR_PATH, operationId: "FrontDoors_Delete" },
  { method: "GET", path: FRONT_DOOR_PATH, operationId: "FrontDoors_Get" },
  { method: "PUT", path: FRONT_DOOR_PATH, operationId: "FrontDoors_CreateOrUpdate" },
  {
    method: "GET",
    path: `${FRONT_DOOR_PATH}/frontendEndpoints`,
    operationId: "FrontendEndpoints_ListByFrontDoor",
  },
  { method: "GET", path: FRONTEND_ENDPOINT_PATH, operationId: "FrontendEndpoints_Get" },
  {
    method: "POST",
    path: `${FRONTEND_ENDPOINT_PATH}/disableHttps`,
    operationId: "FrontendEndpoints_DisableHttps",
  },
  {
    method: "POST",
    path: `${FRONTEND_ENDPOINT_PATH}/enableHttps`,
    operationId: "FrontendEndpoints_EnableHttps",
  },
  { method: "POST", path: `${FRONT_DOOR_PATH}/purge`, operationId: "Endpoints_PurgeContent" },
  {
    method: "POST",
    path: `${FRONT_DOOR_PATH}/validateCustomDomain`,
    operationId: "FrontDoors_ValidateCustomDomain",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Operational status of a Front Door sub-resource. */
export type EnabledState = "Enabled" | "Disabled";

/** Resource status of the Front Door or Front Door sub-resource. */
export type ResourceState =
  | "Creating"
  | "Enabling"
  | "Enabled"
  | "Disabling"
  | "Disabled"
  | "Deleting";

/** Front Door resource types accepted by the name-availability check. */
export type ResourceType =
  | "Microsoft.Network/frontDoors"
  | "Microsoft.Network/frontDoors/frontendEndpoints";

/** Result of the name-availability check. */
export type NameAvailability = "Available" | "Unavailable";

/** Reference to another sub-resource. */
export interface SubResource {
  id?: string;
}

/** Backend address of a Front Door load balancer. */
export interface Backend {
  address?: string;
  backendHostHeader?: string;
  enabledState?: EnabledState;
  httpPort?: number;
  httpsPort?: number;
  priority?: number;
  weight?: number;
}

/** Properties of a backend pool. */
export interface BackendPoolProperties {
  backends?: readonly Backend[];
  healthProbeSettings?: SubResource;
  loadBalancingSettings?: SubResource;
  resourceState?: ResourceState;
}

/** A backend pool is a collection of backends that can be routed to. */
export interface BackendPool extends SubResource {
  name?: string;
  type?: string;
  properties?: BackendPoolProperties;
}

/** Settings that apply to all backend pools. */
export interface BackendPoolsSettings {
  enforceCertificateNameCheck?: EnabledState;
  sendRecvTimeoutSeconds?: number;
}

/** Caching settings for a caching-type route. */
export interface CacheConfiguration {
  dynamicCompression?: EnabledState;
  queryParameterStripDirective?: "StripNone" | "StripAll";
}

/** Input of the CheckNameAvailability API. */
export interface CheckNameAvailabilityInput {
  name: string;
  type: ResourceType;
}

/** Output of the CheckNameAvailability API. */
export interface CheckNameAvailabilityOutput {
  nameAvailability?: NameAvailability;
  reason?: string;
  message?: string;
}

/** Error response returned by the Front Door service. */
export interface ErrorResponse {
  code?: string;
  message?: string;
}

/** Parameters required for enabling SSL on a frontend endpoint. */
export interface FrontDoorCertificateSourceParameters {
  certificateType?: "Dedicated";
}

/** Parameters required for bring-your-own-certificate via Key Vault. */
export interface KeyVaultCertificateSourceParameters {
  secretName?: string;
  secretVersion?: string;
  vault?: SubResource;
}

/** HTTPS settings for a frontend endpoint domain. */
export interface CustomHttpsConfiguration {
  certificateSource?: "AzureKeyVault" | "FrontDoor";
  frontDoorCertificateSourceParameters?: FrontDoorCertificateSourceParameters;
  keyVaultCertificateSourceParameters?: KeyVaultCertificateSourceParameters;
  minimumTlsVersion?: "1.0" | "1.2";
  protocolType?: "ServerNameIndication";
}

/** Fields shared by frontend endpoint requests and responses. */
export interface FrontendEndpointUpdateParameters {
  hostName?: string;
  sessionAffinityEnabledState?: EnabledState;
  sessionAffinityTtlSeconds?: number;
  webApplicationFirewallPolicyLink?: SubResource;
}

/** Properties of a frontend endpoint. */
export interface FrontendEndpointProperties extends FrontendEndpointUpdateParameters {
  customHttpsConfiguration?: CustomHttpsConfiguration;
  customHttpsProvisioningState?: string;
  customHttpsProvisioningSubstate?: string;
  resourceState?: ResourceState;
}

/** A frontend endpoint used for routing. */
export interface FrontendEndpoint extends SubResource {
  name?: string;
  type?: string;
  properties?: FrontendEndpointProperties;
}

/** Health probe settings for a backend pool. */
export interface HealthProbeSettingsUpdateParameters {
  enabledState?: EnabledState;
  healthProbeMethod?: "GET" | "HEAD";
  intervalInSeconds?: number;
  path?: string;
  protocol?: "Http" | "Https";
}

/** Health probe settings model. */
export interface HealthProbeSettingsModel extends SubResource {
  name?: string;
  type?: string;
  properties?: HealthProbeSettingsUpdateParameters & { resourceState?: ResourceState };
}

/** Round-robin load balancing settings for a backend pool. */
export interface LoadBalancingSettingsUpdateParameters {
  additionalLatencyMilliseconds?: number;
  sampleSize?: number;
  successfulSamplesRequired?: number;
}

/** Load balancing settings model. */
export interface LoadBalancingSettingsModel extends SubResource {
  name?: string;
  type?: string;
  properties?: LoadBalancingSettingsUpdateParameters & { resourceState?: ResourceState };
}

/** Parameters required for content purge. */
export interface PurgeParameters {
  contentPaths: readonly string[];
}

/** Base shape of every route configuration discriminated by `@odata.type`. */
export interface RouteConfiguration {
  "@odata.type": string;
  backendPool?: SubResource;
  cacheConfiguration?: CacheConfiguration;
  customForwardingPath?: string;
  forwardingProtocol?: "HttpOnly" | "HttpsOnly" | "MatchRequest";
  customFragment?: string;
  customHost?: string;
  customPath?: string;
  customQueryString?: string;
  redirectProtocol?: "HttpOnly" | "HttpsOnly" | "MatchRequest";
  redirectType?: "Moved" | "Found" | "TemporaryRedirect" | "PermanentRedirect";
}

/** Routing rules to apply to an endpoint. */
export interface RoutingRuleUpdateParameters {
  acceptedProtocols?: readonly ("Http" | "Https")[];
  enabledState?: EnabledState;
  frontendEndpoints?: readonly SubResource[];
  patternsToMatch?: readonly string[];
  routeConfiguration?: RouteConfiguration;
}

/** A routing rule for traffic treatment. */
export interface RoutingRule extends SubResource {
  name?: string;
  type?: string;
  properties?: RoutingRuleUpdateParameters & { resourceState?: ResourceState };
}

/** Properties needed to update a Front Door. */
export interface FrontDoorUpdateParameters {
  backendPools?: readonly BackendPool[];
  backendPoolsSettings?: BackendPoolsSettings;
  enabledState?: EnabledState;
  friendlyName?: string;
  frontendEndpoints?: readonly FrontendEndpoint[];
  healthProbeSettings?: readonly HealthProbeSettingsModel[];
  loadBalancingSettings?: readonly LoadBalancingSettingsModel[];
  routingRules?: readonly RoutingRule[];
}

/** Properties of a Front Door resource. */
export interface FrontDoorProperties extends FrontDoorUpdateParameters {
  cname?: string;
  provisioningState?: string;
  resourceState?: ResourceState;
}

/** Front Door represents a collection of backend endpoints with routing rules. */
export interface FrontDoor {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
  properties?: FrontDoorProperties;
}

/** Result of a Front Door list request. */
export interface FrontDoorListResult {
  value?: readonly FrontDoor[];
  nextLink?: string;
}

/** Result of a frontend endpoint list request. */
export interface FrontendEndpointsListResult {
  value?: readonly FrontendEndpoint[];
  nextLink?: string;
}

/** Input of the custom domain validation request. */
export interface ValidateCustomDomainInput {
  hostName: string;
}

/** Output of the custom domain validation request. */
export interface ValidateCustomDomainOutput {
  customDomainValidated?: boolean;
  message?: string;
  reason?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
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

/** Options shared by every operation (the required `api-version` query). */
export interface ApiVersionParams {
  apiVersion?: string;
}

/** Options accepted by subscription-scoped operations. */
export interface SubscriptionParams extends ApiVersionParams {
  subscriptionId: string;
}

/** Options accepted by resource-group scoped operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Options accepted by Front Door scoped operations. */
export interface FrontDoorParams extends ResourceGroupParams {
  frontDoorName: string;
}

/** Options accepted by frontend endpoint scoped operations. */
export interface FrontendEndpointParams extends FrontDoorParams {
  frontendEndpointName: string;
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
const DEFAULT_API_VERSION = "2019-05-01";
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
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in path parameter: ${label}`);
  }
  if (value === "." || value === ".." || value.includes("/") || value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeSegment(value, key);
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

/**
 * Typed client for the Azure Front Door Management service.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const doors = await client.listFrontDoors({ subscriptionId: "sub" });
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

  /** `POST /providers/Microsoft.Network/checkFrontDoorNameAvailability` — check a Front Door name. */
  async checkFrontDoorNameAvailability(
    input: CheckNameAvailabilityInput,
    params: ApiVersionParams = {},
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityOutput> {
    return this.request<CheckNameAvailabilityOutput>(
      "POST",
      "/providers/Microsoft.Network/checkFrontDoorNameAvailability",
      {},
      { "api-version": params.apiVersion ?? this.apiVersion },
      input,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Network/checkFrontDoorNameAvailability` — check a subdomain. */
  async checkFrontDoorNameAvailabilityWithSubscription(
    input: CheckNameAvailabilityInput,
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityOutput> {
    return this.request<CheckNameAvailabilityOutput>(
      "POST",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/checkFrontDoorNameAvailability",
      { subscriptionId: params.subscriptionId },
      { "api-version": params.apiVersion ?? this.apiVersion },
      input,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/frontDoors` — list all Front Doors. */
  async listFrontDoors(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<FrontDoorListResult> {
    return this.request<FrontDoorListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/frontDoors",
      { subscriptionId: params.subscriptionId },
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors` — list by resource group. */
  async listFrontDoorsByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<FrontDoorListResult> {
    return this.request<FrontDoorListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors",
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName },
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../frontDoors/{frontDoorName}` — get one Front Door. */
  async getFrontDoor(params: FrontDoorParams, options: RequestOptions = {}): Promise<FrontDoor> {
    return this.request<FrontDoor>(
      "GET",
      FRONT_DOOR_PATH,
      this.frontDoorPathParams(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../frontDoors/{frontDoorName}` — create or update a Front Door. */
  async createOrUpdateFrontDoor(
    params: FrontDoorParams,
    body: FrontDoor,
    options: RequestOptions = {}
  ): Promise<FrontDoor> {
    return this.request<FrontDoor>(
      "PUT",
      FRONT_DOOR_PATH,
      this.frontDoorPathParams(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../frontDoors/{frontDoorName}` — delete a Front Door. */
  async deleteFrontDoor(params: FrontDoorParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      FRONT_DOOR_PATH,
      this.frontDoorPathParams(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../frontDoors/{frontDoorName}/frontendEndpoints` — list frontend endpoints. */
  async listFrontendEndpoints(
    params: FrontDoorParams,
    options: RequestOptions = {}
  ): Promise<FrontendEndpointsListResult> {
    return this.request<FrontendEndpointsListResult>(
      "GET",
      `${FRONT_DOOR_PATH}/frontendEndpoints`,
      this.frontDoorPathParams(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../frontendEndpoints/{frontendEndpointName}` — get one frontend endpoint. */
  async getFrontendEndpoint(
    params: FrontendEndpointParams,
    options: RequestOptions = {}
  ): Promise<FrontendEndpoint> {
    return this.request<FrontendEndpoint>(
      "GET",
      FRONTEND_ENDPOINT_PATH,
      this.frontendEndpointPathParams(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../frontendEndpoints/{frontendEndpointName}/disableHttps` — disable HTTPS. */
  async disableHttps(params: FrontendEndpointParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "POST",
      `${FRONTEND_ENDPOINT_PATH}/disableHttps`,
      this.frontendEndpointPathParams(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../frontendEndpoints/{frontendEndpointName}/enableHttps` — enable HTTPS. */
  async enableHttps(
    params: FrontendEndpointParams,
    body: CustomHttpsConfiguration,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "POST",
      `${FRONTEND_ENDPOINT_PATH}/enableHttps`,
      this.frontendEndpointPathParams(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `POST .../frontDoors/{frontDoorName}/purge` — purge cached content. */
  async purgeContent(
    params: FrontDoorParams,
    body: PurgeParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "POST",
      `${FRONT_DOOR_PATH}/purge`,
      this.frontDoorPathParams(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `POST .../frontDoors/{frontDoorName}/validateCustomDomain` — validate a custom domain mapping. */
  async validateCustomDomain(
    params: FrontDoorParams,
    body: ValidateCustomDomainInput,
    options: RequestOptions = {}
  ): Promise<ValidateCustomDomainOutput> {
    return this.request<ValidateCustomDomainOutput>(
      "POST",
      `${FRONT_DOOR_PATH}/validateCustomDomain`,
      this.frontDoorPathParams(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  private frontDoorPathParams(params: FrontDoorParams): Record<string, string> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      frontDoorName: params.frontDoorName,
    };
  }

  private frontendEndpointPathParams(params: FrontendEndpointParams): Record<string, string> {
    return {
      ...this.frontDoorPathParams(params),
      frontendEndpointName: params.frontendEndpointName,
    };
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(fillPath(pathTemplate, pathParams), query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => {
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => {
        controller.abort();
      };
      if (options.signal) {
        if (options.signal.aborted) {
          controller.abort();
        } else {
          options.signal.addEventListener("abort", forwardAbort, { once: true });
        }
      }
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
