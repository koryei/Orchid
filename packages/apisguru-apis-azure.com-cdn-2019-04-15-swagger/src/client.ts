/**
 * Zero-dependency TypeScript SDK for the Azure CDN management API
 * (`apisguru-apis-azure.com-cdn-2019-04-15-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUB = "/subscriptions/{subscriptionId}";
const PROFILES = `${SUB}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles`;
const PROFILE = `${PROFILES}/{profileName}`;
const ENDPOINTS = `${PROFILE}/endpoints`;
const ENDPOINT = `${ENDPOINTS}/{endpointName}`;
const CUSTOM_DOMAINS = `${ENDPOINT}/customDomains`;
const CUSTOM_DOMAIN = `${CUSTOM_DOMAINS}/{customDomainName}`;
const ORIGINS = `${ENDPOINT}/origins`;
const ORIGIN = `${ORIGINS}/{originName}`;
const NAME_AVAILABILITY = "/providers/Microsoft.Cdn/checkNameAvailability";
const SUB_NAME_AVAILABILITY = `${SUB}/providers/Microsoft.Cdn/checkNameAvailability`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: NAME_AVAILABILITY, operationId: "CheckNameAvailability" },
  { method: "GET", path: "/providers/Microsoft.Cdn/edgenodes", operationId: "EdgeNodes_List" },
  { method: "GET", path: "/providers/Microsoft.Cdn/operations", operationId: "Operations_List" },
  { method: "POST", path: SUB_NAME_AVAILABILITY, operationId: "CheckNameAvailabilityWithSubscription" },
  { method: "POST", path: `${SUB}/providers/Microsoft.Cdn/checkResourceUsage`, operationId: "ResourceUsage_List" },
  { method: "GET", path: `${SUB}/providers/Microsoft.Cdn/profiles`, operationId: "Profiles_List" },
  { method: "POST", path: `${SUB}/providers/Microsoft.Cdn/validateProbe`, operationId: "ValidateProbe" },
  { method: "GET", path: PROFILES, operationId: "Profiles_ListByResourceGroup" },
  { method: "DELETE", path: PROFILE, operationId: "Profiles_Delete" },
  { method: "GET", path: PROFILE, operationId: "Profiles_Get" },
  { method: "PATCH", path: PROFILE, operationId: "Profiles_Update" },
  { method: "PUT", path: PROFILE, operationId: "Profiles_Create" },
  { method: "POST", path: `${PROFILE}/checkResourceUsage`, operationId: "Profiles_ListResourceUsage" },
  { method: "GET", path: ENDPOINTS, operationId: "Endpoints_ListByProfile" },
  { method: "DELETE", path: ENDPOINT, operationId: "Endpoints_Delete" },
  { method: "GET", path: ENDPOINT, operationId: "Endpoints_Get" },
  { method: "PATCH", path: ENDPOINT, operationId: "Endpoints_Update" },
  { method: "PUT", path: ENDPOINT, operationId: "Endpoints_Create" },
  { method: "POST", path: `${ENDPOINT}/checkResourceUsage`, operationId: "Endpoints_ListResourceUsage" },
  { method: "GET", path: CUSTOM_DOMAINS, operationId: "CustomDomains_ListByEndpoint" },
  { method: "DELETE", path: CUSTOM_DOMAIN, operationId: "CustomDomains_Delete" },
  { method: "GET", path: CUSTOM_DOMAIN, operationId: "CustomDomains_Get" },
  { method: "PUT", path: CUSTOM_DOMAIN, operationId: "CustomDomains_Create" },
  { method: "POST", path: `${CUSTOM_DOMAIN}/disableCustomHttps`, operationId: "CustomDomains_DisableCustomHttps" },
  { method: "POST", path: `${CUSTOM_DOMAIN}/enableCustomHttps`, operationId: "CustomDomains_EnableCustomHttps" },
  { method: "POST", path: `${ENDPOINT}/load`, operationId: "Endpoints_LoadContent" },
  { method: "GET", path: ORIGINS, operationId: "Origins_ListByEndpoint" },
  { method: "GET", path: ORIGIN, operationId: "Origins_Get" },
  { method: "PATCH", path: ORIGIN, operationId: "Origins_Update" },
  { method: "POST", path: `${ENDPOINT}/purge`, operationId: "Endpoints_PurgeContent" },
  { method: "POST", path: `${ENDPOINT}/start`, operationId: "Endpoints_Start" },
  { method: "POST", path: `${ENDPOINT}/stop`, operationId: "Endpoints_Stop" },
  { method: "POST", path: `${ENDPOINT}/validateCustomDomain`, operationId: "Endpoints_ValidateCustomDomain" },
  { method: "POST", path: `${PROFILE}/generateSsoUri`, operationId: "Profiles_GenerateSsoUri" },
  {
    method: "POST",
    path: `${PROFILE}/getSupportedOptimizationTypes`,
    operationId: "Profiles_ListSupportedOptimizationTypes",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated routes. */
export type PathValue = string | number | boolean;

/** ARM resource envelope shared by every CDN resource. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** ARM tracked resource with location and tags. */
export interface TrackedResource extends Resource {
  readonly location: string;
  readonly tags?: Record<string, string>;
}

/** Pricing tier of a CDN profile. */
export interface Sku {
  readonly name?:
    | "Standard_Verizon"
    | "Premium_Verizon"
    | "Custom_Verizon"
    | "Standard_Akamai"
    | "Standard_ChinaCdn"
    | "Standard_Microsoft"
    | "Premium_ChinaCdn";
}

/** Profile properties. */
export interface ProfileProperties {
  readonly provisioningState?: string;
  readonly resourceState?: "Creating" | "Active" | "Deleting" | "Disabled";
}

/** CDN profile. */
export interface Profile extends TrackedResource {
  readonly properties?: ProfileProperties;
  readonly sku: Sku;
}

/** Profile update payload. */
export interface ProfileUpdateParameters {
  readonly tags?: Record<string, string>;
}

/** Paged profile list. */
export interface ProfileListResult {
  readonly nextLink?: string;
  readonly value?: readonly Profile[];
}

/** Origin created together with an endpoint. */
export interface DeepCreatedOrigin {
  readonly name: string;
  readonly properties?: {
    readonly hostName: string;
    readonly httpPort?: number;
    readonly httpsPort?: number;
  };
}

/** Endpoint update properties. */
export interface EndpointPropertiesUpdateParameters {
  readonly contentTypesToCompress?: readonly string[];
  readonly geoFilters?: readonly GeoFilter[];
  readonly isCompressionEnabled?: boolean;
  readonly isHttpAllowed?: boolean;
  readonly isHttpsAllowed?: boolean;
  readonly optimizationType?: OptimizationType;
  readonly originHostHeader?: string;
  readonly originPath?: string;
  readonly probePath?: string;
  readonly queryStringCachingBehavior?: QueryStringCachingBehavior;
}

/** Endpoint properties. */
export interface EndpointProperties extends EndpointPropertiesUpdateParameters {
  readonly hostName?: string;
  readonly origins: readonly DeepCreatedOrigin[];
  readonly provisioningState?: string;
  readonly resourceState?: "Creating" | "Deleting" | "Running" | "Starting" | "Stopped" | "Stopping";
}

/** CDN endpoint. */
export interface Endpoint extends TrackedResource {
  readonly properties?: EndpointProperties;
}

/** Endpoint update payload. */
export interface EndpointUpdateParameters {
  readonly properties?: EndpointPropertiesUpdateParameters;
  readonly tags?: Record<string, string>;
}

/** Paged endpoint list. */
export interface EndpointListResult {
  readonly nextLink?: string;
  readonly value?: readonly Endpoint[];
}

/** Geo access rule. */
export interface GeoFilter {
  readonly relativePath: string;
  readonly action: "Block" | "Allow";
  readonly countryCodes: readonly string[];
}

/** Optimization scenario of an endpoint. */
export type OptimizationType =
  | "GeneralWebDelivery"
  | "GeneralMediaStreaming"
  | "VideoOnDemandMediaStreaming"
  | "LargeFileDownload"
  | "DynamicSiteAcceleration";

/** Query string caching behaviour. */
export type QueryStringCachingBehavior = "IgnoreQueryString" | "BypassCaching" | "UseQueryString" | "NotSet";

/** Custom domain properties. */
export interface CustomDomainProperties {
  readonly hostName: string;
  readonly customHttpsProvisioningState?: "Enabling" | "Enabled" | "Disabling" | "Disabled" | "Failed";
  readonly customHttpsProvisioningSubstate?: string;
  readonly provisioningState?: string;
  readonly resourceState?: "Creating" | "Active" | "Deleting";
  readonly validationData?: string;
}

/** Custom domain resource. */
export interface CustomDomain extends Resource {
  readonly properties?: CustomDomainProperties;
}

/** Custom domain create payload. */
export interface CustomDomainParameters {
  readonly properties?: { readonly hostName: string };
}

/** HTTPS parameters for a custom domain. */
export interface CustomDomainHttpsParameters {
  readonly certificateSource: "AzureKeyVault" | "Cdn";
  readonly protocolType: "ServerNameIndication" | "IPBased";
  readonly minimumTlsVersion?: "None" | "TLS10" | "TLS12";
}

/** Paged custom domain list. */
export interface CustomDomainListResult {
  readonly nextLink?: string;
  readonly value?: readonly CustomDomain[];
}

/** Origin properties. */
export interface OriginProperties {
  readonly hostName: string;
  readonly httpPort?: number;
  readonly httpsPort?: number;
  readonly provisioningState?: string;
  readonly resourceState?: "Creating" | "Active" | "Deleting";
}

/** CDN origin. */
export interface Origin extends TrackedResource {
  readonly properties?: OriginProperties;
}

/** Origin update payload. */
export interface OriginUpdateParameters {
  readonly properties?: {
    readonly hostName?: string;
    readonly httpPort?: number;
    readonly httpsPort?: number;
  };
}

/** Paged origin list. */
export interface OriginListResult {
  readonly nextLink?: string;
  readonly value?: readonly Origin[];
}

/** Name availability request payload. */
export interface CheckNameAvailabilityInput {
  readonly name: string;
  readonly type: "Microsoft.Cdn/Profiles/Endpoints";
}

/** Name availability response. */
export interface CheckNameAvailabilityOutput {
  readonly nameAvailable?: boolean;
  readonly reason?: string;
  readonly message?: string;
}

/** Probe validation payload. */
export interface ValidateProbeInput {
  readonly probeURL: string;
}

/** Probe validation response. */
export interface ValidateProbeOutput {
  readonly isValid?: boolean;
  readonly errorCode?: string;
  readonly message?: string;
}

/** Custom domain validation payload. */
export interface ValidateCustomDomainInput {
  readonly hostName: string;
}

/** Custom domain validation response. */
export interface ValidateCustomDomainOutput {
  readonly customDomainValidated?: boolean;
  readonly reason?: string;
  readonly message?: string;
}

/** Resource usage entry. */
export interface ResourceUsage {
  readonly currentValue?: number;
  readonly limit?: number;
  readonly resourceType?: string;
  readonly unit?: string;
}

/** Paged resource usage list. */
export interface ResourceUsageListResult {
  readonly nextLink?: string;
  readonly value?: readonly ResourceUsage[];
}

/** Content load payload. */
export interface LoadParameters {
  readonly contentPaths: readonly string[];
}

/** Content purge payload. */
export interface PurgeParameters {
  readonly contentPaths: readonly string[];
}

/** SSO URI response. */
export interface SsoUri {
  readonly ssoUriValue?: string;
}

/** Supported optimization types response. */
export interface SupportedOptimizationTypesListResult {
  readonly supportedOptimizationTypes?: readonly OptimizationType[];
}

/** CDN REST API operation. */
export interface Operation {
  readonly name?: string;
  readonly display?: {
    readonly provider?: string;
    readonly resource?: string;
    readonly operation?: string;
  };
}

/** Paged operation list. */
export interface OperationsListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** CIDR IP address entry. */
export interface CidrIpAddress {
  readonly baseIpAddress?: string;
  readonly prefixLength?: number;
}

/** IP address group of an edge node. */
export interface IpAddressGroup {
  readonly deliveryRegion?: string;
  readonly ipv4Addresses?: readonly CidrIpAddress[];
  readonly ipv6Addresses?: readonly CidrIpAddress[];
}

/** Edge node (POP) resource. */
export interface EdgeNode extends Resource {
  readonly properties?: { readonly ipAddressGroups: readonly IpAddressGroup[] };
}

/** Paged edge node list. */
export interface EdgenodeResult {
  readonly nextLink?: string;
  readonly value?: readonly EdgeNode[];
}

/** CDN error payload. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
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
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
}

/** Parameters scoped to a subscription. */
export interface SubscriptionParams {
  readonly subscriptionId: string;
}

/** Parameters scoped to a resource group. */
export interface ResourceGroupParams extends SubscriptionParams {
  readonly resourceGroupName: string;
}

/** Parameters scoped to a CDN profile. */
export interface ProfileParams extends ResourceGroupParams {
  readonly profileName: string;
}

/** Parameters scoped to a CDN endpoint. */
export interface EndpointParams extends ProfileParams {
  readonly endpointName: string;
}

/** Parameters scoped to a custom domain. */
export interface CustomDomainParams extends EndpointParams {
  readonly customDomainName: string;
}

/** Parameters scoped to an origin. */
export interface OriginParams extends EndpointParams {
  readonly originName: string;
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
const DEFAULT_API_VERSION = "2019-04-15";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const JSON_CONTENT_TYPE = "application/json";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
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

function parseJson(text: string, ok: boolean, status: number): unknown {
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
 * Typed client for the Azure CDN management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const profiles = await client.profilesListByResourceGroup({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 * });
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

  /** `POST /providers/Microsoft.Cdn/checkNameAvailability` */
  async checkNameAvailability(
    body: CheckNameAvailabilityInput,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityOutput> {
    return this.request<CheckNameAvailabilityOutput>("POST", NAME_AVAILABILITY, {}, options, body);
  }

  /** `GET /providers/Microsoft.Cdn/edgenodes` */
  async edgeNodesList(options: RequestOptions = {}): Promise<EdgenodeResult> {
    return this.request<EdgenodeResult>("GET", "/providers/Microsoft.Cdn/edgenodes", {}, options);
  }

  /** `GET /providers/Microsoft.Cdn/operations` */
  async operationsList(options: RequestOptions = {}): Promise<OperationsListResult> {
    return this.request<OperationsListResult>("GET", "/providers/Microsoft.Cdn/operations", {}, options);
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/checkNameAvailability` */
  async checkNameAvailabilityWithSubscription(
    params: SubscriptionParams,
    body: CheckNameAvailabilityInput,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityOutput> {
    return this.request<CheckNameAvailabilityOutput>(
      "POST",
      SUB_NAME_AVAILABILITY,
      { subscriptionId: params.subscriptionId },
      options,
      body
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/checkResourceUsage` */
  async resourceUsageList(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ResourceUsageListResult> {
    return this.request<ResourceUsageListResult>(
      "POST",
      `${SUB}/providers/Microsoft.Cdn/checkResourceUsage`,
      { subscriptionId: params.subscriptionId },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/profiles` */
  async profilesList(params: SubscriptionParams, options: RequestOptions = {}): Promise<ProfileListResult> {
    return this.request<ProfileListResult>(
      "GET",
      `${SUB}/providers/Microsoft.Cdn/profiles`,
      { subscriptionId: params.subscriptionId },
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/validateProbe` */
  async validateProbe(
    params: SubscriptionParams,
    body: ValidateProbeInput,
    options: RequestOptions = {}
  ): Promise<ValidateProbeOutput> {
    return this.request<ValidateProbeOutput>(
      "POST",
      `${SUB}/providers/Microsoft.Cdn/validateProbe`,
      { subscriptionId: params.subscriptionId },
      options,
      body
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles` */
  async profilesListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ProfileListResult> {
    return this.request<ProfileListResult>("GET", PROFILES, this.groupParams(params), options);
  }

  /** `DELETE .../profiles/{profileName}` */
  async profilesDelete(params: ProfileParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", PROFILE, this.profileParams(params), options);
  }

  /** `GET .../profiles/{profileName}` */
  async profilesGet(params: ProfileParams, options: RequestOptions = {}): Promise<Profile> {
    return this.request<Profile>("GET", PROFILE, this.profileParams(params), options);
  }

  /** `PATCH .../profiles/{profileName}` */
  async profilesUpdate(
    params: ProfileParams,
    body: ProfileUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Profile> {
    return this.request<Profile>("PATCH", PROFILE, this.profileParams(params), options, body);
  }

  /** `PUT .../profiles/{profileName}` */
  async profilesCreate(params: ProfileParams, body: Profile, options: RequestOptions = {}): Promise<Profile> {
    return this.request<Profile>("PUT", PROFILE, this.profileParams(params), options, body);
  }

  /** `POST .../profiles/{profileName}/checkResourceUsage` */
  async profilesListResourceUsage(
    params: ProfileParams,
    options: RequestOptions = {}
  ): Promise<ResourceUsageListResult> {
    return this.request<ResourceUsageListResult>(
      "POST",
      `${PROFILE}/checkResourceUsage`,
      this.profileParams(params),
      options
    );
  }

  /** `GET .../profiles/{profileName}/endpoints` */
  async endpointsListByProfile(params: ProfileParams, options: RequestOptions = {}): Promise<EndpointListResult> {
    return this.request<EndpointListResult>("GET", ENDPOINTS, this.profileParams(params), options);
  }

  /** `DELETE .../endpoints/{endpointName}` */
  async endpointsDelete(params: EndpointParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", ENDPOINT, this.endpointParams(params), options);
  }

  /** `GET .../endpoints/{endpointName}` */
  async endpointsGet(params: EndpointParams, options: RequestOptions = {}): Promise<Endpoint> {
    return this.request<Endpoint>("GET", ENDPOINT, this.endpointParams(params), options);
  }

  /** `PATCH .../endpoints/{endpointName}` */
  async endpointsUpdate(
    params: EndpointParams,
    body: EndpointUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Endpoint> {
    return this.request<Endpoint>("PATCH", ENDPOINT, this.endpointParams(params), options, body);
  }

  /** `PUT .../endpoints/{endpointName}` */
  async endpointsCreate(params: EndpointParams, body: Endpoint, options: RequestOptions = {}): Promise<Endpoint> {
    return this.request<Endpoint>("PUT", ENDPOINT, this.endpointParams(params), options, body);
  }

  /** `POST .../endpoints/{endpointName}/checkResourceUsage` */
  async endpointsListResourceUsage(
    params: EndpointParams,
    options: RequestOptions = {}
  ): Promise<ResourceUsageListResult> {
    return this.request<ResourceUsageListResult>(
      "POST",
      `${ENDPOINT}/checkResourceUsage`,
      this.endpointParams(params),
      options
    );
  }

  /** `GET .../endpoints/{endpointName}/customDomains` */
  async customDomainsListByEndpoint(
    params: EndpointParams,
    options: RequestOptions = {}
  ): Promise<CustomDomainListResult> {
    return this.request<CustomDomainListResult>("GET", CUSTOM_DOMAINS, this.endpointParams(params), options);
  }

  /** `DELETE .../customDomains/{customDomainName}` */
  async customDomainsDelete(params: CustomDomainParams, options: RequestOptions = {}): Promise<CustomDomain> {
    return this.request<CustomDomain>("DELETE", CUSTOM_DOMAIN, this.customDomainParams(params), options);
  }

  /** `GET .../customDomains/{customDomainName}` */
  async customDomainsGet(params: CustomDomainParams, options: RequestOptions = {}): Promise<CustomDomain> {
    return this.request<CustomDomain>("GET", CUSTOM_DOMAIN, this.customDomainParams(params), options);
  }

  /** `PUT .../customDomains/{customDomainName}` */
  async customDomainsCreate(
    params: CustomDomainParams,
    body: CustomDomainParameters,
    options: RequestOptions = {}
  ): Promise<CustomDomain> {
    return this.request<CustomDomain>("PUT", CUSTOM_DOMAIN, this.customDomainParams(params), options, body);
  }

  /** `POST .../customDomains/{customDomainName}/disableCustomHttps` */
  async customDomainsDisableCustomHttps(
    params: CustomDomainParams,
    options: RequestOptions = {}
  ): Promise<CustomDomain> {
    return this.request<CustomDomain>(
      "POST",
      `${CUSTOM_DOMAIN}/disableCustomHttps`,
      this.customDomainParams(params),
      options
    );
  }

  /** `POST .../customDomains/{customDomainName}/enableCustomHttps` */
  async customDomainsEnableCustomHttps(
    params: CustomDomainParams,
    body?: CustomDomainHttpsParameters,
    options: RequestOptions = {}
  ): Promise<CustomDomain> {
    return this.request<CustomDomain>(
      "POST",
      `${CUSTOM_DOMAIN}/enableCustomHttps`,
      this.customDomainParams(params),
      options,
      body
    );
  }

  /** `POST .../endpoints/{endpointName}/load` */
  async endpointsLoadContent(
    params: EndpointParams,
    body: LoadParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("POST", `${ENDPOINT}/load`, this.endpointParams(params), options, body);
  }

  /** `GET .../endpoints/{endpointName}/origins` */
  async originsListByEndpoint(params: EndpointParams, options: RequestOptions = {}): Promise<OriginListResult> {
    return this.request<OriginListResult>("GET", ORIGINS, this.endpointParams(params), options);
  }

  /** `GET .../origins/{originName}` */
  async originsGet(params: OriginParams, options: RequestOptions = {}): Promise<Origin> {
    return this.request<Origin>("GET", ORIGIN, this.originParams(params), options);
  }

  /** `PATCH .../origins/{originName}` */
  async originsUpdate(
    params: OriginParams,
    body: OriginUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Origin> {
    return this.request<Origin>("PATCH", ORIGIN, this.originParams(params), options, body);
  }

  /** `POST .../endpoints/{endpointName}/purge` */
  async endpointsPurgeContent(
    params: EndpointParams,
    body: PurgeParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("POST", `${ENDPOINT}/purge`, this.endpointParams(params), options, body);
  }

  /** `POST .../endpoints/{endpointName}/start` */
  async endpointsStart(params: EndpointParams, options: RequestOptions = {}): Promise<Endpoint> {
    return this.request<Endpoint>("POST", `${ENDPOINT}/start`, this.endpointParams(params), options);
  }

  /** `POST .../endpoints/{endpointName}/stop` */
  async endpointsStop(params: EndpointParams, options: RequestOptions = {}): Promise<Endpoint> {
    return this.request<Endpoint>("POST", `${ENDPOINT}/stop`, this.endpointParams(params), options);
  }

  /** `POST .../endpoints/{endpointName}/validateCustomDomain` */
  async endpointsValidateCustomDomain(
    params: EndpointParams,
    body: ValidateCustomDomainInput,
    options: RequestOptions = {}
  ): Promise<ValidateCustomDomainOutput> {
    return this.request<ValidateCustomDomainOutput>(
      "POST",
      `${ENDPOINT}/validateCustomDomain`,
      this.endpointParams(params),
      options,
      body
    );
  }

  /** `POST .../profiles/{profileName}/generateSsoUri` */
  async profilesGenerateSsoUri(params: ProfileParams, options: RequestOptions = {}): Promise<SsoUri> {
    return this.request<SsoUri>("POST", `${PROFILE}/generateSsoUri`, this.profileParams(params), options);
  }

  /** `POST .../profiles/{profileName}/getSupportedOptimizationTypes` */
  async profilesListSupportedOptimizationTypes(
    params: ProfileParams,
    options: RequestOptions = {}
  ): Promise<SupportedOptimizationTypesListResult> {
    return this.request<SupportedOptimizationTypesListResult>(
      "POST",
      `${PROFILE}/getSupportedOptimizationTypes`,
      this.profileParams(params),
      options
    );
  }

  private groupParams(params: ResourceGroupParams): Record<string, PathValue> {
    return { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName };
  }

  private profileParams(params: ProfileParams): Record<string, PathValue> {
    return { ...this.groupParams(params), profileName: params.profileName };
  }

  private endpointParams(params: EndpointParams): Record<string, PathValue> {
    return { ...this.profileParams(params), endpointName: params.endpointName };
  }

  private customDomainParams(params: CustomDomainParams): Record<string, PathValue> {
    return { ...this.endpointParams(params), customDomainName: params.customDomainName };
  }

  private originParams(params: OriginParams): Record<string, PathValue> {
    return { ...this.endpointParams(params), originName: params.originName };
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
        headers.set("Accept", JSON_CONTENT_TYPE);
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", JSON_CONTENT_TYPE);
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseJson(text, response.ok, response.status);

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
