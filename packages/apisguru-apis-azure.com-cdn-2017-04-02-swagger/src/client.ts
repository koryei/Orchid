/**
 * Zero-dependency TypeScript SDK for the Azure CDN Management API
 * (`apisguru-apis-azure.com-cdn-2017-04-02-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation lives in one short table row and is dispatched through a
 * single shared request function, which keeps the bundle tiny.
 *
 * All caller-controlled input (base URL, path parameters, header values,
 * request and response bodies) passes through the hardening helpers in
 * `./security` before it can reach the network or an error message.
 */

import type { TokenProvider } from "./oauth";
import {
  assertHeaderName,
  assertHeaderValue,
  assertSafeBase,
  cachedToken,
  encodePathValue,
  ownValue,
  redactText,
  safeJsonParse,
  safeJsonStringify,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const S = "/subscriptions/{subscriptionId}";
const RG = `${S}/resourceGroups/{resourceGroupName}`;
const P = `${RG}/providers/Microsoft.Cdn/profiles`;
const PN = `${P}/{profileName}`;
const E = `${PN}/endpoints`;
const EN = `${E}/{endpointName}`;
const CD = `${EN}/customDomains`;
const CDN = `${CD}/{customDomainName}`;
const O = `${EN}/origins`;
const ON = `${O}/{originName}`;
const N = "/providers/Microsoft.Cdn";

/** `[method, path template, operationId]` of one operation. */
type Row = readonly [method: string, path: string, operationId: string];

/** Single source of truth for every operation of the API. */
const ROWS: readonly Row[] = [
  ["POST", `${N}/checkNameAvailability`, "CheckNameAvailability"],
  ["GET", `${N}/edgenodes`, "EdgeNodes_List"],
  ["GET", `${N}/operations`, "Operations_List"],
  ["POST", `${S}${N}/checkResourceUsage`, "ResourceUsage_List"],
  ["GET", `${S}${N}/profiles`, "Profiles_List"],
  ["POST", `${S}${N}/validateProbe`, "ValidateProbe"],
  ["GET", P, "Profiles_ListByResourceGroup"],
  ["DELETE", PN, "Profiles_Delete"],
  ["GET", PN, "Profiles_Get"],
  ["PATCH", PN, "Profiles_Update"],
  ["PUT", PN, "Profiles_Create"],
  ["POST", `${PN}/checkResourceUsage`, "Profiles_ListResourceUsage"],
  ["GET", E, "Endpoints_ListByProfile"],
  ["DELETE", EN, "Endpoints_Delete"],
  ["GET", EN, "Endpoints_Get"],
  ["PATCH", EN, "Endpoints_Update"],
  ["PUT", EN, "Endpoints_Create"],
  ["POST", `${EN}/checkResourceUsage`, "Endpoints_ListResourceUsage"],
  ["GET", CD, "CustomDomains_ListByEndpoint"],
  ["DELETE", CDN, "CustomDomains_Delete"],
  ["GET", CDN, "CustomDomains_Get"],
  ["PUT", CDN, "CustomDomains_Create"],
  ["POST", `${CDN}/disableCustomHttps`, "CustomDomains_DisableCustomHttps"],
  ["POST", `${CDN}/enableCustomHttps`, "CustomDomains_EnableCustomHttps"],
  ["POST", `${EN}/load`, "Endpoints_LoadContent"],
  ["GET", O, "Origins_ListByEndpoint"],
  ["GET", ON, "Origins_Get"],
  ["PATCH", ON, "Origins_Update"],
  ["POST", `${EN}/purge`, "Endpoints_PurgeContent"],
  ["POST", `${EN}/start`, "Endpoints_Start"],
  ["POST", `${EN}/stop`, "Endpoints_Stop"],
  ["POST", `${EN}/validateCustomDomain`, "Endpoints_ValidateCustomDomain"],
  ["POST", `${PN}/generateSsoUri`, "Profiles_GenerateSsoUri"],
  ["POST", `${PN}/getSupportedOptimizationTypes`, "Profiles_ListSupportedOptimizationTypes"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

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
  /** Maximum accepted response body in characters (default 1048576). */
  maxResponseBytes?: number;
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

const BASE_URL = "https://management.azure.com";
const API_VERSION = "2017-04-02";
const RETRYABLE = [429, 502, 503, 504];
const PLACEHOLDER = /\{(\w+)\}/g;
const DEFAULT_MAX_RESPONSE = 1_048_576;

type PathValues = Readonly<Record<string, string | undefined>>;
type CallParams = { readonly apiVersion?: string; readonly body?: unknown };
type Args<P> = [params: P, options?: RequestOptions];
type OptArgs = [params?: ApiVersionParams, options?: RequestOptions];

/** `[arguments, resolved value]` of every generated client method. */
interface OpMap {
  checkNameAvailability: [Args<CheckNameAvailabilityParams>, CheckNameAvailabilityOutput];
  edgeNodesList: [OptArgs, EdgenodeResult];
  operationsList: [OptArgs, OperationsListResult];
  resourceUsageList: [Args<SubscriptionParams>, ResourceUsageListResult];
  profilesList: [Args<SubscriptionParams>, ProfileListResult];
  validateProbe: [Args<ValidateProbeParams>, ValidateProbeOutput];
  profilesListByResourceGroup: [Args<ResourceGroupParams>, ProfileListResult];
  profilesDelete: [Args<ProfileParams>, void];
  profilesGet: [Args<ProfileParams>, Profile];
  profilesUpdate: [Args<ProfilesUpdateParams>, Profile];
  profilesCreate: [Args<ProfilesCreateParams>, Profile];
  profilesListResourceUsage: [Args<ProfileParams>, ResourceUsageListResult];
  endpointsListByProfile: [Args<ProfileParams>, EndpointListResult];
  endpointsDelete: [Args<EndpointParams>, void];
  endpointsGet: [Args<EndpointParams>, Endpoint];
  endpointsUpdate: [Args<EndpointsUpdateParams>, Endpoint];
  endpointsCreate: [Args<EndpointsCreateParams>, Endpoint];
  endpointsListResourceUsage: [Args<EndpointParams>, ResourceUsageListResult];
  customDomainsListByEndpoint: [Args<EndpointParams>, CustomDomainListResult];
  customDomainsDelete: [Args<CustomDomainParams>, CustomDomain | undefined];
  customDomainsGet: [Args<CustomDomainParams>, CustomDomain];
  customDomainsCreate: [Args<CustomDomainsCreateParams>, CustomDomain];
  customDomainsDisableCustomHttps: [Args<CustomDomainParams>, CustomDomain | undefined];
  customDomainsEnableCustomHttps: [Args<CustomDomainParams>, CustomDomain | undefined];
  endpointsLoadContent: [Args<EndpointsLoadContentParams>, void];
  originsListByEndpoint: [Args<EndpointParams>, OriginListResult];
  originsGet: [Args<OriginParams>, Origin];
  originsUpdate: [Args<OriginsUpdateParams>, Origin];
  endpointsPurgeContent: [Args<EndpointsPurgeContentParams>, void];
  endpointsStart: [Args<EndpointParams>, Endpoint];
  endpointsStop: [Args<EndpointParams>, Endpoint];
  endpointsValidateCustomDomain: [Args<EndpointsValidateCustomDomainParams>, ValidateCustomDomainOutput];
  profilesGenerateSsoUri: [Args<ProfileParams>, SsoUri];
  profilesListSupportedOptimizationTypes: [Args<ProfileParams>, SupportedOptimizationTypesListResult];
}

/** Callable shape of every generated client method. */
type OpProps = {
  readonly [K in keyof OpMap]: (...args: OpMap[K][0]) => Promise<OpMap[K][1]>;
};

function fill(template: string, values: PathValues): string {
  return template.replace(PLACEHOLDER, (_match, key: string) => {
    const value = ownValue(values, key);
    if (!value) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodePathValue(key, value);
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, secrets: readonly string[]): unknown {
  if (!text) {
    return undefined;
  }
  try {
    return safeJsonParse(text);
  } catch (error) {
    const reason = error instanceof Error ? redactText(error.message, secrets) : "invalid payload";
    if (ok) {
      throw new ApiError(`Malformed JSON response: ${reason}`, 200, redactText(text, secrets));
    }
    return redactText(text, secrets);
  }
}

/** `Profiles_ListByResourceGroup` becomes `profilesListByResourceGroup`. */
function methodName(operationId: string): string {
  const [head = "", ...rest] = operationId.split("_");
  return head.charAt(0).toLowerCase() + head.slice(1) + rest.join("");
}

/**
 * Typed client for the Azure CDN Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const profiles = await client.profilesListByResourceGroup({ subscriptionId, resourceGroupName });
 */
export interface OrchidClient extends OpProps {}

export class OrchidClient {
  readonly baseUrl: string;
  private readonly version: string;
  private readonly token: string | undefined;
  private readonly auth: TokenProvider | undefined;
  private readonly head: Readonly<Record<string, string>>;
  private readonly timeout: number;
  private readonly deadline: number;
  private readonly tries: number;
  private readonly delay: number;
  private readonly limit: number;
  private readonly fetcher: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.version = options.apiVersion ?? API_VERSION;
    this.token = options.accessToken;
    this.auth = options.tokenProvider;
    this.head = options.headers ?? {};
    this.timeout = options.timeoutMs ?? 15_000;
    this.deadline = options.deadlineMs ?? Number.POSITIVE_INFINITY;
    this.tries = options.maxRetries ?? 2;
    this.delay = options.baseDelayMs ?? 50;
    this.limit = options.maxResponseBytes ?? DEFAULT_MAX_RESPONSE;
    this.fetcher = options.fetch ?? globalThis.fetch;
    for (const [method, path, operationId] of ROWS) {
      Object.defineProperty(this, methodName(operationId), {
        value: (params?: CallParams, options?: RequestOptions) => this.op(method, path, params ?? {}, options ?? {}),
        enumerable: true,
      });
    }
  }

  /** Secrets that must never appear in an error message or log line. */
  private secrets(): readonly string[] {
    const known: string[] = [];
    if (this.token !== undefined) {
      known.push(this.token);
    }
    const current = cachedToken(this.auth);
    if (current !== undefined) {
      known.push(current);
    }
    return known;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const root = this.baseUrl.replace(/\/$/, "");
    const base = new URL(root);
    assertSafeBase(base);
    const url = new URL(root + (path.startsWith("/") ? path : `/${path}`));
    assertSafeBase(url);
    if (url.origin !== base.origin) {
      throw new Error("SSRF blocked: origin mismatch");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  private op(method: string, template: string, params: CallParams, options: RequestOptions): Promise<unknown> {
    const path = fill(template, params as unknown as PathValues);
    return this.request(method, path, params.apiVersion, params.body, options);
  }

  private async request(
    method: string,
    path: string,
    version: string | undefined,
    body: unknown,
    options: RequestOptions
  ): Promise<unknown> {
    const url = this.buildUrl(path, { "api-version": version ?? this.version });
    const encoded = body === undefined ? undefined : safeJsonStringify(body);
    const end = Date.now() + this.deadline;
    let last: unknown = null;
    let renewed = false;

    for (let attempt = 0; attempt <= this.tries; attempt += 1) {
      if (options.signal?.aborted) {
        throw new Error("Request aborted by caller");
      }
      const left = end - Date.now();
      if (left <= 0) {
        if (last instanceof Error) {
          throw last;
        }
        throw new Error(`Deadline exceeded after ${this.deadline}ms`);
      }
      const timeout = Math.min(this.timeout, left);
      const bearer = this.auth !== undefined ? await this.auth.getAccessToken() : this.token;
      const secrets = bearer !== undefined ? [...this.secrets(), bearer] : this.secrets();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeout);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.head)) {
          headers.set(assertHeaderName(key), assertHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (bearer !== undefined) {
          headers.set("Authorization", `Bearer ${assertHeaderValue(bearer)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (encoded !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = encoded;
        }

        const response = await this.fetcher(url, init);
        const declared = Number(response.headers.get("Content-Length") ?? "0");
        if (declared > this.limit) {
          throw new Error(`Response body too large: ${declared} bytes`);
        }
        const text = await response.text();
        if (text.length > this.limit) {
          throw new Error(`Response body too large: ${text.length} bytes`);
        }
        const parsed = parseBody(text, response.ok, secrets);

        if (response.ok) {
          return parsed;
        }
        if (response.status === 401 && this.auth !== undefined && !renewed && attempt < this.tries) {
          renewed = true;
          this.auth.invalidate();
          continue;
        }
        if (RETRYABLE.includes(response.status) && attempt < this.tries) {
          await sleep(this.backoff(response, attempt));
          continue;
        }
        const safePath = redactText(path, secrets);
        throw new ApiError(`HTTP ${response.status} for ${method} ${safePath}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (controller.signal.aborted) {
          throw new Error(
            options.signal?.aborted ? "Request aborted by caller" : `Request timed out after ${timeout}ms`
          );
        }
        last = error;
        if (attempt < this.tries) {
          await sleep(this.delay * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }

    if (last instanceof Error) {
      throw last;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private backoff(response: Response, attempt: number): number {
    const after = Number(response.headers.get("Retry-After") ?? "0");
    if (after > 0) {
      return Math.min(after * 1000, 2_000);
    }
    return this.delay * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
