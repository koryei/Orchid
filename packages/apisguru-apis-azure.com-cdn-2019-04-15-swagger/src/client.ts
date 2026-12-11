/**
 * Zero-dependency TypeScript SDK for the Azure CDN management API
 * (`apisguru-apis-azure.com-cdn-2019-04-15-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

import {
  FORBIDDEN_KEYS,
  MAX_QUERY_VALUE,
  assertHeader,
  assertPayloadSize,
  assertSafeJson,
  hasControlChars,
  redact,
  safeSegment,
  safeToken,
} from "./security";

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

/** Map of path template placeholders to their values. */
export type PathParams = Record<string, PathValue>;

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
export type SubscriptionParams = { readonly subscriptionId: string };

/** Parameters scoped to a resource group. */
export type ResourceGroupParams = SubscriptionParams & { readonly resourceGroupName: string };

/** Parameters scoped to a CDN profile. */
export type ProfileParams = ResourceGroupParams & { readonly profileName: string };

/** Parameters scoped to a CDN endpoint. */
export type EndpointParams = ProfileParams & { readonly endpointName: string };

/** Parameters scoped to a custom domain. */
export type CustomDomainParams = EndpointParams & { readonly customDomainName: string };

/** Parameters scoped to an origin. */
export type OriginParams = EndpointParams & { readonly originName: string };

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
const RETRYABLE = new Set<number>([429, 502, 503, 504]);
const JSON_TYPE = "application/json";

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error("Request aborted"));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new Error("Request aborted"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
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
  private readonly v: string;
  private readonly k: ClientOptions["accessToken"];
  private readonly h: Readonly<Record<string, string>>;
  private readonly t: number;
  private readonly m: number;
  private readonly d: number;
  private readonly f: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.v = options.apiVersion ?? DEFAULT_API_VERSION;
    this.k = options.accessToken;
    this.h = options.headers ?? {};
    this.t = options.timeoutMs ?? 15_000;
    this.m = options.maxRetries ?? 2;
    this.d = options.baseDelayMs ?? 50;
    this.f = options.fetch ?? globalThis.fetch;
    for (const [name, value] of Object.entries(this.h)) {
      assertHeader(name, value);
    }
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(pathTemplate: string, pathParams: PathParams = {}, query: Record<string, QueryValue> = {}): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (hasControlChars(base.href) || base.username !== "" || base.password !== "") {
      throw new Error("Unsafe base URL");
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return safeSegment(value);
    });
    const prefix = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${prefix}${resolved.startsWith("/") ? resolved : `/${resolved}`}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (FORBIDDEN_KEYS.includes(key)) {
        throw new Error("Prototype pollution key rejected");
      }
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        if (text.length > MAX_QUERY_VALUE || hasControlChars(text)) {
          throw new Error(`Unsafe query parameter: ${key}`);
        }
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /** `POST /providers/Microsoft.Cdn/checkNameAvailability` */
  async checkNameAvailability(
    body: CheckNameAvailabilityInput,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityOutput> {
    return this.q<CheckNameAvailabilityOutput>("POST", NAME_AVAILABILITY, {}, options, body);
  }

  /** `GET /providers/Microsoft.Cdn/edgenodes` */
  async edgeNodesList(options: RequestOptions = {}): Promise<EdgenodeResult> {
    return this.q<EdgenodeResult>("GET", "/providers/Microsoft.Cdn/edgenodes", {}, options);
  }

  /** `GET /providers/Microsoft.Cdn/operations` */
  async operationsList(options: RequestOptions = {}): Promise<OperationsListResult> {
    return this.q<OperationsListResult>("GET", "/providers/Microsoft.Cdn/operations", {}, options);
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/checkNameAvailability` */
  async checkNameAvailabilityWithSubscription(
    params: SubscriptionParams,
    body: CheckNameAvailabilityInput,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityOutput> {
    return this.q<CheckNameAvailabilityOutput>("POST", SUB_NAME_AVAILABILITY, params, options, body);
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/checkResourceUsage` */
  async resourceUsageList(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ResourceUsageListResult> {
    return this.q<ResourceUsageListResult>(
      "POST",
      `${SUB}/providers/Microsoft.Cdn/checkResourceUsage`,
      params,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/profiles` */
  async profilesList(params: SubscriptionParams, options: RequestOptions = {}): Promise<ProfileListResult> {
    return this.q<ProfileListResult>("GET", `${SUB}/providers/Microsoft.Cdn/profiles`, params, options);
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/validateProbe` */
  async validateProbe(
    params: SubscriptionParams,
    body: ValidateProbeInput,
    options: RequestOptions = {}
  ): Promise<ValidateProbeOutput> {
    return this.q<ValidateProbeOutput>("POST", `${SUB}/providers/Microsoft.Cdn/validateProbe`, params, options, body);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles` */
  async profilesListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ProfileListResult> {
    return this.q<ProfileListResult>("GET", PROFILES, params, options);
  }

  /** `DELETE .../profiles/{profileName}` */
  async profilesDelete(params: ProfileParams, options: RequestOptions = {}): Promise<void> {
    return this.q<void>("DELETE", PROFILE, params, options);
  }

  /** `GET .../profiles/{profileName}` */
  async profilesGet(params: ProfileParams, options: RequestOptions = {}): Promise<Profile> {
    return this.q<Profile>("GET", PROFILE, params, options);
  }

  /** `PATCH .../profiles/{profileName}` */
  async profilesUpdate(
    params: ProfileParams,
    body: ProfileUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Profile> {
    return this.q<Profile>("PATCH", PROFILE, params, options, body);
  }

  /** `PUT .../profiles/{profileName}` */
  async profilesCreate(params: ProfileParams, body: Profile, options: RequestOptions = {}): Promise<Profile> {
    return this.q<Profile>("PUT", PROFILE, params, options, body);
  }

  /** `POST .../profiles/{profileName}/checkResourceUsage` */
  async profilesListResourceUsage(
    params: ProfileParams,
    options: RequestOptions = {}
  ): Promise<ResourceUsageListResult> {
    return this.q<ResourceUsageListResult>("POST", `${PROFILE}/checkResourceUsage`, params, options);
  }

  /** `GET .../profiles/{profileName}/endpoints` */
  async endpointsListByProfile(params: ProfileParams, options: RequestOptions = {}): Promise<EndpointListResult> {
    return this.q<EndpointListResult>("GET", ENDPOINTS, params, options);
  }

  /** `DELETE .../endpoints/{endpointName}` */
  async endpointsDelete(params: EndpointParams, options: RequestOptions = {}): Promise<void> {
    return this.q<void>("DELETE", ENDPOINT, params, options);
  }

  /** `GET .../endpoints/{endpointName}` */
  async endpointsGet(params: EndpointParams, options: RequestOptions = {}): Promise<Endpoint> {
    return this.q<Endpoint>("GET", ENDPOINT, params, options);
  }

  /** `PATCH .../endpoints/{endpointName}` */
  async endpointsUpdate(
    params: EndpointParams,
    body: EndpointUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Endpoint> {
    return this.q<Endpoint>("PATCH", ENDPOINT, params, options, body);
  }

  /** `PUT .../endpoints/{endpointName}` */
  async endpointsCreate(params: EndpointParams, body: Endpoint, options: RequestOptions = {}): Promise<Endpoint> {
    return this.q<Endpoint>("PUT", ENDPOINT, params, options, body);
  }

  /** `POST .../endpoints/{endpointName}/checkResourceUsage` */
  async endpointsListResourceUsage(
    params: EndpointParams,
    options: RequestOptions = {}
  ): Promise<ResourceUsageListResult> {
    return this.q<ResourceUsageListResult>("POST", `${ENDPOINT}/checkResourceUsage`, params, options);
  }

  /** `GET .../endpoints/{endpointName}/customDomains` */
  async customDomainsListByEndpoint(
    params: EndpointParams,
    options: RequestOptions = {}
  ): Promise<CustomDomainListResult> {
    return this.q<CustomDomainListResult>("GET", CUSTOM_DOMAINS, params, options);
  }

  /** `DELETE .../customDomains/{customDomainName}` */
  async customDomainsDelete(params: CustomDomainParams, options: RequestOptions = {}): Promise<CustomDomain> {
    return this.q<CustomDomain>("DELETE", CUSTOM_DOMAIN, params, options);
  }

  /** `GET .../customDomains/{customDomainName}` */
  async customDomainsGet(params: CustomDomainParams, options: RequestOptions = {}): Promise<CustomDomain> {
    return this.q<CustomDomain>("GET", CUSTOM_DOMAIN, params, options);
  }

  /** `PUT .../customDomains/{customDomainName}` */
  async customDomainsCreate(
    params: CustomDomainParams,
    body: CustomDomainParameters,
    options: RequestOptions = {}
  ): Promise<CustomDomain> {
    return this.q<CustomDomain>("PUT", CUSTOM_DOMAIN, params, options, body);
  }

  /** `POST .../customDomains/{customDomainName}/disableCustomHttps` */
  async customDomainsDisableCustomHttps(
    params: CustomDomainParams,
    options: RequestOptions = {}
  ): Promise<CustomDomain> {
    return this.q<CustomDomain>("POST", `${CUSTOM_DOMAIN}/disableCustomHttps`, params, options);
  }

  /** `POST .../customDomains/{customDomainName}/enableCustomHttps` */
  async customDomainsEnableCustomHttps(
    params: CustomDomainParams,
    body?: CustomDomainHttpsParameters,
    options: RequestOptions = {}
  ): Promise<CustomDomain> {
    return this.q<CustomDomain>("POST", `${CUSTOM_DOMAIN}/enableCustomHttps`, params, options, body);
  }

  /** `POST .../endpoints/{endpointName}/load` */
  async endpointsLoadContent(
    params: EndpointParams,
    body: LoadParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.q<void>("POST", `${ENDPOINT}/load`, params, options, body);
  }

  /** `GET .../endpoints/{endpointName}/origins` */
  async originsListByEndpoint(params: EndpointParams, options: RequestOptions = {}): Promise<OriginListResult> {
    return this.q<OriginListResult>("GET", ORIGINS, params, options);
  }

  /** `GET .../origins/{originName}` */
  async originsGet(params: OriginParams, options: RequestOptions = {}): Promise<Origin> {
    return this.q<Origin>("GET", ORIGIN, params, options);
  }

  /** `PATCH .../origins/{originName}` */
  async originsUpdate(
    params: OriginParams,
    body: OriginUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Origin> {
    return this.q<Origin>("PATCH", ORIGIN, params, options, body);
  }

  /** `POST .../endpoints/{endpointName}/purge` */
  async endpointsPurgeContent(
    params: EndpointParams,
    body: PurgeParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.q<void>("POST", `${ENDPOINT}/purge`, params, options, body);
  }

  /** `POST .../endpoints/{endpointName}/start` */
  async endpointsStart(params: EndpointParams, options: RequestOptions = {}): Promise<Endpoint> {
    return this.q<Endpoint>("POST", `${ENDPOINT}/start`, params, options);
  }

  /** `POST .../endpoints/{endpointName}/stop` */
  async endpointsStop(params: EndpointParams, options: RequestOptions = {}): Promise<Endpoint> {
    return this.q<Endpoint>("POST", `${ENDPOINT}/stop`, params, options);
  }

  /** `POST .../endpoints/{endpointName}/validateCustomDomain` */
  async endpointsValidateCustomDomain(
    params: EndpointParams,
    body: ValidateCustomDomainInput,
    options: RequestOptions = {}
  ): Promise<ValidateCustomDomainOutput> {
    return this.q<ValidateCustomDomainOutput>(
      "POST",
      `${ENDPOINT}/validateCustomDomain`,
      params,
      options,
      body
    );
  }

  /** `POST .../profiles/{profileName}/generateSsoUri` */
  async profilesGenerateSsoUri(params: ProfileParams, options: RequestOptions = {}): Promise<SsoUri> {
    return this.q<SsoUri>("POST", `${PROFILE}/generateSsoUri`, params, options);
  }

  /** `POST .../profiles/{profileName}/getSupportedOptimizationTypes` */
  async profilesListSupportedOptimizationTypes(
    params: ProfileParams,
    options: RequestOptions = {}
  ): Promise<SupportedOptimizationTypesListResult> {
    return this.q<SupportedOptimizationTypesListResult>(
      "POST",
      `${PROFILE}/getSupportedOptimizationTypes`,
      params,
      options
    );
  }

  private async token(): Promise<string | undefined> {
    const raw = typeof this.k === "function" ? await this.k() : this.k;
    return raw === undefined ? undefined : safeToken(raw);
  }

  private delay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.d * (attempt + 1);
  }

  private async q<T>(
    method: string,
    path: string,
    params: PathParams,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, params, { "api-version": options.apiVersion ?? this.v });
    let payload: string | undefined;
    if (body !== undefined) {
      assertSafeJson(body);
      payload = JSON.stringify(body);
      assertPayloadSize(payload);
    }
    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.t);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      let secret: string | undefined;
      try {
        const headers = new Headers(this.h);
        headers.set("Accept", JSON_TYPE);
        secret = await this.token();
        if (secret) {
          headers.set("Authorization", `Bearer ${secret}`);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", JSON_TYPE);
        }
        const response = await this.f(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError("Malformed JSON response", response.status, null);
            }
            parsed = null;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.m) {
          await sleep(this.delay(response, attempt), options.signal);
          continue;
        }
        throw new ApiError(redact(`HTTP ${response.status} for ${method} ${path}`, secret), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.m) {
          if (error instanceof Error && !(error instanceof ApiError)) {
            const message = controller.signal.aborted ? "Request aborted" : error.message;
            throw new Error(redact(message, secret));
          }
          throw error;
        }
        await sleep(this.d * (attempt + 1), options.signal);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
