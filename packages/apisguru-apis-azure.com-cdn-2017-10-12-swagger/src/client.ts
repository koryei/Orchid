/**
 * Zero-dependency TypeScript SDK for the Azure CDN Management API
 * (`apisguru-apis-azure.com-cdn-2017-10-12-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * All path parameters, header values, query names and JSON payloads are
 * validated and sanitized before they reach the network.
 */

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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Cdn/checkNameAvailability",
    operationId: "CheckNameAvailabilityWithSubscription",
  },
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

/** Pricing tier of a CDN profile. */
export type SkuName =
  | "Standard_Verizon"
  | "Premium_Verizon"
  | "Custom_Verizon"
  | "Standard_Akamai"
  | "Standard_ChinaCdn"
  | "Premium_ChinaCdn"
  | "Standard_Microsoft";

/** Pricing tier of the CDN profile. */
export interface Sku {
  readonly name?: SkuName;
}

/** Enumeration of optimization scenarios for an endpoint. */
export type OptimizationType =
  | "GeneralWebDelivery"
  | "GeneralMediaStreaming"
  | "VideoOnDemandMediaStreaming"
  | "LargeFileDownload"
  | "DynamicSiteAcceleration";

/** How CDN caches requests that include query strings. */
export type QueryStringCachingBehavior =
  | "IgnoreQueryString"
  | "BypassCaching"
  | "UseQueryString"
  | "NotSet";

/** Provisioning state of a CDN resource. */
export type ProfileResourceState = "Creating" | "Active" | "Deleting" | "Disabled";

/** Resource state of a CDN endpoint. */
export type EndpointResourceState =
  | "Creating"
  | "Deleting"
  | "Running"
  | "Starting"
  | "Stopped"
  | "Stopping";

/** Resource state of a CDN origin or custom domain. */
export type SubResourceState = "Creating" | "Active" | "Deleting";

/** The core properties shared by every ARM resource. */
export interface ArmResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
}

/** Common shape of ARM collection responses. */
export interface PageResult<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
}

/** Properties of a CDN profile. */
export interface ProfileProperties {
  readonly provisioningState?: string;
  readonly resourceState?: ProfileResourceState;
}

/** CDN profile: a logical grouping of endpoints sharing provider and tier. */
export interface Profile extends ArmResource {
  readonly properties?: ProfileProperties;
  readonly sku: Sku;
}

/** Properties accepted when updating a profile. */
export interface ProfileUpdateParameters {
  readonly tags?: Record<string, string>;
}

/** Origin created together with an endpoint. */
export interface DeepCreatedOriginProperties {
  readonly hostName: string;
  readonly httpPort?: number;
  readonly httpsPort?: number;
}

/** Main origin added when creating an endpoint. */
export interface DeepCreatedOrigin {
  readonly name: string;
  readonly properties?: DeepCreatedOriginProperties;
}

/** Geo access filter applied to an endpoint. */
export interface GeoFilter {
  readonly relativePath: string;
  readonly action: "Block" | "Allow";
  readonly countryCodes: readonly string[];
}

/** Cache expiration parameters of a delivery rule action. */
export interface CacheExpirationActionParameters {
  readonly "@odata.type": "Microsoft.Azure.Cdn.Models.DeliveryRuleCacheExpirationActionParameters";
  readonly cacheBehavior: "BypassCache" | "Override" | "SetIfMissing";
  readonly cacheDuration?: string;
  readonly cacheType: "All";
}

/** An action of a delivery rule. */
export interface DeliveryRuleAction {
  readonly name: "CacheExpiration";
  readonly parameters?: CacheExpirationActionParameters;
}

/** URL path condition parameters of a delivery rule. */
export interface UrlPathConditionParameters {
  readonly "@odata.type": "Microsoft.Azure.Cdn.Models.DeliveryRuleUrlPathConditionParameters";
  readonly path: string;
  readonly matchType: "Literal" | "Wildcard";
}

/** URL file extension condition parameters of a delivery rule. */
export interface UrlFileExtensionConditionParameters {
  readonly "@odata.type": "Microsoft.Azure.Cdn.Models.DeliveryRuleUrlFileExtensionConditionParameters";
  readonly extensions: readonly string[];
}

/** A condition of a delivery rule. */
export interface DeliveryRuleCondition {
  readonly name: "UrlPath" | "UrlFileExtension";
  readonly parameters?: UrlPathConditionParameters | UrlFileExtensionConditionParameters;
}

/** A rule that specifies a set of actions and conditions. */
export interface DeliveryRule {
  readonly order: number;
  readonly actions: readonly DeliveryRuleAction[];
  readonly conditions?: readonly DeliveryRuleCondition[];
}

/** Delivery policy attached to an endpoint. */
export interface DeliveryPolicy {
  readonly description?: string;
  readonly rules: readonly DeliveryRule[];
}

/** Properties accepted when updating an endpoint. */
export interface EndpointPropertiesUpdateParameters {
  readonly contentTypesToCompress?: readonly string[];
  readonly deliveryPolicy?: DeliveryPolicy;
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

/** Properties of a CDN endpoint. */
export interface EndpointProperties extends EndpointPropertiesUpdateParameters {
  readonly hostName?: string;
  readonly origins: readonly DeepCreatedOrigin[];
  readonly provisioningState?: string;
  readonly resourceState?: EndpointResourceState;
}

/** CDN endpoint: the delivery entity of a profile. */
export interface Endpoint extends ArmResource {
  readonly properties?: EndpointProperties;
}

/** Properties accepted when creating or updating an endpoint. */
export interface EndpointUpdateParameters {
  readonly properties?: EndpointPropertiesUpdateParameters;
  readonly tags?: Record<string, string>;
}

/** Properties of an origin. */
export interface OriginProperties {
  readonly hostName: string;
  readonly httpPort?: number;
  readonly httpsPort?: number;
  readonly provisioningState?: string;
  readonly resourceState?: SubResourceState;
}

/** CDN origin: the source of content delivered through an endpoint. */
export interface Origin extends ArmResource {
  readonly properties?: OriginProperties;
}

/** Properties accepted when creating or updating an origin. */
export interface OriginPropertiesParameters {
  readonly hostName?: string;
  readonly httpPort?: number;
  readonly httpsPort?: number;
}

/** Origin update payload. */
export interface OriginUpdateParameters {
  readonly properties?: OriginPropertiesParameters;
}

/** Provisioning state of custom HTTPS on a custom domain. */
export type CustomHttpsProvisioningState = "Enabling" | "Enabled" | "Disabling" | "Disabled" | "Failed";

/** Properties of a custom domain. */
export interface CustomDomainProperties {
  readonly customHttpsProvisioningState?: CustomHttpsProvisioningState;
  readonly customHttpsProvisioningSubstate?: string;
  readonly hostName: string;
  readonly provisioningState?: string;
  readonly resourceState?: SubResourceState;
  readonly validationData?: string;
}

/** Custom domain: friendly host name mapped to the endpoint hostname. */
export interface CustomDomain extends ArmResource {
  readonly properties?: CustomDomainProperties;
}

/** Properties required to create a custom domain. */
export interface CustomDomainPropertiesParameters {
  readonly hostName: string;
}

/** Custom domain create payload. */
export interface CustomDomainParameters {
  readonly properties?: CustomDomainPropertiesParameters;
}

/** TLS extension protocol used for secure delivery. */
export type ProtocolType = "ServerNameIndication" | "IPBased";

/** CDN-managed certificate source parameters. */
export interface CdnCertificateSourceParameters {
  readonly "@odata.type": "#Microsoft.Azure.Cdn.Models.CdnCertificateSourceParameters";
  readonly certificateType: "Shared" | "Dedicated";
}

/** Key Vault certificate source parameters. */
export interface KeyVaultCertificateSourceParameters {
  readonly "@odata.type": "#Microsoft.Azure.Cdn.Models.KeyVaultCertificateSourceParameters";
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly vaultName: string;
  readonly secretName: string;
  readonly secretVersion: string;
  readonly updateRule: "NoAction";
  readonly deleteRule: "NoAction";
}

/** HTTPS parameters backed by a CDN managed certificate. */
export interface CdnManagedHttpsParameters {
  readonly certificateSource: "Cdn";
  readonly protocolType: ProtocolType;
  readonly certificateSourceParameters: CdnCertificateSourceParameters;
}

/** HTTPS parameters backed by a user Key Vault certificate. */
export interface UserManagedHttpsParameters {
  readonly certificateSource: "AzureKeyVault";
  readonly protocolType: ProtocolType;
  readonly certificateSourceParameters: KeyVaultCertificateSourceParameters;
}

/** JSON object that contains the properties to secure a custom domain. */
export type CustomDomainHttpsParameters = CdnManagedHttpsParameters | UserManagedHttpsParameters;

/** Resource type accepted by the name availability check. */
export type ResourceType = "Microsoft.Cdn/Profiles/Endpoints";

/** Input of the name availability API. */
export interface CheckNameAvailabilityInput {
  readonly name: string;
  readonly type: ResourceType;
}

/** Output of the name availability API. */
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

/** Parameters required for content load. */
export interface LoadParameters {
  readonly contentPaths: readonly string[];
}

/** Parameters required for content purge. */
export interface PurgeParameters {
  readonly contentPaths: readonly string[];
}

/** Output of the check resource usage API. */
export interface ResourceUsage {
  readonly currentValue?: number;
  readonly limit?: number;
  readonly resourceType?: string;
  readonly unit?: string;
}

/** CIDR IP address of an edge node. */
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

/** Properties of an edge node. */
export interface EdgeNodeProperties {
  readonly ipAddressGroups: readonly IpAddressGroup[];
}

/** Edge node: a global point of presence of the CDN. */
export interface EdgeNode extends ArmResource {
  readonly properties?: EdgeNodeProperties;
}

/** A CDN REST API operation. */
export interface Operation {
  readonly display?: {
    readonly operation?: string;
    readonly provider?: string;
    readonly resource?: string;
  };
  readonly name?: string;
}

/** The URI required to log in to the supplemental CDN portal. */
export interface SsoUri {
  readonly ssoUriValue?: string;
}

/** Supported optimization types for a profile. */
export interface SupportedOptimizationTypesListResult {
  readonly supportedOptimizationTypes?: readonly OptimizationType[];
}

/** Error response returned by the CDN service. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /** Async token source; concurrent callers share a single in-flight refresh. */
  tokenProvider?: () => Promise<string>;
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

/** Parameters addressing a subscription-scoped collection. */
export interface SubscriptionParams {
  readonly subscriptionId: string;
  readonly apiVersion?: string;
}

/** Parameters addressing a profile. */
export interface ProfileParams extends SubscriptionParams {
  readonly resourceGroupName: string;
  readonly profileName: string;
}

/** Parameters addressing an endpoint. */
export interface EndpointParams extends ProfileParams {
  readonly endpointName: string;
}

/** Parameters addressing an origin. */
export interface OriginParams extends EndpointParams {
  readonly originName: string;
}

/** Parameters addressing a custom domain. */
export interface CustomDomainParams extends EndpointParams {
  readonly customDomainName: string;
}

/** Parameters addressing a resource-group scoped collection. */
export interface ResourceGroupParams extends SubscriptionParams {
  readonly resourceGroupName: string;
}

/** Optional `api-version` for provider-level calls. */
export interface ApiVersionParams {
  readonly apiVersion?: string;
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
const DEFAULT_API_VERSION = "2017-10-12";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PROVIDER = "/providers/Microsoft.Cdn";

/** Maximum accepted length of a single path parameter. */
const MAX_SEGMENT_LENGTH = 256;
/** Maximum accepted length of a single header value. */
const MAX_HEADER_LENGTH = 4096;
/** Maximum accepted response body size in characters. */
const MAX_BODY_LENGTH = 8 * 1024 * 1024;
/** Maximum accepted JSON nesting depth. */
const MAX_JSON_DEPTH = 32;

const DANGEROUS_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const HEADER_NAME_PATTERN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const QUERY_NAME_PATTERN = /^[A-Za-z0-9_.\[\]-]+$/;
const CONTROL_CHARACTER_PATTERN = /[\u0000-\u001f\u007f]/;
const BEARER_PATTERN = /(bearer\s+)[A-Za-z0-9._~+/=-]+/gi;

/**
 * Reject CRLF/NUL and oversized values so callers can never inject extra
 * headers or request lines through a header value.
 */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (value.length > MAX_HEADER_LENGTH) {
    throw new Error("Header value exceeds the maximum accepted length");
  }
  return value;
}

/** Reject header names that are not RFC 7230 tokens. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME_PATTERN.test(name)) {
    throw new Error(`Invalid header name: ${name.slice(0, 32)}`);
  }
  return name;
}

/**
 * Validate and percent-encode one path parameter.
 *
 * Blocks `.`/`..` traversal, encoded traversal (`%2e%2e`), encoded slashes
 * (`%2f`, `%5c`), raw slashes/backslashes and control characters.
 */
export function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (value.length > MAX_SEGMENT_LENGTH) {
    throw new Error(`Path parameter exceeds the maximum accepted length: ${label}`);
  }
  if (CONTROL_CHARACTER_PATTERN.test(value)) {
    throw new Error(`Control character in path parameter: ${label}`);
  }
  const lowered = value.toLowerCase();
  if (
    lowered.includes("..") ||
    lowered.includes("%2e") ||
    lowered.includes("%2f") ||
    lowered.includes("%5c") ||
    value.includes("/") ||
    value.includes("\\")
  ) {
    throw new Error(`Path traversal blocked in path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

/** Reject prototype-polluting or malformed query parameter names. */
export function sanitizeQueryKey(key: string): string {
  if (!QUERY_NAME_PATTERN.test(key) || DANGEROUS_KEYS.has(key)) {
    throw new Error(`Invalid query parameter name: ${key.slice(0, 32)}`);
  }
  return key;
}

/** Reject control characters in query parameter values. */
export function sanitizeQueryValue(value: string): string {
  if (CONTROL_CHARACTER_PATTERN.test(value)) {
    throw new Error("Control character in query parameter value");
  }
  if (value.length > MAX_HEADER_LENGTH) {
    throw new Error("Query parameter value exceeds the maximum accepted length");
  }
  return value;
}

/**
 * Deep-copy a JSON value while dropping `__proto__`, `constructor` and
 * `prototype` keys and refusing pathologically nested payloads.
 */
export function sanitizeJson(value: unknown, depth = 0): unknown {
  if (depth > MAX_JSON_DEPTH) {
    throw new ApiError("JSON payload nesting too deep", 0, undefined);
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeJson(item, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const target: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
      if (DANGEROUS_KEYS.has(key)) {
        continue;
      }
      target[key] = sanitizeJson(source[key], depth + 1);
    }
    return target;
  }
  return value;
}

/** Replace bearer credentials and any known token with a redaction marker. */
export function redactSecrets(text: string, knownToken?: string): string {
  let output = text.replace(BEARER_PATTERN, "$1[redacted]");
  if (knownToken !== undefined && knownToken.length >= 4) {
    output = output.split(knownToken).join("[redacted]");
  }
  return output;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, redact: (value: string) => string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (text.length > MAX_BODY_LENGTH) {
    throw new ApiError("Response body exceeds the maximum accepted length", ok ? 200 : 0, undefined);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, redact(text));
    }
    return redact(text);
  }
  try {
    return sanitizeJson(parsed);
  } catch {
    throw new ApiError("Malformed JSON response: nesting too deep", ok ? 200 : 0, undefined);
  }
}

/**
 * Typed client for the Azure CDN Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const profiles = await client.profilesListAll({ subscriptionId: "sub" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private cachedToken: string | undefined;
  private refreshInFlight: Promise<string> | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.tokenProvider = options.tokenProvider;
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
        url.searchParams.set(sanitizeQueryKey(key), sanitizeQueryValue(String(value)));
      }
    }
    return url;
  }

  /** The bearer token in effect right now, if any. */
  currentToken(): string | undefined {
    return this.cachedToken ?? this.accessToken;
  }

  /**
   * Resolve the bearer token, coalescing concurrent refreshes so a burst of
   * parallel requests triggers exactly one provider invocation.
   */
  async resolveToken(): Promise<string | undefined> {
    if (!this.tokenProvider) {
      return this.accessToken;
    }
    if (this.cachedToken !== undefined) {
      return this.cachedToken;
    }
    if (this.refreshInFlight === undefined) {
      this.refreshInFlight = this.tokenProvider()
        .then((token) => {
          this.cachedToken = token;
          return token;
        })
        .finally(() => {
          this.refreshInFlight = undefined;
        });
    }
    return this.refreshInFlight;
  }

  /** `POST /providers/Microsoft.Cdn/checkNameAvailability` - check a globally unique resource name. */
  async checkNameAvailability(
    body: CheckNameAvailabilityInput,
    params: ApiVersionParams = {},
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityOutput> {
    return this.request<CheckNameAvailabilityOutput>(
      "POST",
      `${PROVIDER}/checkNameAvailability`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `GET /providers/Microsoft.Cdn/edgenodes` - list the global points of presence. */
  async edgeNodesList(
    params: ApiVersionParams = {},
    options: RequestOptions = {}
  ): Promise<PageResult<EdgeNode>> {
    return this.request<PageResult<EdgeNode>>(
      "GET",
      `${PROVIDER}/edgenodes`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.Cdn/operations` - list all available CDN REST API operations. */
  async operationsList(
    params: ApiVersionParams = {},
    options: RequestOptions = {}
  ): Promise<PageResult<Operation>> {
    return this.request<PageResult<Operation>>(
      "GET",
      `${PROVIDER}/operations`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/checkNameAvailability`. */
  async checkNameAvailabilityWithSubscription(
    params: SubscriptionParams,
    body: CheckNameAvailabilityInput,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityOutput> {
    return this.request<CheckNameAvailabilityOutput>(
      "POST",
      this.subscriptionPath(params) + "/checkNameAvailability",
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/checkResourceUsage`. */
  async resourceUsageList(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<PageResult<ResourceUsage>> {
    return this.request<PageResult<ResourceUsage>>(
      "POST",
      this.subscriptionPath(params) + "/checkResourceUsage",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/profiles` - list profiles in a subscription. */
  async profilesList(params: SubscriptionParams, options: RequestOptions = {}): Promise<PageResult<Profile>> {
    return this.request<PageResult<Profile>>(
      "GET",
      this.subscriptionPath(params) + "/profiles",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/validateProbe`. */
  async validateProbe(
    params: SubscriptionParams,
    body: ValidateProbeInput,
    options: RequestOptions = {}
  ): Promise<ValidateProbeOutput> {
    return this.request<ValidateProbeOutput>(
      "POST",
      this.subscriptionPath(params) + "/validateProbe",
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles` - list profiles in a resource group. */
  async profilesListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<PageResult<Profile>> {
    return this.request<PageResult<Profile>>(
      "GET",
      this.profilesCollectionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../profiles/{profileName}` - delete a profile and all of its sub-resources. */
  async profilesDelete(params: ProfileParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      this.profilePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../profiles/{profileName}` - get a profile. */
  async profilesGet(params: ProfileParams, options: RequestOptions = {}): Promise<Profile> {
    return this.request<Profile>(
      "GET",
      this.profilePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH .../profiles/{profileName}` - update a profile. */
  async profilesUpdate(
    params: ProfileParams,
    body: ProfileUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Profile> {
    return this.request<Profile>(
      "PATCH",
      this.profilePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PUT .../profiles/{profileName}` - create a profile. */
  async profilesCreate(params: ProfileParams, body: Profile, options: RequestOptions = {}): Promise<Profile> {
    return this.request<Profile>(
      "PUT",
      this.profilePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `POST .../profiles/{profileName}/checkResourceUsage` - quota and usage of endpoints under a profile. */
  async profilesListResourceUsage(
    params: ProfileParams,
    options: RequestOptions = {}
  ): Promise<PageResult<ResourceUsage>> {
    return this.request<PageResult<ResourceUsage>>(
      "POST",
      `${this.profilePath(params)}/checkResourceUsage`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../profiles/{profileName}/endpoints` - list endpoints of a profile. */
  async endpointsListByProfile(
    params: ProfileParams,
    options: RequestOptions = {}
  ): Promise<PageResult<Endpoint>> {
    return this.request<PageResult<Endpoint>>(
      "GET",
      `${this.profilePath(params)}/endpoints`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../endpoints/{endpointName}` - delete an endpoint. */
  async endpointsDelete(params: EndpointParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      this.endpointPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../endpoints/{endpointName}` - get an endpoint. */
  async endpointsGet(params: EndpointParams, options: RequestOptions = {}): Promise<Endpoint> {
    return this.request<Endpoint>(
      "GET",
      this.endpointPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH .../endpoints/{endpointName}` - update an endpoint. */
  async endpointsUpdate(
    params: EndpointParams,
    body: EndpointUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Endpoint> {
    return this.request<Endpoint>(
      "PATCH",
      this.endpointPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PUT .../endpoints/{endpointName}` - create an endpoint. */
  async endpointsCreate(
    params: EndpointParams,
    body: Endpoint,
    options: RequestOptions = {}
  ): Promise<Endpoint> {
    return this.request<Endpoint>(
      "PUT",
      this.endpointPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `POST .../endpoints/{endpointName}/checkResourceUsage` - quota and usage under an endpoint. */
  async endpointsListResourceUsage(
    params: EndpointParams,
    options: RequestOptions = {}
  ): Promise<PageResult<ResourceUsage>> {
    return this.request<PageResult<ResourceUsage>>(
      "POST",
      `${this.endpointPath(params)}/checkResourceUsage`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../endpoints/{endpointName}/customDomains` - list custom domains of an endpoint. */
  async customDomainsListByEndpoint(
    params: EndpointParams,
    options: RequestOptions = {}
  ): Promise<PageResult<CustomDomain>> {
    return this.request<PageResult<CustomDomain>>(
      "GET",
      `${this.endpointPath(params)}/customDomains`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../customDomains/{customDomainName}` - delete a custom domain. */
  async customDomainsDelete(params: CustomDomainParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      this.customDomainPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../customDomains/{customDomainName}` - get a custom domain. */
  async customDomainsGet(params: CustomDomainParams, options: RequestOptions = {}): Promise<CustomDomain> {
    return this.request<CustomDomain>(
      "GET",
      this.customDomainPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../customDomains/{customDomainName}` - create a custom domain. */
  async customDomainsCreate(
    params: CustomDomainParams,
    body: CustomDomainParameters,
    options: RequestOptions = {}
  ): Promise<CustomDomain> {
    return this.request<CustomDomain>(
      "PUT",
      this.customDomainPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `POST .../customDomains/{customDomainName}/disableCustomHttps` - disable HTTPS delivery. */
  async customDomainsDisableCustomHttps(
    params: CustomDomainParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      `${this.customDomainPath(params)}/disableCustomHttps`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../customDomains/{customDomainName}/enableCustomHttps` - enable HTTPS delivery. */
  async customDomainsEnableCustomHttps(
    params: CustomDomainParams,
    body?: CustomDomainHttpsParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      `${this.customDomainPath(params)}/enableCustomHttps`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `POST .../endpoints/{endpointName}/load` - pre-load content into the CDN. */
  async endpointsLoadContent(
    params: EndpointParams,
    body: LoadParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      `${this.endpointPath(params)}/load`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `GET .../endpoints/{endpointName}/origins` - list origins of an endpoint. */
  async originsListByEndpoint(
    params: EndpointParams,
    options: RequestOptions = {}
  ): Promise<PageResult<Origin>> {
    return this.request<PageResult<Origin>>(
      "GET",
      `${this.endpointPath(params)}/origins`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../origins/{originName}` - get an origin. */
  async originsGet(params: OriginParams, options: RequestOptions = {}): Promise<Origin> {
    return this.request<Origin>(
      "GET",
      this.originPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH .../origins/{originName}` - update an origin. */
  async originsUpdate(
    params: OriginParams,
    body: OriginUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Origin> {
    return this.request<Origin>(
      "PATCH",
      this.originPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `POST .../endpoints/{endpointName}/purge` - remove content from the CDN. */
  async endpointsPurgeContent(
    params: EndpointParams,
    body: PurgeParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      `${this.endpointPath(params)}/purge`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `POST .../endpoints/{endpointName}/start` - start a stopped endpoint. */
  async endpointsStart(params: EndpointParams, options: RequestOptions = {}): Promise<Endpoint> {
    return this.request<Endpoint>(
      "POST",
      `${this.endpointPath(params)}/start`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../endpoints/{endpointName}/stop` - stop a running endpoint. */
  async endpointsStop(params: EndpointParams, options: RequestOptions = {}): Promise<Endpoint> {
    return this.request<Endpoint>(
      "POST",
      `${this.endpointPath(params)}/stop`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../endpoints/{endpointName}/validateCustomDomain` - validate a custom domain mapping. */
  async endpointsValidateCustomDomain(
    params: EndpointParams,
    body: ValidateCustomDomainInput,
    options: RequestOptions = {}
  ): Promise<ValidateCustomDomainOutput> {
    return this.request<ValidateCustomDomainOutput>(
      "POST",
      `${this.endpointPath(params)}/validateCustomDomain`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `POST .../profiles/{profileName}/generateSsoUri` - generate the supplemental portal SSO URI. */
  async profilesGenerateSsoUri(params: ProfileParams, options: RequestOptions = {}): Promise<SsoUri> {
    return this.request<SsoUri>(
      "POST",
      `${this.profilePath(params)}/generateSsoUri`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../profiles/{profileName}/getSupportedOptimizationTypes` - optimization types for a profile. */
  async profilesListSupportedOptimizationTypes(
    params: ProfileParams,
    options: RequestOptions = {}
  ): Promise<SupportedOptimizationTypesListResult> {
    return this.request<SupportedOptimizationTypesListResult>(
      "POST",
      `${this.profilePath(params)}/getSupportedOptimizationTypes`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private subscriptionPath(params: SubscriptionParams): string {
    return `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}${PROVIDER}`;
  }

  private profilesCollectionPath(params: ResourceGroupParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      `${PROVIDER}/profiles`
    );
  }

  private profilePath(params: ProfileParams): string {
    return `${this.profilesCollectionPath(params)}/${encodeSegment(params.profileName, "profileName")}`;
  }

  private endpointPath(params: EndpointParams): string {
    return `${this.profilePath(params)}/endpoints/${encodeSegment(params.endpointName, "endpointName")}`;
  }

  private customDomainPath(params: CustomDomainParams): string {
    return (
      `${this.endpointPath(params)}/customDomains/` +
      `${encodeSegment(params.customDomainName, "customDomainName")}`
    );
  }

  private originPath(params: OriginParams): string {
    return `${this.endpointPath(params)}/origins/${encodeSegment(params.originName, "originName")}`;
  }

  private redactError(error: unknown, token: string | undefined): Error {
    if (error instanceof Error) {
      const safe = redactSecrets(error.message, token);
      if (error instanceof ApiError) {
        return new ApiError(safe, error.status, sanitizeJson(error.body));
      }
      return new Error(safe);
    }
    return new Error("Unknown error");
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const token = await this.resolveToken();
    const redact = (value: string): string => redactSecrets(value, token);
    const payload = body === undefined ? undefined : sanitizeJson(body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(payload);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok, redact);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(redact(`HTTP ${response.status} for ${method} ${path}`), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw this.redactError(error, token);
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw this.redactError(error, token);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw this.redactError(lastError, token);
    }
    throw new Error(redact(`Request failed: ${method} ${path}`));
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
