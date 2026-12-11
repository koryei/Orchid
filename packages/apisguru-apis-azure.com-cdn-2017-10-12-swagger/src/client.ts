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

/**
 * Compact `METHOD path operationId` table. Kept as one delimited string so the
 * minified bundle only pays for the data, not for repeated object keys.
 */
const ROUTE_TABLE = `POST /providers/Microsoft.Cdn/checkNameAvailability CheckNameAvailability
GET /providers/Microsoft.Cdn/edgenodes EdgeNodes_List
GET /providers/Microsoft.Cdn/operations Operations_List
POST /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/checkNameAvailability CheckNameAvailabilityWithSubscription
POST /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/checkResourceUsage ResourceUsage_List
GET /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/profiles Profiles_List
POST /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/validateProbe ValidateProbe
GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles Profiles_ListByResourceGroup
DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName} Profiles_Delete
GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName} Profiles_Get
PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName} Profiles_Update
PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName} Profiles_Create
POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/checkResourceUsage Profiles_ListResourceUsage
GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints Endpoints_ListByProfile
DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName} Endpoints_Delete
GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName} Endpoints_Get
PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName} Endpoints_Update
PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName} Endpoints_Create
POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/checkResourceUsage Endpoints_ListResourceUsage
GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains CustomDomains_ListByEndpoint
DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName} CustomDomains_Delete
GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName} CustomDomains_Get
PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName} CustomDomains_Create
POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName}/disableCustomHttps CustomDomains_DisableCustomHttps
POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName}/enableCustomHttps CustomDomains_EnableCustomHttps
POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/load Endpoints_LoadContent
GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/origins Origins_ListByEndpoint
GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/origins/{originName} Origins_Get
PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/origins/{originName} Origins_Update
POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/purge Endpoints_PurgeContent
POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/start Endpoints_Start
POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/stop Endpoints_Stop
POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/validateCustomDomain Endpoints_ValidateCustomDomain
POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/generateSsoUri Profiles_GenerateSsoUri
POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/getSupportedOptimizationTypes Profiles_ListSupportedOptimizationTypes`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTE_TABLE.split("\n").map((row) => {
  const [method = "", path = "", operationId = ""] = row.split(" ");
  return { method, path, operationId };
});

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

/** Addressable ARM scope: every nested resource is optional. */
interface Scope {
  readonly subscriptionId?: string;
  readonly resourceGroupName?: string;
  readonly profileName?: string;
  readonly endpointName?: string;
  readonly originName?: string;
  readonly customDomainName?: string;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-10-12";
const RETRYABLE_STATUS: readonly number[] = [429, 502, 503, 504];
const PROVIDER = "/providers/Microsoft.Cdn";

/** Maximum accepted length of a single path parameter. */
const MAX_SEGMENT_LENGTH = 256;
/** Maximum accepted length of a single header value. */
const MAX_HEADER_LENGTH = 4096;
/** Maximum accepted response body size in characters. */
const MAX_BODY_LENGTH = 8 * 1024 * 1024;
/** Maximum accepted JSON nesting depth. */
const MAX_JSON_DEPTH = 32;

const DANGEROUS_KEYS: readonly string[] = ["__proto__", "constructor", "prototype"];
const HEADER_NAME_PATTERN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const QUERY_NAME_PATTERN = /^[A-Za-z0-9_.\[\]-]+$/;
const CONTROL_CHARACTER_PATTERN = /[\u0000-\u001f\u007f]/;
const BEARER_PATTERN = /(bearer\s+)[A-Za-z0-9._~+/=-]+/gi;

/** One validated ARM path segment, or nothing when the scope is absent. */
function segment(name: string, value: string | undefined): string {
  return value === undefined ? "" : `/${name}/${encodeSegment(value, name)}`;
}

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
  if (!QUERY_NAME_PATTERN.test(key) || DANGEROUS_KEYS.includes(key)) {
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
      if (!DANGEROUS_KEYS.includes(key)) {
        target[key] = sanitizeJson(source[key], depth + 1);
      }
    }
    return target;
  }
  return value;
}

/** Replace bearer credentials and any known token with a redaction marker. */
export function redactSecrets(text: string, knownToken?: string): string {
  const output = text.replace(BEARER_PATTERN, "$1[redacted]");
  return knownToken !== undefined && knownToken.length >= 4
    ? output.split(knownToken).join("[redacted]")
    : output;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseBody(text: string, ok: boolean, redact: (value: string) => string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  const status = ok ? 200 : 0;
  if (text.length > MAX_BODY_LENGTH) {
    throw new ApiError("Response body exceeds the maximum accepted length", status, undefined);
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
    throw new ApiError("Malformed JSON response: nesting too deep", status, undefined);
  }
}

/**
 * Typed client for the Azure CDN Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const profiles = await client.profilesList({ subscriptionId: "sub" });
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
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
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
  checkNameAvailability(
    body: CheckNameAvailabilityInput,
    params?: ApiVersionParams,
    options?: RequestOptions
  ): Promise<CheckNameAvailabilityOutput> {
    return this.request("POST", params, "/checkNameAvailability", options, body);
  }

  /** `GET /providers/Microsoft.Cdn/edgenodes` - list the global points of presence. */
  edgeNodesList(params?: ApiVersionParams, options?: RequestOptions): Promise<PageResult<EdgeNode>> {
    return this.request("GET", params, "/edgenodes", options);
  }

  /** `GET /providers/Microsoft.Cdn/operations` - list all available CDN REST API operations. */
  operationsList(params?: ApiVersionParams, options?: RequestOptions): Promise<PageResult<Operation>> {
    return this.request("GET", params, "/operations", options);
  }

  /** `POST .../checkNameAvailability` - name availability scoped to a subscription. */
  checkNameAvailabilityWithSubscription(
    params: SubscriptionParams,
    body: CheckNameAvailabilityInput,
    options?: RequestOptions
  ): Promise<CheckNameAvailabilityOutput> {
    return this.request("POST", params, "/checkNameAvailability", options, body);
  }

  /** `POST .../checkResourceUsage` - quota and usage of the profiles in a subscription. */
  resourceUsageList(
    params: SubscriptionParams,
    options?: RequestOptions
  ): Promise<PageResult<ResourceUsage>> {
    return this.request("POST", params, "/checkResourceUsage", options);
  }

  /** `GET .../profiles` - list profiles in a subscription. */
  profilesList(params: SubscriptionParams, options?: RequestOptions): Promise<PageResult<Profile>> {
    return this.request("GET", params, "/profiles", options);
  }

  /** `POST .../validateProbe` - validate a probe URL. */
  validateProbe(
    params: SubscriptionParams,
    body: ValidateProbeInput,
    options?: RequestOptions
  ): Promise<ValidateProbeOutput> {
    return this.request("POST", params, "/validateProbe", options, body);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles` - list profiles in a resource group. */
  profilesListByResourceGroup(
    params: ResourceGroupParams,
    options?: RequestOptions
  ): Promise<PageResult<Profile>> {
    return this.request("GET", params, "/profiles", options);
  }

  /** `DELETE .../profiles/{profileName}` - delete a profile and all of its sub-resources. */
  profilesDelete(params: ProfileParams, options?: RequestOptions): Promise<void> {
    return this.request("DELETE", params, "", options);
  }

  /** `GET .../profiles/{profileName}` - get a profile. */
  profilesGet(params: ProfileParams, options?: RequestOptions): Promise<Profile> {
    return this.request("GET", params, "", options);
  }

  /** `PATCH .../profiles/{profileName}` - update a profile. */
  profilesUpdate(
    params: ProfileParams,
    body: ProfileUpdateParameters,
    options?: RequestOptions
  ): Promise<Profile> {
    return this.request("PATCH", params, "", options, body);
  }

  /** `PUT .../profiles/{profileName}` - create a profile. */
  profilesCreate(params: ProfileParams, body: Profile, options?: RequestOptions): Promise<Profile> {
    return this.request("PUT", params, "", options, body);
  }

  /** `POST .../profiles/{profileName}/checkResourceUsage` - quota and usage of endpoints under a profile. */
  profilesListResourceUsage(
    params: ProfileParams,
    options?: RequestOptions
  ): Promise<PageResult<ResourceUsage>> {
    return this.request("POST", params, "/checkResourceUsage", options);
  }

  /** `GET .../profiles/{profileName}/endpoints` - list endpoints of a profile. */
  endpointsListByProfile(params: ProfileParams, options?: RequestOptions): Promise<PageResult<Endpoint>> {
    return this.request("GET", params, "/endpoints", options);
  }

  /** `DELETE .../endpoints/{endpointName}` - delete an endpoint. */
  endpointsDelete(params: EndpointParams, options?: RequestOptions): Promise<void> {
    return this.request("DELETE", params, "", options);
  }

  /** `GET .../endpoints/{endpointName}` - get an endpoint. */
  endpointsGet(params: EndpointParams, options?: RequestOptions): Promise<Endpoint> {
    return this.request("GET", params, "", options);
  }

  /** `PATCH .../endpoints/{endpointName}` - update an endpoint. */
  endpointsUpdate(
    params: EndpointParams,
    body: EndpointUpdateParameters,
    options?: RequestOptions
  ): Promise<Endpoint> {
    return this.request("PATCH", params, "", options, body);
  }

  /** `PUT .../endpoints/{endpointName}` - create an endpoint. */
  endpointsCreate(params: EndpointParams, body: Endpoint, options?: RequestOptions): Promise<Endpoint> {
    return this.request("PUT", params, "", options, body);
  }

  /** `POST .../endpoints/{endpointName}/checkResourceUsage` - quota and usage under an endpoint. */
  endpointsListResourceUsage(
    params: EndpointParams,
    options?: RequestOptions
  ): Promise<PageResult<ResourceUsage>> {
    return this.request("POST", params, "/checkResourceUsage", options);
  }

  /** `GET .../endpoints/{endpointName}/customDomains` - list custom domains of an endpoint. */
  customDomainsListByEndpoint(
    params: EndpointParams,
    options?: RequestOptions
  ): Promise<PageResult<CustomDomain>> {
    return this.request("GET", params, "/customDomains", options);
  }

  /** `DELETE .../customDomains/{customDomainName}` - delete a custom domain. */
  customDomainsDelete(params: CustomDomainParams, options?: RequestOptions): Promise<void> {
    return this.request("DELETE", params, "", options);
  }

  /** `GET .../customDomains/{customDomainName}` - get a custom domain. */
  customDomainsGet(params: CustomDomainParams, options?: RequestOptions): Promise<CustomDomain> {
    return this.request("GET", params, "", options);
  }

  /** `PUT .../customDomains/{customDomainName}` - create a custom domain. */
  customDomainsCreate(
    params: CustomDomainParams,
    body: CustomDomainParameters,
    options?: RequestOptions
  ): Promise<CustomDomain> {
    return this.request("PUT", params, "", options, body);
  }

  /** `POST .../customDomains/{customDomainName}/disableCustomHttps` - disable HTTPS delivery. */
  customDomainsDisableCustomHttps(params: CustomDomainParams, options?: RequestOptions): Promise<void> {
    return this.request("POST", params, "/disableCustomHttps", options);
  }

  /** `POST .../customDomains/{customDomainName}/enableCustomHttps` - enable HTTPS delivery. */
  customDomainsEnableCustomHttps(
    params: CustomDomainParams,
    body?: CustomDomainHttpsParameters,
    options?: RequestOptions
  ): Promise<void> {
    return this.request("POST", params, "/enableCustomHttps", options, body);
  }

  /** `POST .../endpoints/{endpointName}/load` - pre-load content into the CDN. */
  endpointsLoadContent(
    params: EndpointParams,
    body: LoadParameters,
    options?: RequestOptions
  ): Promise<void> {
    return this.request("POST", params, "/load", options, body);
  }

  /** `GET .../endpoints/{endpointName}/origins` - list origins of an endpoint. */
  originsListByEndpoint(params: EndpointParams, options?: RequestOptions): Promise<PageResult<Origin>> {
    return this.request("GET", params, "/origins", options);
  }

  /** `GET .../origins/{originName}` - get an origin. */
  originsGet(params: OriginParams, options?: RequestOptions): Promise<Origin> {
    return this.request("GET", params, "", options);
  }

  /** `PATCH .../origins/{originName}` - update an origin. */
  originsUpdate(
    params: OriginParams,
    body: OriginUpdateParameters,
    options?: RequestOptions
  ): Promise<Origin> {
    return this.request("PATCH", params, "", options, body);
  }

  /** `POST .../endpoints/{endpointName}/purge` - remove content from the CDN. */
  endpointsPurgeContent(
    params: EndpointParams,
    body: PurgeParameters,
    options?: RequestOptions
  ): Promise<void> {
    return this.request("POST", params, "/purge", options, body);
  }

  /** `POST .../endpoints/{endpointName}/start` - start a stopped endpoint. */
  endpointsStart(params: EndpointParams, options?: RequestOptions): Promise<Endpoint> {
    return this.request("POST", params, "/start", options);
  }

  /** `POST .../endpoints/{endpointName}/stop` - stop a running endpoint. */
  endpointsStop(params: EndpointParams, options?: RequestOptions): Promise<Endpoint> {
    return this.request("POST", params, "/stop", options);
  }

  /** `POST .../endpoints/{endpointName}/validateCustomDomain` - validate a custom domain mapping. */
  endpointsValidateCustomDomain(
    params: EndpointParams,
    body: ValidateCustomDomainInput,
    options?: RequestOptions
  ): Promise<ValidateCustomDomainOutput> {
    return this.request("POST", params, "/validateCustomDomain", options, body);
  }

  /** `POST .../profiles/{profileName}/generateSsoUri` - generate the supplemental portal SSO URI. */
  profilesGenerateSsoUri(params: ProfileParams, options?: RequestOptions): Promise<SsoUri> {
    return this.request("POST", params, "/generateSsoUri", options);
  }

  /** `POST .../profiles/{profileName}/getSupportedOptimizationTypes` - optimization types for a profile. */
  profilesListSupportedOptimizationTypes(
    params: ProfileParams,
    options?: RequestOptions
  ): Promise<SupportedOptimizationTypesListResult> {
    return this.request("POST", params, "/getSupportedOptimizationTypes", options);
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

  /**
   * Interpolate the ARM scope, attach the default `api-version` and execute the
   * call. Path validation happens here, inside the async frame, so hostile
   * path parameters always surface as a rejected promise.
   */
  private async request<T>(
    method: string,
    params: (ApiVersionParams & Scope) | undefined,
    suffix: string,
    options?: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const path =
      segment("subscriptions", params?.subscriptionId) +
      segment("resourceGroups", params?.resourceGroupName) +
      PROVIDER +
      segment("profiles", params?.profileName) +
      segment("endpoints", params?.endpointName) +
      segment("origins", params?.originName) +
      segment("customDomains", params?.customDomainName) +
      suffix;
    const url = this.buildUrl(path, { "api-version": params?.apiVersion ?? this.apiVersion });
    const token = await this.resolveToken();
    const redact = (value: string): string => redactSecrets(value, token);
    const payload = body === undefined ? undefined : sanitizeJson(body);
    const signal = options?.signal;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers: Record<string, string> = {};
        for (const [key, value] of Object.entries(this.headers)) {
          headers[sanitizeHeaderName(key)] = sanitizeHeaderValue(value);
        }
        headers.Accept = "application/json";
        if (token !== undefined) {
          headers.Authorization = `Bearer ${sanitizeHeaderValue(token)}`;
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers["Content-Type"] = "application/json";
          init.body = JSON.stringify(payload);
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok, redact);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.includes(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          await sleep(retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new ApiError(redact(`HTTP ${response.status} for ${method} ${path}`), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw this.redactError(error, token);
        }
        if (attempt === this.maxRetries) {
          throw this.redactError(error, token);
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(redact(`Request failed: ${method} ${path}`));
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
