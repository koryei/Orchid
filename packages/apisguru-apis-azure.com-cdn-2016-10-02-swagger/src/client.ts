/**
 * Zero-dependency TypeScript SDK for the Azure CDN Resource Provider
 * (`apisguru-apis-azure.com-cdn-2016-10-02-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

import {
  TokenResolver,
  assertHttpProtocol,
  assertNoCredentials,
  assertPinnedOrigin,
  assertRelativePath,
  encodePathValue,
  redactSecret,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeJson,
  type TokenProvider,
} from "./security";
import type { RequestOptions } from "./types";

export type { RequestOptions } from "./types";
export type { TokenProvider } from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const CDN_PROVIDER = "/providers/Microsoft.Cdn";
const SUBSCRIPTIONS = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUPS = `${SUBSCRIPTIONS}/resourceGroups/{resourceGroupName}`;
const PROFILES = `${RESOURCE_GROUPS}/providers/Microsoft.Cdn/profiles`;
const PROFILE = `${PROFILES}/{profileName}`;
const ENDPOINTS = `${PROFILE}/endpoints`;
const ENDPOINT = `${ENDPOINTS}/{endpointName}`;
const CUSTOM_DOMAINS = `${ENDPOINT}/customDomains`;
const CUSTOM_DOMAIN = `${CUSTOM_DOMAINS}/{customDomainName}`;
const ORIGINS = `${ENDPOINT}/origins`;
const ORIGIN = `${ORIGINS}/{originName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: `${CDN_PROVIDER}/checkNameAvailability`, operationId: "CheckNameAvailability" },
  { method: "GET", path: `${CDN_PROVIDER}/edgenodes`, operationId: "EdgeNodes_List" },
  { method: "GET", path: `${CDN_PROVIDER}/operations`, operationId: "ListOperations" },
  { method: "POST", path: `${SUBSCRIPTIONS}/providers/Microsoft.Cdn/checkResourceUsage`, operationId: "ListResourceUsage" },
  { method: "GET", path: `${SUBSCRIPTIONS}/providers/Microsoft.Cdn/profiles`, operationId: "Profiles_List" },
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
  { method: "POST", path: `${PROFILE}/getSupportedOptimizationTypes`, operationId: "Profiles_GetSupportedOptimizationTypes" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** String map used by ARM resource tags. */
export type Tags = Record<string, string>;

/** The Resource definition shared by every ARM CDN resource. */
export interface Resource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Tags;
  readonly type?: string;
}

/** Type of CDN resource used in CheckNameAvailability. */
export type ResourceType = "Microsoft.Cdn/Profiles/Endpoints";

/** Input of CheckNameAvailability API. */
export interface CheckNameAvailabilityInput {
  readonly name: string;
  readonly type: ResourceType;
}

/** Output of check name availability API. */
export interface CheckNameAvailabilityOutput {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: string;
}

/** Error response indicating the CDN service could not process the request. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** The pricing tier of the CDN profile. */
export type SkuName =
  | "Standard_Verizon"
  | "Premium_Verizon"
  | "Custom_Verizon"
  | "Standard_Akamai"
  | "Standard_ChinaCdn";

/** The pricing tier (defines a CDN provider, feature list and rate). */
export interface Sku {
  readonly name?: SkuName;
}

/** Resource status of the profile. */
export type ProfileResourceState = "Creating" | "Active" | "Deleting" | "Disabled";

/** Properties required to create a profile. */
export interface ProfileProperties {
  readonly provisioningState?: string;
  readonly resourceState?: ProfileResourceState;
}

/** CDN profile: the top level resource of the CDN API. */
export interface Profile extends Resource {
  readonly properties?: ProfileProperties;
  readonly sku: Sku;
}

/** Properties required to update a profile. */
export interface ProfileUpdateParameters {
  readonly tags: Tags;
}

/** Result of the request to list profiles. */
export interface ProfileListResult {
  readonly nextLink?: string;
  readonly value?: readonly Profile[];
}

/** Scenario an endpoint can be optimized for. */
export type OptimizationType =
  | "GeneralWebDelivery"
  | "GeneralMediaStreaming"
  | "VideoOnDemandMediaStreaming"
  | "LargeFileDownload"
  | "DynamicSiteAcceleration";

/** Defines the query string caching behavior. */
export type QueryStringCachingBehavior = "IgnoreQueryString" | "BypassCaching" | "UseQueryString" | "NotSet";

/** Action of a geo filter. */
export type GeoFilterAction = "Block" | "Allow";

/** Rules defining user geo access within a CDN endpoint. */
export interface GeoFilter {
  readonly action: GeoFilterAction;
  readonly countryCodes: readonly string[];
  readonly relativePath: string;
}

/** Properties required to create an endpoint. */
export interface EndpointPropertiesUpdateParameters {
  readonly contentTypesToCompress?: readonly string[];
  readonly geoFilters?: readonly GeoFilter[];
  readonly isCompressionEnabled?: boolean;
  readonly isHttpAllowed?: boolean;
  readonly isHttpsAllowed?: boolean;
  readonly optimizationType?: OptimizationType;
  readonly originHostHeader?: string;
  readonly originPath?: string;
  readonly queryStringCachingBehavior?: QueryStringCachingBehavior;
}

/** Resource status of the endpoint. */
export type EndpointResourceState = "Creating" | "Deleting" | "Running" | "Starting" | "Stopped" | "Stopping";

/** Properties of the origin created on a CDN endpoint. */
export interface DeepCreatedOriginProperties {
  readonly hostName: string;
  readonly httpPort?: number;
  readonly httpsPort?: number;
}

/** Origin to be added when creating a CDN endpoint. */
export interface DeepCreatedOrigin {
  readonly name: string;
  readonly properties?: DeepCreatedOriginProperties;
}

/** Properties required to create an endpoint. */
export interface EndpointProperties extends EndpointPropertiesUpdateParameters {
  readonly hostName?: string;
  readonly origins: readonly DeepCreatedOrigin[];
  readonly provisioningState?: string;
  readonly resourceState?: EndpointResourceState;
}

/** CDN endpoint: the entity within a CDN profile. */
export interface Endpoint extends Resource {
  readonly properties?: EndpointProperties;
}

/** Properties required to create a new endpoint. */
export interface EndpointUpdateParameters {
  readonly properties?: EndpointPropertiesUpdateParameters;
  readonly tags?: Tags;
}

/** Result of the request to list endpoints. */
export interface EndpointListResult {
  readonly nextLink?: string;
  readonly value?: readonly Endpoint[];
}

/** Provisioning state of custom HTTPS of the custom domain. */
export type CustomHttpsProvisioningState = "Enabling" | "Enabled" | "Disabling" | "Disabled" | "Failed";

/** Resource status of the custom domain. */
export type CustomDomainResourceState = "Creating" | "Active" | "Deleting";

/** Properties of the custom domain. */
export interface CustomDomainProperties {
  readonly customHttpsProvisioningState?: CustomHttpsProvisioningState;
  readonly hostName: string;
  readonly provisioningState?: string;
  readonly resourceState?: CustomDomainResourceState;
  readonly validationData?: string;
}

/** Customer provided domain for branding purposes. */
export interface CustomDomain extends Resource {
  readonly properties?: CustomDomainProperties;
}

/** Properties of the custom domain to create. */
export interface CustomDomainPropertiesParameters {
  readonly hostName: string;
}

/** The customDomain JSON object required for creation or update. */
export interface CustomDomainParameters {
  readonly properties?: CustomDomainPropertiesParameters;
}

/** Result of the request to list custom domains. */
export interface CustomDomainListResult {
  readonly nextLink?: string;
  readonly value?: readonly CustomDomain[];
}

/** Parameters required for content load. */
export interface LoadParameters {
  readonly contentPaths: readonly string[];
}

/** Parameters required for content purge. */
export interface PurgeParameters {
  readonly contentPaths: readonly string[];
}

/** Input of the custom domain to be validated for DNS mapping. */
export interface ValidateCustomDomainInput {
  readonly hostName: string;
}

/** Output of custom domain validation. */
export interface ValidateCustomDomainOutput {
  readonly customDomainValidated?: boolean;
  readonly message?: string;
  readonly reason?: string;
}

/** Resource status of the origin. */
export type OriginResourceState = "Creating" | "Active" | "Deleting";

/** Properties of the origin to create. */
export interface OriginProperties {
  readonly hostName: string;
  readonly httpPort?: number;
  readonly httpsPort?: number;
  readonly provisioningState?: string;
  readonly resourceState?: OriginResourceState;
}

/** CDN origin: the source of the content delivered via CDN. */
export interface Origin extends Resource {
  readonly properties?: OriginProperties;
}

/** Result of the request to list origins. */
export interface OriginListResult {
  readonly nextLink?: string;
  readonly value?: readonly Origin[];
}

/** Properties of the origin to create or update. */
export interface OriginPropertiesParameters {
  readonly hostName?: string;
  readonly httpPort?: number;
  readonly httpsPort?: number;
}

/** Origin properties needed for creation or update. */
export interface OriginUpdateParameters {
  readonly properties?: OriginPropertiesParameters;
}

/** Output of check resource usage API. */
export interface ResourceUsage {
  readonly currentValue?: number;
  readonly limit?: number;
  readonly resourceType?: string;
  readonly unit?: string;
}

/** Result of the resource usage request. */
export interface ResourceUsageListResult {
  readonly nextLink?: string;
  readonly value?: readonly ResourceUsage[];
}

/** Display metadata of one CDN REST API operation. */
export interface OperationDisplay {
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** CDN REST API operation. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
}

/** Result of the request to list CDN operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** CIDR IP address. */
export interface CidrIpAddress {
  readonly baseIpAddress?: string;
  readonly prefixLength?: number;
}

/** CDN IP address group. */
export interface IpAddressGroup {
  readonly deliveryRegion?: string;
  readonly ipv4Addresses?: readonly CidrIpAddress[];
  readonly ipv6Addresses?: readonly CidrIpAddress[];
}

/** Properties of an edge node. */
export interface EdgeNodeProperties {
  readonly ipAddressGroups: readonly IpAddressGroup[];
}

/** Edge node of the CDN service. */
export interface EdgeNode extends Resource {
  readonly properties?: EdgeNodeProperties;
}

/** Result of the request to list CDN edge nodes. */
export interface EdgenodeResult {
  readonly nextLink?: string;
  readonly value?: readonly EdgeNode[];
}

/** SSO URI required to login to the supplemental portal. */
export interface SsoUri {
  readonly ssoUriValue?: string;
}

/** The result of the GetSupportedOptimizationTypes API. */
export interface SupportedOptimizationTypesResult {
  readonly supportedOptimizationTypes?: readonly OptimizationType[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /** Single-flight bearer token supplier used instead of `accessToken`. */
  tokenProvider?: TokenProvider;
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

/** Parameters shared by every operation (the ARM `api-version` query). */
export interface ApiVersionParams {
  apiVersion?: string;
}

/** Parameters addressing a subscription. */
export interface SubscriptionParams extends ApiVersionParams {
  subscriptionId: string;
}

/** Parameters addressing a resource group. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Parameters addressing a CDN profile. */
export interface ProfileParams extends ResourceGroupParams {
  profileName: string;
}

/** Parameters addressing a CDN endpoint. */
export interface EndpointParams extends ProfileParams {
  endpointName: string;
}

/** Parameters addressing a custom domain. */
export interface CustomDomainParams extends EndpointParams {
  customDomainName: string;
}

/** Parameters addressing an origin. */
export interface OriginParams extends EndpointParams {
  originName: string;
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
const DEFAULT_API_VERSION = "2016-10-02";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function fillPath(template: string, params: object): string {
  const values = params as Record<string, string | undefined>;
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = values[name];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(name, value);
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
 * Typed client for the Azure CDN Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const profiles = await client.profilesList({ subscriptionId: "sub" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly tokens: TokenResolver;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.tokens = new TokenResolver(options.accessToken, options.tokenProvider);
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = new URL(this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl);
    assertHttpProtocol(base);
    assertNoCredentials(base);
    const relative = path.startsWith("/") ? path : `/${path}`;
    assertRelativePath(relative);
    const url = new URL(`${base.origin}${base.pathname.replace(/\/$/, "")}${relative}`);
    assertHttpProtocol(url);
    assertNoCredentials(url);
    assertPinnedOrigin(url, base);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /providers/Microsoft.Cdn/checkNameAvailability` — check a globally unique resource name. */
  checkNameAvailability(
    params: ApiVersionParams,
    body: CheckNameAvailabilityInput,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityOutput> {
    return this.request("POST", `${CDN_PROVIDER}/checkNameAvailability`, params.apiVersion, body, options);
  }

  /** `GET /providers/Microsoft.Cdn/edgenodes` — list all edge nodes of the CDN service. */
  edgeNodesList(params: ApiVersionParams = {}, options: RequestOptions = {}): Promise<EdgenodeResult> {
    return this.request("GET", `${CDN_PROVIDER}/edgenodes`, params.apiVersion, undefined, options);
  }

  /** `GET /providers/Microsoft.Cdn/operations` — list the available CDN REST API operations. */
  listOperations(params: ApiVersionParams = {}, options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request("GET", `${CDN_PROVIDER}/operations`, params.apiVersion, undefined, options);
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/checkResourceUsage` — quota and usage. */
  listResourceUsage(params: SubscriptionParams, options: RequestOptions = {}): Promise<ResourceUsageListResult> {
    return this.request(
      "POST",
      `${fillPath(SUBSCRIPTIONS, params)}/providers/Microsoft.Cdn/checkResourceUsage`,
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/profiles` — profiles in a subscription. */
  profilesList(params: SubscriptionParams, options: RequestOptions = {}): Promise<ProfileListResult> {
    return this.request(
      "GET",
      `${fillPath(SUBSCRIPTIONS, params)}/providers/Microsoft.Cdn/profiles`,
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles` — profiles in a group. */
  profilesListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ProfileListResult> {
    return this.request("GET", fillPath(PROFILES, params), params.apiVersion, undefined, options);
  }

  /** `DELETE .../profiles/{profileName}` — delete a profile and all of its sub-resources. */
  profilesDelete(params: ProfileParams, options: RequestOptions = {}): Promise<void> {
    return this.request("DELETE", fillPath(PROFILE, params), params.apiVersion, undefined, options);
  }

  /** `GET .../profiles/{profileName}` — get a profile. */
  profilesGet(params: ProfileParams, options: RequestOptions = {}): Promise<Profile> {
    return this.request("GET", fillPath(PROFILE, params), params.apiVersion, undefined, options);
  }

  /** `PATCH .../profiles/{profileName}` — update an existing profile. */
  profilesUpdate(
    params: ProfileParams,
    body: ProfileUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Profile> {
    return this.request("PATCH", fillPath(PROFILE, params), params.apiVersion, body, options);
  }

  /** `PUT .../profiles/{profileName}` — create a new profile. */
  profilesCreate(params: ProfileParams, body: Profile, options: RequestOptions = {}): Promise<Profile> {
    return this.request("PUT", fillPath(PROFILE, params), params.apiVersion, body, options);
  }

  /** `POST .../profiles/{profileName}/checkResourceUsage` — quota and usage of a profile's endpoints. */
  profilesListResourceUsage(
    params: ProfileParams,
    options: RequestOptions = {}
  ): Promise<ResourceUsageListResult> {
    return this.request("POST", `${fillPath(PROFILE, params)}/checkResourceUsage`, params.apiVersion, undefined, options);
  }

  /** `GET .../profiles/{profileName}/endpoints` — list existing endpoints. */
  endpointsListByProfile(params: ProfileParams, options: RequestOptions = {}): Promise<EndpointListResult> {
    return this.request("GET", fillPath(ENDPOINTS, params), params.apiVersion, undefined, options);
  }

  /** `DELETE .../endpoints/{endpointName}` — delete an endpoint. */
  endpointsDelete(params: EndpointParams, options: RequestOptions = {}): Promise<void> {
    return this.request("DELETE", fillPath(ENDPOINT, params), params.apiVersion, undefined, options);
  }

  /** `GET .../endpoints/{endpointName}` — get an endpoint. */
  endpointsGet(params: EndpointParams, options: RequestOptions = {}): Promise<Endpoint> {
    return this.request("GET", fillPath(ENDPOINT, params), params.apiVersion, undefined, options);
  }

  /** `PATCH .../endpoints/{endpointName}` — update an endpoint (tags and origin host header). */
  endpointsUpdate(
    params: EndpointParams,
    body: EndpointUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Endpoint> {
    return this.request("PATCH", fillPath(ENDPOINT, params), params.apiVersion, body, options);
  }

  /** `PUT .../endpoints/{endpointName}` — create an endpoint. */
  endpointsCreate(params: EndpointParams, body: Endpoint, options: RequestOptions = {}): Promise<Endpoint> {
    return this.request("PUT", fillPath(ENDPOINT, params), params.apiVersion, body, options);
  }

  /** `POST .../endpoints/{endpointName}/checkResourceUsage` — quota and usage of an endpoint. */
  endpointsListResourceUsage(
    params: EndpointParams,
    options: RequestOptions = {}
  ): Promise<ResourceUsageListResult> {
    return this.request("POST", `${fillPath(ENDPOINT, params)}/checkResourceUsage`, params.apiVersion, undefined, options);
  }

  /** `GET .../endpoints/{endpointName}/customDomains` — list custom domains of an endpoint. */
  customDomainsListByEndpoint(
    params: EndpointParams,
    options: RequestOptions = {}
  ): Promise<CustomDomainListResult> {
    return this.request("GET", fillPath(CUSTOM_DOMAINS, params), params.apiVersion, undefined, options);
  }

  /** `DELETE .../customDomains/{customDomainName}` — delete a custom domain. */
  customDomainsDelete(
    params: CustomDomainParams,
    options: RequestOptions = {}
  ): Promise<CustomDomain | undefined> {
    return this.request("DELETE", fillPath(CUSTOM_DOMAIN, params), params.apiVersion, undefined, options);
  }

  /** `GET .../customDomains/{customDomainName}` — get a custom domain. */
  customDomainsGet(params: CustomDomainParams, options: RequestOptions = {}): Promise<CustomDomain> {
    return this.request("GET", fillPath(CUSTOM_DOMAIN, params), params.apiVersion, undefined, options);
  }

  /** `PUT .../customDomains/{customDomainName}` — create a custom domain. */
  customDomainsCreate(
    params: CustomDomainParams,
    body: CustomDomainParameters,
    options: RequestOptions = {}
  ): Promise<CustomDomain> {
    return this.request("PUT", fillPath(CUSTOM_DOMAIN, params), params.apiVersion, body, options);
  }

  /** `POST .../customDomains/{customDomainName}/disableCustomHttps` — disable HTTPS delivery. */
  customDomainsDisableCustomHttps(
    params: CustomDomainParams,
    options: RequestOptions = {}
  ): Promise<CustomDomain | undefined> {
    return this.request(
      "POST",
      `${fillPath(CUSTOM_DOMAIN, params)}/disableCustomHttps`,
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `POST .../customDomains/{customDomainName}/enableCustomHttps` — enable HTTPS delivery. */
  customDomainsEnableCustomHttps(
    params: CustomDomainParams,
    options: RequestOptions = {}
  ): Promise<CustomDomain | undefined> {
    return this.request(
      "POST",
      `${fillPath(CUSTOM_DOMAIN, params)}/enableCustomHttps`,
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `POST .../endpoints/{endpointName}/load` — pre-load content into the CDN. */
  endpointsLoadContent(
    params: EndpointParams,
    body: LoadParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request("POST", `${fillPath(ENDPOINT, params)}/load`, params.apiVersion, body, options);
  }

  /** `GET .../endpoints/{endpointName}/origins` — list origins of an endpoint. */
  originsListByEndpoint(params: EndpointParams, options: RequestOptions = {}): Promise<OriginListResult> {
    return this.request("GET", fillPath(ORIGINS, params), params.apiVersion, undefined, options);
  }

  /** `GET .../origins/{originName}` — get an origin. */
  originsGet(params: OriginParams, options: RequestOptions = {}): Promise<Origin> {
    return this.request("GET", fillPath(ORIGIN, params), params.apiVersion, undefined, options);
  }

  /** `PATCH .../origins/{originName}` — update an origin. */
  originsUpdate(
    params: OriginParams,
    body: OriginUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Origin> {
    return this.request("PATCH", fillPath(ORIGIN, params), params.apiVersion, body, options);
  }

  /** `POST .../endpoints/{endpointName}/purge` — remove content from the CDN. */
  endpointsPurgeContent(
    params: EndpointParams,
    body: PurgeParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request("POST", `${fillPath(ENDPOINT, params)}/purge`, params.apiVersion, body, options);
  }

  /** `POST .../endpoints/{endpointName}/start` — start a stopped endpoint. */
  endpointsStart(params: EndpointParams, options: RequestOptions = {}): Promise<Endpoint | undefined> {
    return this.request("POST", `${fillPath(ENDPOINT, params)}/start`, params.apiVersion, undefined, options);
  }

  /** `POST .../endpoints/{endpointName}/stop` — stop a running endpoint. */
  endpointsStop(params: EndpointParams, options: RequestOptions = {}): Promise<Endpoint | undefined> {
    return this.request("POST", `${fillPath(ENDPOINT, params)}/stop`, params.apiVersion, undefined, options);
  }

  /** `POST .../endpoints/{endpointName}/validateCustomDomain` — validate a custom domain mapping. */
  endpointsValidateCustomDomain(
    params: EndpointParams,
    body: ValidateCustomDomainInput,
    options: RequestOptions = {}
  ): Promise<ValidateCustomDomainOutput> {
    return this.request(
      "POST",
      `${fillPath(ENDPOINT, params)}/validateCustomDomain`,
      params.apiVersion,
      body,
      options
    );
  }

  /** `POST .../profiles/{profileName}/generateSsoUri` — generate the supplemental portal SSO URI. */
  profilesGenerateSsoUri(params: ProfileParams, options: RequestOptions = {}): Promise<SsoUri> {
    return this.request("POST", `${fillPath(PROFILE, params)}/generateSsoUri`, params.apiVersion, undefined, options);
  }

  /** `POST .../profiles/{profileName}/getSupportedOptimizationTypes` — supported optimization types. */
  profilesGetSupportedOptimizationTypes(
    params: ProfileParams,
    options: RequestOptions = {}
  ): Promise<SupportedOptimizationTypesResult> {
    return this.request(
      "POST",
      `${fillPath(PROFILE, params)}/getSupportedOptimizationTypes`,
      params.apiVersion,
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    apiVersion: string | undefined,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": apiVersion ?? this.apiVersion });
    const token = await this.tokens.resolve();
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    if (token !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
    }
    const payload = body === undefined ? undefined : JSON.stringify(sanitizeJson(body));
    if (payload !== undefined) {
      headers.set("Content-Type", "application/json");
    }
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      if (options.signal?.aborted === true) {
        controller.abort();
      }
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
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
        throw new ApiError(
          redactSecret(`HTTP ${response.status} for ${method} ${path}`, token),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (options.signal?.aborted === true) {
          throw error;
        }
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
    const header = response.headers.get("Retry-After") ?? "";
    const seconds = Number(header);
    if (header.length > 0 && Number.isFinite(seconds) && seconds >= 0) {
      return Math.min(seconds * 1000, 2_000);
    }
    const date = Date.parse(header);
    if (Number.isFinite(date)) {
      return Math.min(Math.max(date - Date.now(), 0), 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
