/**
 * Zero-dependency TypeScript SDK for the Azure CDN Management API
 * (`apisguru-apis-azure.com-cdn-2017-04-02-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

import type { TokenProvider } from "./oauth";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/providers/Microsoft.Cdn/checkNameAvailability", operationId: "CheckNameAvailability" },
  { method: "GET", path: "/providers/Microsoft.Cdn/edgenodes", operationId: "EdgeNodes_List" },
  { method: "GET", path: "/providers/Microsoft.Cdn/operations", operationId: "Operations_List" },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Cdn/checkResourceUsage",
    operationId: "ResourceUsage_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Cdn/profiles",
    operationId: "Profiles_List",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Cdn/validateProbe",
    operationId: "ValidateProbe",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles",
    operationId: "Profiles_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}",
    operationId: "Profiles_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}",
    operationId: "Profiles_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}",
    operationId: "Profiles_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}",
    operationId: "Profiles_Create",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/checkResourceUsage",
    operationId: "Profiles_ListResourceUsage",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints",
    operationId: "Endpoints_ListByProfile",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}",
    operationId: "Endpoints_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}",
    operationId: "Endpoints_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}",
    operationId: "Endpoints_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}",
    operationId: "Endpoints_Create",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/checkResourceUsage",
    operationId: "Endpoints_ListResourceUsage",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains",
    operationId: "CustomDomains_ListByEndpoint",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName}",
    operationId: "CustomDomains_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName}",
    operationId: "CustomDomains_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName}",
    operationId: "CustomDomains_Create",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName}/disableCustomHttps",
    operationId: "CustomDomains_DisableCustomHttps",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName}/enableCustomHttps",
    operationId: "CustomDomains_EnableCustomHttps",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/load",
    operationId: "Endpoints_LoadContent",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/origins",
    operationId: "Origins_ListByEndpoint",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/origins/{originName}",
    operationId: "Origins_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/origins/{originName}",
    operationId: "Origins_Update",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/purge",
    operationId: "Endpoints_PurgeContent",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/start",
    operationId: "Endpoints_Start",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/stop",
    operationId: "Endpoints_Stop",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/validateCustomDomain",
    operationId: "Endpoints_ValidateCustomDomain",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/generateSsoUri",
    operationId: "Profiles_GenerateSsoUri",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/getSupportedOptimizationTypes",
    operationId: "Profiles_ListSupportedOptimizationTypes",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The pricing tier of a CDN profile. */
export type SkuName =
  | "Standard_Verizon"
  | "Premium_Verizon"
  | "Custom_Verizon"
  | "Standard_Akamai"
  | "Standard_ChinaCdn";

/** Resource status of a CDN profile. */
export type ProfileResourceState = "Creating" | "Active" | "Deleting" | "Disabled";

/** Resource status of a CDN endpoint. */
export type EndpointResourceState = "Creating" | "Deleting" | "Running" | "Starting" | "Stopped" | "Stopping";

/** Resource status of a custom domain. */
export type CustomDomainResourceState = "Creating" | "Active" | "Deleting";

/** Resource status of an origin. */
export type OriginResourceState = "Creating" | "Active" | "Deleting";

/** Provisioning status of custom HTTPS on a custom domain. */
export type CustomHttpsProvisioningState = "Enabling" | "Enabled" | "Disabling" | "Disabled" | "Failed";

/** Step-by-step progress of the custom HTTPS provisioning process. */
export type CustomHttpsProvisioningSubstate =
  | "SubmittingDomainControlValidationRequest"
  | "PendingDomainControlValidationREquestApproval"
  | "DomainControlValidationRequestApproved"
  | "DomainControlValidationRequestRejected"
  | "DomainControlValidationRequestTimedOut"
  | "IssuingCertificate"
  | "DeployingCertificate"
  | "CertificateDeployed"
  | "DeletingCertificate"
  | "CertificateDeleted";

/** Scenario an endpoint optimizes for. */
export type OptimizationType =
  | "GeneralWebDelivery"
  | "GeneralMediaStreaming"
  | "VideoOnDemandMediaStreaming"
  | "LargeFileDownload"
  | "DynamicSiteAcceleration";

/** How the CDN caches requests that include query strings. */
export type QueryStringCachingBehavior = "IgnoreQueryString" | "BypassCaching" | "UseQueryString" | "NotSet";

/** CDN resource type accepted by the name availability check. */
export type ResourceType = "Microsoft.Cdn/Profiles/Endpoints";

/** Action of a geo filter. */
export type GeoFilterActions = "Block" | "Allow";

/** The core properties of an ARM resource. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** An ARM tracked top level resource. */
export interface TrackedResource extends Resource {
  readonly location: string;
  readonly tags?: Readonly<Record<string, string>>;
}

/** An ARM proxy resource. */
export interface ProxyResource extends Resource {}

/** The pricing tier of the CDN profile. */
export interface Sku {
  readonly name?: SkuName;
}

/** A CIDR IP address. */
export interface CidrIpAddress {
  readonly baseIpAddress?: string;
  readonly prefixLength?: number;
}

/** A group of IP addresses for one delivery region. */
export interface IpAddressGroup {
  readonly deliveryRegion?: string;
  readonly ipv4Addresses?: readonly CidrIpAddress[];
  readonly ipv6Addresses?: readonly CidrIpAddress[];
}

/** A global Point of Presence used to deliver CDN content. */
export interface EdgeNodeProperties {
  readonly ipAddressGroups: readonly IpAddressGroup[];
}

/** An edge node resource. */
export interface EdgeNode extends ProxyResource {
  readonly properties?: EdgeNodeProperties;
}

/** Result of the request to list CDN edge nodes. */
export interface EdgenodeResult {
  readonly nextLink?: string;
  readonly value?: readonly EdgeNode[];
}

/** Display metadata of one CDN operation. */
export interface OperationDisplay {
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** A CDN REST API operation. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
}

/** Result of the request to list CDN operations. */
export interface OperationsListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** Output of the check resource usage API. */
export interface ResourceUsage {
  readonly currentValue?: number;
  readonly limit?: number;
  readonly resourceType?: string;
  readonly unit?: string;
}

/** Result of the check resource usage API. */
export interface ResourceUsageListResult {
  readonly nextLink?: string;
  readonly value?: readonly ResourceUsage[];
}

/** Properties of a CDN profile. */
export interface ProfileProperties {
  readonly provisioningState?: string;
  readonly resourceState?: ProfileResourceState;
}

/** A logical grouping of endpoints sharing provider and pricing tier. */
export interface Profile extends TrackedResource {
  readonly properties?: ProfileProperties;
  readonly sku: Sku;
}

/** Result of the request to list profiles. */
export interface ProfileListResult {
  readonly nextLink?: string;
  readonly value?: readonly Profile[];
}

/** Properties required to update a profile. */
export interface ProfileUpdateParameters {
  readonly tags?: Readonly<Record<string, string>>;
}

/** The URI required to log in to the supplemental portal. */
export interface SsoUri {
  readonly ssoUriValue?: string;
}

/** The result of the supported optimization types API. */
export interface SupportedOptimizationTypesListResult {
  readonly supportedOptimizationTypes?: readonly OptimizationType[];
}

/** Properties of a deep created origin. */
export interface DeepCreatedOriginProperties {
  readonly hostName: string;
  readonly httpPort?: number;
  readonly httpsPort?: number;
}

/** The main origin added when creating an endpoint. */
export interface DeepCreatedOrigin {
  readonly name: string;
  readonly properties?: DeepCreatedOriginProperties;
}

/** Rules defining a user's geo access within an endpoint. */
export interface GeoFilter {
  readonly relativePath: string;
  readonly action: GeoFilterActions;
  readonly countryCodes: readonly string[];
}

/** Endpoint properties accepted on create or update. */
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

/** Full endpoint properties. */
export interface EndpointProperties extends EndpointPropertiesUpdateParameters {
  readonly hostName?: string;
  readonly origins: readonly DeepCreatedOrigin[];
  readonly provisioningState?: string;
  readonly resourceState?: EndpointResourceState;
}

/** A CDN endpoint. */
export interface Endpoint extends TrackedResource {
  readonly properties?: EndpointProperties;
}

/** Result of the request to list endpoints. */
export interface EndpointListResult {
  readonly nextLink?: string;
  readonly value?: readonly Endpoint[];
}

/** Properties required to create or update an endpoint. */
export interface EndpointUpdateParameters {
  readonly properties?: EndpointPropertiesUpdateParameters;
  readonly tags?: Readonly<Record<string, string>>;
}

/** Parameters required for content load. */
export interface LoadParameters {
  readonly contentPaths: readonly string[];
}

/** Parameters required for content purge. */
export interface PurgeParameters {
  readonly contentPaths: readonly string[];
}

/** Input of the custom domain validation API. */
export interface ValidateCustomDomainInput {
  readonly hostName: string;
}

/** Output of the custom domain validation API. */
export interface ValidateCustomDomainOutput {
  readonly customDomainValidated?: boolean;
  readonly message?: string;
  readonly reason?: string;
}

/** Properties of a custom domain. */
export interface CustomDomainProperties {
  readonly customHttpsProvisioningState?: CustomHttpsProvisioningState;
  readonly customHttpsProvisioningSubstate?: CustomHttpsProvisioningSubstate;
  readonly hostName: string;
  readonly provisioningState?: string;
  readonly resourceState?: CustomDomainResourceState;
  readonly validationData?: string;
}

/** A friendly domain name mapped to an endpoint hostname. */
export interface CustomDomain extends ProxyResource {
  readonly properties?: CustomDomainProperties;
}

/** Result of the request to list custom domains. */
export interface CustomDomainListResult {
  readonly nextLink?: string;
  readonly value?: readonly CustomDomain[];
}

/** Properties required to create a custom domain. */
export interface CustomDomainPropertiesParameters {
  readonly hostName: string;
}

/** The custom domain JSON object required for creation or update. */
export interface CustomDomainParameters {
  readonly properties?: CustomDomainPropertiesParameters;
}

/** Properties of an origin. */
export interface OriginProperties {
  readonly hostName: string;
  readonly httpPort?: number;
  readonly httpsPort?: number;
  readonly provisioningState?: string;
  readonly resourceState?: OriginResourceState;
}

/** Properties accepted when creating or updating an origin. */
export interface OriginPropertiesParameters {
  readonly hostName?: string;
  readonly httpPort?: number;
  readonly httpsPort?: number;
}

/** The source of content delivered via CDN. */
export interface Origin extends TrackedResource {
  readonly properties?: OriginProperties;
}

/** Result of the request to list origins. */
export interface OriginListResult {
  readonly nextLink?: string;
  readonly value?: readonly Origin[];
}

/** Origin properties needed for creation or update. */
export interface OriginUpdateParameters {
  readonly properties?: OriginPropertiesParameters;
}

/** Input of the check name availability API. */
export interface CheckNameAvailabilityInput {
  readonly name: string;
  readonly type: ResourceType;
}

/** Output of the check name availability API. */
export interface CheckNameAvailabilityOutput {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: string;
}

/** Input of the validate probe API. */
export interface ValidateProbeInput {
  readonly probeURL: string;
}

/** Output of the validate probe API. */
export interface ValidateProbeOutput {
  readonly errorCode?: string;
  readonly isValid?: boolean;
  readonly message?: string;
}

/** CDN error response describing why an operation failed. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /** Single-flight OAuth token source used instead of a static `accessToken`. */
  tokenProvider?: TokenProvider;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Overall budget across every retry attempt in milliseconds (default unlimited). */
  deadlineMs?: number;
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

/** Query options shared by every operation. */
export interface ApiVersionParams {
  apiVersion?: string;
}

/** Options accepted by subscription-scoped operations. */
export interface SubscriptionParams extends ApiVersionParams {
  subscriptionId: string;
}

/** Options accepted by resource-group-scoped operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Options accepted by profile-scoped operations. */
export interface ProfileParams extends ResourceGroupParams {
  profileName: string;
}

/** Options accepted by endpoint-scoped operations. */
export interface EndpointParams extends ProfileParams {
  endpointName: string;
}

/** Options accepted by custom domain operations. */
export interface CustomDomainParams extends EndpointParams {
  customDomainName: string;
}

/** Options accepted by origin operations. */
export interface OriginParams extends EndpointParams {
  originName: string;
}

/** Options accepted by `checkNameAvailability`. */
export interface CheckNameAvailabilityParams extends ApiVersionParams {
  body: CheckNameAvailabilityInput;
}

/** Options accepted by `validateProbe`. */
export interface ValidateProbeParams extends SubscriptionParams {
  body: ValidateProbeInput;
}

/** Options accepted by `profilesUpdate`. */
export interface ProfilesUpdateParams extends ProfileParams {
  body: ProfileUpdateParameters;
}

/** Options accepted by `profilesCreate`. */
export interface ProfilesCreateParams extends ProfileParams {
  body: Profile;
}

/** Options accepted by `endpointsUpdate`. */
export interface EndpointsUpdateParams extends EndpointParams {
  body: EndpointUpdateParameters;
}

/** Options accepted by `endpointsCreate`. */
export interface EndpointsCreateParams extends EndpointParams {
  body: Endpoint;
}

/** Options accepted by `endpointsLoadContent`. */
export interface EndpointsLoadContentParams extends EndpointParams {
  body: LoadParameters;
}

/** Options accepted by `endpointsPurgeContent`. */
export interface EndpointsPurgeContentParams extends EndpointParams {
  body: PurgeParameters;
}

/** Options accepted by `endpointsValidateCustomDomain`. */
export interface EndpointsValidateCustomDomainParams extends EndpointParams {
  body: ValidateCustomDomainInput;
}

/** Options accepted by `customDomainsCreate`. */
export interface CustomDomainsCreateParams extends CustomDomainParams {
  body: CustomDomainParameters;
}

/** Options accepted by `originsUpdate`. */
export interface OriginsUpdateParams extends OriginParams {
  body: OriginUpdateParameters;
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
const DEFAULT_API_VERSION = "2017-04-02";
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
 * Typed client for the Azure CDN Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const profiles = await client.profilesListByResourceGroup({ subscriptionId, resourceGroupName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly tokenProvider: TokenProvider | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly deadlineMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.tokenProvider = options.tokenProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.deadlineMs = options.deadlineMs ?? Number.POSITIVE_INFINITY;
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

  private subscriptionPath(params: SubscriptionParams): string {
    return `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}`;
  }

  private resourceGroupPath(params: ResourceGroupParams): string {
    return (
      `${this.subscriptionPath(params)}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}`
    );
  }

  private profilePath(params: ProfileParams): string {
    return `${this.resourceGroupPath(params)}/providers/Microsoft.Cdn/profiles/${encodeSegment(params.profileName, "profileName")}`;
  }

  private endpointPath(params: EndpointParams): string {
    return `${this.profilePath(params)}/endpoints/${encodeSegment(params.endpointName, "endpointName")}`;
  }

  private customDomainPath(params: CustomDomainParams): string {
    return `${this.endpointPath(params)}/customDomains/${encodeSegment(params.customDomainName, "customDomainName")}`;
  }

  private originPath(params: OriginParams): string {
    return `${this.endpointPath(params)}/origins/${encodeSegment(params.originName, "originName")}`;
  }

  /** `POST /providers/Microsoft.Cdn/checkNameAvailability` — check a resource name. */
  async checkNameAvailability(
    params: CheckNameAvailabilityParams,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityOutput> {
    return this.request<CheckNameAvailabilityOutput>(
      "POST",
      "/providers/Microsoft.Cdn/checkNameAvailability",
      params.apiVersion,
      params.body,
      options
    );
  }

  /** `GET /providers/Microsoft.Cdn/edgenodes` — list the global POP locations. */
  async edgeNodesList(params: ApiVersionParams = {}, options: RequestOptions = {}): Promise<EdgenodeResult> {
    return this.request<EdgenodeResult>("GET", "/providers/Microsoft.Cdn/edgenodes", params.apiVersion, undefined, options);
  }

  /** `GET /providers/Microsoft.Cdn/operations` — list the available CDN REST operations. */
  async operationsList(params: ApiVersionParams = {}, options: RequestOptions = {}): Promise<OperationsListResult> {
    return this.request<OperationsListResult>(
      "GET",
      "/providers/Microsoft.Cdn/operations",
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/checkResourceUsage` — quota and usage. */
  async resourceUsageList(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ResourceUsageListResult> {
    return this.request<ResourceUsageListResult>(
      "POST",
      `${this.subscriptionPath(params)}/providers/Microsoft.Cdn/checkResourceUsage`,
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/profiles` — profiles in a subscription. */
  async profilesList(params: SubscriptionParams, options: RequestOptions = {}): Promise<ProfileListResult> {
    return this.request<ProfileListResult>(
      "GET",
      `${this.subscriptionPath(params)}/providers/Microsoft.Cdn/profiles`,
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/validateProbe` — validate a probe path. */
  async validateProbe(params: ValidateProbeParams, options: RequestOptions = {}): Promise<ValidateProbeOutput> {
    return this.request<ValidateProbeOutput>(
      "POST",
      `${this.subscriptionPath(params)}/providers/Microsoft.Cdn/validateProbe`,
      params.apiVersion,
      params.body,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles` — profiles in a group. */
  async profilesListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ProfileListResult> {
    return this.request<ProfileListResult>(
      "GET",
      `${this.resourceGroupPath(params)}/providers/Microsoft.Cdn/profiles`,
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `DELETE .../profiles/{profileName}` — delete a profile and all sub-resources. */
  async profilesDelete(params: ProfileParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", this.profilePath(params), params.apiVersion, undefined, options);
  }

  /** `GET .../profiles/{profileName}` — get one profile. */
  async profilesGet(params: ProfileParams, options: RequestOptions = {}): Promise<Profile> {
    return this.request<Profile>("GET", this.profilePath(params), params.apiVersion, undefined, options);
  }

  /** `PATCH .../profiles/{profileName}` — update a profile. */
  async profilesUpdate(params: ProfilesUpdateParams, options: RequestOptions = {}): Promise<Profile> {
    return this.request<Profile>("PATCH", this.profilePath(params), params.apiVersion, params.body, options);
  }

  /** `PUT .../profiles/{profileName}` — create a profile. */
  async profilesCreate(params: ProfilesCreateParams, options: RequestOptions = {}): Promise<Profile> {
    return this.request<Profile>("PUT", this.profilePath(params), params.apiVersion, params.body, options);
  }

  /** `POST .../profiles/{profileName}/checkResourceUsage` — endpoint quota and usage. */
  async profilesListResourceUsage(
    params: ProfileParams,
    options: RequestOptions = {}
  ): Promise<ResourceUsageListResult> {
    return this.request<ResourceUsageListResult>(
      "POST",
      `${this.profilePath(params)}/checkResourceUsage`,
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `GET .../profiles/{profileName}/endpoints` — endpoints of a profile. */
  async endpointsListByProfile(params: ProfileParams, options: RequestOptions = {}): Promise<EndpointListResult> {
    return this.request<EndpointListResult>(
      "GET",
      `${this.profilePath(params)}/endpoints`,
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `DELETE .../endpoints/{endpointName}` — delete an endpoint. */
  async endpointsDelete(params: EndpointParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", this.endpointPath(params), params.apiVersion, undefined, options);
  }

  /** `GET .../endpoints/{endpointName}` — get one endpoint. */
  async endpointsGet(params: EndpointParams, options: RequestOptions = {}): Promise<Endpoint> {
    return this.request<Endpoint>("GET", this.endpointPath(params), params.apiVersion, undefined, options);
  }

  /** `PATCH .../endpoints/{endpointName}` — update an endpoint. */
  async endpointsUpdate(params: EndpointsUpdateParams, options: RequestOptions = {}): Promise<Endpoint> {
    return this.request<Endpoint>("PATCH", this.endpointPath(params), params.apiVersion, params.body, options);
  }

  /** `PUT .../endpoints/{endpointName}` — create an endpoint. */
  async endpointsCreate(params: EndpointsCreateParams, options: RequestOptions = {}): Promise<Endpoint> {
    return this.request<Endpoint>("PUT", this.endpointPath(params), params.apiVersion, params.body, options);
  }

  /** `POST .../endpoints/{endpointName}/checkResourceUsage` — geo filter and custom domain usage. */
  async endpointsListResourceUsage(
    params: EndpointParams,
    options: RequestOptions = {}
  ): Promise<ResourceUsageListResult> {
    return this.request<ResourceUsageListResult>(
      "POST",
      `${this.endpointPath(params)}/checkResourceUsage`,
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `GET .../endpoints/{endpointName}/customDomains` — custom domains of an endpoint. */
  async customDomainsListByEndpoint(
    params: EndpointParams,
    options: RequestOptions = {}
  ): Promise<CustomDomainListResult> {
    return this.request<CustomDomainListResult>(
      "GET",
      `${this.endpointPath(params)}/customDomains`,
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `DELETE .../customDomains/{customDomainName}` — delete a custom domain. */
  async customDomainsDelete(
    params: CustomDomainParams,
    options: RequestOptions = {}
  ): Promise<CustomDomain | undefined> {
    return this.request<CustomDomain | undefined>(
      "DELETE",
      this.customDomainPath(params),
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `GET .../customDomains/{customDomainName}` — get one custom domain. */
  async customDomainsGet(params: CustomDomainParams, options: RequestOptions = {}): Promise<CustomDomain> {
    return this.request<CustomDomain>("GET", this.customDomainPath(params), params.apiVersion, undefined, options);
  }

  /** `PUT .../customDomains/{customDomainName}` — create a custom domain. */
  async customDomainsCreate(
    params: CustomDomainsCreateParams,
    options: RequestOptions = {}
  ): Promise<CustomDomain> {
    return this.request<CustomDomain>(
      "PUT",
      this.customDomainPath(params),
      params.apiVersion,
      params.body,
      options
    );
  }

  /** `POST .../customDomains/{customDomainName}/disableCustomHttps` — disable HTTPS delivery. */
  async customDomainsDisableCustomHttps(
    params: CustomDomainParams,
    options: RequestOptions = {}
  ): Promise<CustomDomain | undefined> {
    return this.request<CustomDomain | undefined>(
      "POST",
      `${this.customDomainPath(params)}/disableCustomHttps`,
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `POST .../customDomains/{customDomainName}/enableCustomHttps` — enable HTTPS delivery. */
  async customDomainsEnableCustomHttps(
    params: CustomDomainParams,
    options: RequestOptions = {}
  ): Promise<CustomDomain | undefined> {
    return this.request<CustomDomain | undefined>(
      "POST",
      `${this.customDomainPath(params)}/enableCustomHttps`,
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `POST .../endpoints/{endpointName}/load` — pre-load content into the CDN. */
  async endpointsLoadContent(
    params: EndpointsLoadContentParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      `${this.endpointPath(params)}/load`,
      params.apiVersion,
      params.body,
      options
    );
  }

  /** `GET .../endpoints/{endpointName}/origins` — origins of an endpoint. */
  async originsListByEndpoint(params: EndpointParams, options: RequestOptions = {}): Promise<OriginListResult> {
    return this.request<OriginListResult>(
      "GET",
      `${this.endpointPath(params)}/origins`,
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `GET .../origins/{originName}` — get one origin. */
  async originsGet(params: OriginParams, options: RequestOptions = {}): Promise<Origin> {
    return this.request<Origin>("GET", this.originPath(params), params.apiVersion, undefined, options);
  }

  /** `PATCH .../origins/{originName}` — update an origin. */
  async originsUpdate(params: OriginsUpdateParams, options: RequestOptions = {}): Promise<Origin> {
    return this.request<Origin>("PATCH", this.originPath(params), params.apiVersion, params.body, options);
  }

  /** `POST .../endpoints/{endpointName}/purge` — remove content from the CDN. */
  async endpointsPurgeContent(
    params: EndpointsPurgeContentParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      `${this.endpointPath(params)}/purge`,
      params.apiVersion,
      params.body,
      options
    );
  }

  /** `POST .../endpoints/{endpointName}/start` — start a stopped endpoint. */
  async endpointsStart(params: EndpointParams, options: RequestOptions = {}): Promise<Endpoint> {
    return this.request<Endpoint>(
      "POST",
      `${this.endpointPath(params)}/start`,
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `POST .../endpoints/{endpointName}/stop` — stop a running endpoint. */
  async endpointsStop(params: EndpointParams, options: RequestOptions = {}): Promise<Endpoint> {
    return this.request<Endpoint>(
      "POST",
      `${this.endpointPath(params)}/stop`,
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `POST .../endpoints/{endpointName}/validateCustomDomain` — validate DNS mapping. */
  async endpointsValidateCustomDomain(
    params: EndpointsValidateCustomDomainParams,
    options: RequestOptions = {}
  ): Promise<ValidateCustomDomainOutput> {
    return this.request<ValidateCustomDomainOutput>(
      "POST",
      `${this.endpointPath(params)}/validateCustomDomain`,
      params.apiVersion,
      params.body,
      options
    );
  }

  /** `POST .../profiles/{profileName}/generateSsoUri` — SSO URI for the supplemental portal. */
  async profilesGenerateSsoUri(params: ProfileParams, options: RequestOptions = {}): Promise<SsoUri> {
    return this.request<SsoUri>(
      "POST",
      `${this.profilePath(params)}/generateSsoUri`,
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `POST .../profiles/{profileName}/getSupportedOptimizationTypes` — supported optimization types. */
  async profilesListSupportedOptimizationTypes(
    params: ProfileParams,
    options: RequestOptions = {}
  ): Promise<SupportedOptimizationTypesListResult> {
    return this.request<SupportedOptimizationTypesListResult>(
      "POST",
      `${this.profilePath(params)}/getSupportedOptimizationTypes`,
      params.apiVersion,
      undefined,
      options
    );
  }

  private async resolveBearer(): Promise<string | undefined> {
    if (this.tokenProvider !== undefined) {
      return this.tokenProvider.getAccessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    path: string,
    apiVersion: string | undefined,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": apiVersion ?? this.apiVersion });
    const deadline = Date.now() + this.deadlineMs;
    let lastError: unknown = null;
    let refreshed = false;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (options.signal?.aborted) {
        throw new Error("Request aborted by caller");
      }
      const remaining = deadline - Date.now();
      if (remaining <= 0) {
        if (lastError instanceof Error) {
          throw lastError;
        }
        throw new Error(`Request deadline exceeded after ${this.deadlineMs}ms`);
      }
      const timeout = Math.min(this.timeoutMs, remaining);
      const bearer = await this.resolveBearer();
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, timeout);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (bearer !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(bearer)}`);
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
        if (response.status === 401 && this.tokenProvider !== undefined && !refreshed && attempt < this.maxRetries) {
          refreshed = true;
          this.tokenProvider.invalidate();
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
        if (controller.signal.aborted) {
          throw new Error(timedOut ? `Request timed out after ${timeout}ms` : "Request aborted by caller");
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
