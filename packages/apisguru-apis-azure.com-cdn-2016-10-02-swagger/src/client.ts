/**
 * Zero-dependency TypeScript SDK for the Azure CDN Resource Provider
 * (`apisguru-apis-azure.com-cdn-2016-10-02-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

import type { RequestOptions } from "./types";

export type { RequestOptions } from "./types";

/** Async or sync supplier of a short-lived bearer token. */
export type TokenProvider = () => Promise<string> | string;

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const C = "/providers/Microsoft.Cdn";
const S = "/subscriptions/{subscriptionId}";
const G = `${S}/resourceGroups/{resourceGroupName}`;
const P = `${G}/providers/Microsoft.Cdn/profiles`;
const PR = `${P}/{profileName}`;
const E = `${PR}/endpoints`;
const EP = `${E}/{endpointName}`;
const CD = `${EP}/customDomains`;
const CDN = `${CD}/{customDomainName}`;
const O = `${EP}/origins`;
const ON = `${O}/{originName}`;

/** [methodName, httpMethod, pathTemplate, operationId, takesBody]. */
type Row = [string, string, string, string, number];

const ROWS: readonly Row[] = [
  ["checkNameAvailability", "POST", `${C}/checkNameAvailability`, "CheckNameAvailability", 1],
  ["edgeNodesList", "GET", `${C}/edgenodes`, "EdgeNodes_List", 0],
  ["listOperations", "GET", `${C}/operations`, "ListOperations", 0],
  ["listResourceUsage", "POST", `${S}/providers/Microsoft.Cdn/checkResourceUsage`, "ListResourceUsage", 0],
  ["profilesList", "GET", `${S}/providers/Microsoft.Cdn/profiles`, "Profiles_List", 0],
  ["profilesListByResourceGroup", "GET", P, "Profiles_ListByResourceGroup", 0],
  ["profilesDelete", "DELETE", PR, "Profiles_Delete", 0],
  ["profilesGet", "GET", PR, "Profiles_Get", 0],
  ["profilesUpdate", "PATCH", PR, "Profiles_Update", 1],
  ["profilesCreate", "PUT", PR, "Profiles_Create", 1],
  ["profilesListResourceUsage", "POST", `${PR}/checkResourceUsage`, "Profiles_ListResourceUsage", 0],
  ["endpointsListByProfile", "GET", E, "Endpoints_ListByProfile", 0],
  ["endpointsDelete", "DELETE", EP, "Endpoints_Delete", 0],
  ["endpointsGet", "GET", EP, "Endpoints_Get", 0],
  ["endpointsUpdate", "PATCH", EP, "Endpoints_Update", 1],
  ["endpointsCreate", "PUT", EP, "Endpoints_Create", 1],
  ["endpointsListResourceUsage", "POST", `${EP}/checkResourceUsage`, "Endpoints_ListResourceUsage", 0],
  ["customDomainsListByEndpoint", "GET", CD, "CustomDomains_ListByEndpoint", 0],
  ["customDomainsDelete", "DELETE", CDN, "CustomDomains_Delete", 0],
  ["customDomainsGet", "GET", CDN, "CustomDomains_Get", 0],
  ["customDomainsCreate", "PUT", CDN, "CustomDomains_Create", 1],
  ["customDomainsDisableCustomHttps", "POST", `${CDN}/disableCustomHttps`, "CustomDomains_DisableCustomHttps", 0],
  ["customDomainsEnableCustomHttps", "POST", `${CDN}/enableCustomHttps`, "CustomDomains_EnableCustomHttps", 0],
  ["endpointsLoadContent", "POST", `${EP}/load`, "Endpoints_LoadContent", 1],
  ["originsListByEndpoint", "GET", O, "Origins_ListByEndpoint", 0],
  ["originsGet", "GET", ON, "Origins_Get", 0],
  ["originsUpdate", "PATCH", ON, "Origins_Update", 1],
  ["endpointsPurgeContent", "POST", `${EP}/purge`, "Endpoints_PurgeContent", 1],
  ["endpointsStart", "POST", `${EP}/start`, "Endpoints_Start", 0],
  ["endpointsStop", "POST", `${EP}/stop`, "Endpoints_Stop", 0],
  ["endpointsValidateCustomDomain", "POST", `${EP}/validateCustomDomain`, "Endpoints_ValidateCustomDomain", 1],
  ["profilesGenerateSsoUri", "POST", `${PR}/generateSsoUri`, "Profiles_GenerateSsoUri", 0],
  ["profilesGetSupportedOptimizationTypes", "POST", `${PR}/getSupportedOptimizationTypes`, "Profiles_GetSupportedOptimizationTypes", 0],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([, method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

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

const URL_ROOT = "https://management.azure.com";
const API_VERSION = "2016-10-02";
const RETRYABLE = [429, 502, 503, 504];
const CTRL = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const FORBIDDEN = ["__proto__", "constructor", "prototype"];
const REDACTED = "[REDACTED]";

function headerValue(value: string): string {
  if (CTRL.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function headerName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

function pathValue(name: string, value: string): string {
  if (CTRL.test(value)) {
    throw new Error(`Invalid path parameter (control characters blocked): ${name}`);
  }
  let decoded: string;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    throw new Error(`Invalid path parameter (malformed encoding): ${name}`);
  }
  if (CTRL.test(decoded)) {
    throw new Error(`Invalid path parameter (control characters blocked): ${name}`);
  }
  const parts = decoded.split(/[/\\]/);
  if (parts.some((part) => part === "." || part === "..")) {
    throw new Error(`Invalid path parameter (traversal blocked): ${name}`);
  }
  if (parts.length > 1) {
    throw new Error(`Invalid path parameter (separator blocked): ${name}`);
  }
  return encodeURIComponent(value);
}

function clean(value: unknown, depth: number): unknown {
  if (depth > 32) {
    throw new Error("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    return value.map((entry) => clean(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const from = value as Record<string, unknown>;
    const to: Record<string, unknown> = {};
    for (const key of Object.keys(from)) {
      if (!FORBIDDEN.includes(key)) {
        to[key] = clean(from[key], depth + 1);
      }
    }
    return to;
  }
  return value;
}

function fill(template: string, params: object): string {
  const values = params as Record<string, string | undefined>;
  return template.replace(/\{([^}]+)\}/g, (_m: string, name: string): string => {
    const value = values[name];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return pathValue(name, value);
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

/** Single-flight bearer token source (one refresh serves every waiter). */
export class TokenResolver {
  private readonly staticToken: string | undefined;
  private readonly provider: TokenProvider | undefined;
  private pending: Promise<string> | null = null;

  constructor(staticToken: string | undefined, provider: TokenProvider | undefined) {
    this.staticToken = staticToken;
    this.provider = provider;
  }

  resolve(): Promise<string | undefined> {
    const provider = this.provider;
    if (provider === undefined) {
      return Promise.resolve(this.staticToken);
    }
    if (this.pending === null) {
      let created: Promise<string>;
      try {
        created = Promise.resolve(provider());
      } catch (error) {
        created = Promise.reject(error instanceof Error ? error : new Error(String(error)));
      }
      this.pending = created.finally(() => {
        this.pending = null;
      });
    }
    return this.pending;
  }
}

/** Typed client for the Azure CDN Resource Provider. */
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
    this.baseUrl = options.baseUrl ?? URL_ROOT;
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.tokens = new TokenResolver(options.accessToken, options.tokenProvider);
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = new URL(this.baseUrl.replace(/\/+$/, ""));
    const check = (url: URL): void => {
      if (url.protocol !== "https:" && url.protocol !== "http:") {
        throw new Error(`Unsupported protocol: ${url.protocol}`);
      }
      if (url.username.length > 0 || url.password.length > 0) {
        throw new Error("URL credentials are not allowed (SSRF blocked)");
      }
    };
    check(base);
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (
      relative.startsWith("//") ||
      relative.includes("\\") ||
      relative.includes("://") ||
      /^[a-z][a-z0-9+.-]*:/i.test(relative.replace(/^\/+/, ""))
    ) {
      throw new Error("Invalid endpoint path (SSRF blocked)");
    }
    const root = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${root}${relative}`);
    check(url);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (root.length > 0 && url.pathname !== root && !url.pathname.startsWith(`${root}/`)) {
      throw new Error("URL path escaped the API root (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Generic request used by every endpoint of {@link SDK_ENDPOINTS}. */
  private async send<T>(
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
      headers.set(headerName(key), headerValue(value));
    }
    headers.set("Accept", "application/json");
    if (token !== undefined) {
      headers.set("Authorization", `Bearer ${headerValue(token)}`);
    }
    const payload = body === undefined ? undefined : JSON.stringify(clean(body, 0));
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
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        const detail = `HTTP ${response.status} for ${method} ${path}`;
        throw new ApiError(
          token === undefined ? detail : detail.split(token).join(REDACTED),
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

  static {
    for (const [name, method, path, , hasBody] of ROWS) {
      Object.defineProperty(OrchidClient.prototype, name, {
        value: function (
          this: OrchidClient,
          params: Record<string, unknown> = {},
          body?: unknown,
          options?: RequestOptions
        ): Promise<unknown> {
          const opts = (hasBody === 1 ? options : (body as RequestOptions | undefined)) ?? {};
          return this.send(
            method,
            fill(path, params),
            params.apiVersion as string | undefined,
            hasBody === 1 ? body : undefined,
            opts
          );
        },
        writable: true,
        configurable: true,
      });
    }
  }
}

/** Typed operation surface, generated from {@link SDK_ENDPOINTS}. */
export interface OrchidClient {
  checkNameAvailability(
    params: ApiVersionParams,
    body: CheckNameAvailabilityInput,
    options?: RequestOptions
  ): Promise<CheckNameAvailabilityOutput>;
  edgeNodesList(params?: ApiVersionParams, options?: RequestOptions): Promise<EdgenodeResult>;
  listOperations(params?: ApiVersionParams, options?: RequestOptions): Promise<OperationListResult>;
  listResourceUsage(params: SubscriptionParams, options?: RequestOptions): Promise<ResourceUsageListResult>;
  profilesList(params: SubscriptionParams, options?: RequestOptions): Promise<ProfileListResult>;
  profilesListByResourceGroup(params: ResourceGroupParams, options?: RequestOptions): Promise<ProfileListResult>;
  profilesDelete(params: ProfileParams, options?: RequestOptions): Promise<void>;
  profilesGet(params: ProfileParams, options?: RequestOptions): Promise<Profile>;
  profilesUpdate(params: ProfileParams, body: ProfileUpdateParameters, options?: RequestOptions): Promise<Profile>;
  profilesCreate(params: ProfileParams, body: Profile, options?: RequestOptions): Promise<Profile>;
  profilesListResourceUsage(params: ProfileParams, options?: RequestOptions): Promise<ResourceUsageListResult>;
  endpointsListByProfile(params: ProfileParams, options?: RequestOptions): Promise<EndpointListResult>;
  endpointsDelete(params: EndpointParams, options?: RequestOptions): Promise<void>;
  endpointsGet(params: EndpointParams, options?: RequestOptions): Promise<Endpoint>;
  endpointsUpdate(params: EndpointParams, body: EndpointUpdateParameters, options?: RequestOptions): Promise<Endpoint>;
  endpointsCreate(params: EndpointParams, body: Endpoint, options?: RequestOptions): Promise<Endpoint>;
  endpointsListResourceUsage(params: EndpointParams, options?: RequestOptions): Promise<ResourceUsageListResult>;
  customDomainsListByEndpoint(params: EndpointParams, options?: RequestOptions): Promise<CustomDomainListResult>;
  customDomainsDelete(params: CustomDomainParams, options?: RequestOptions): Promise<CustomDomain | undefined>;
  customDomainsGet(params: CustomDomainParams, options?: RequestOptions): Promise<CustomDomain>;
  customDomainsCreate(
    params: CustomDomainParams,
    body: CustomDomainParameters,
    options?: RequestOptions
  ): Promise<CustomDomain>;
  customDomainsDisableCustomHttps(
    params: CustomDomainParams,
    options?: RequestOptions
  ): Promise<CustomDomain | undefined>;
  customDomainsEnableCustomHttps(
    params: CustomDomainParams,
    options?: RequestOptions
  ): Promise<CustomDomain | undefined>;
  endpointsLoadContent(params: EndpointParams, body: LoadParameters, options?: RequestOptions): Promise<void>;
  originsListByEndpoint(params: EndpointParams, options?: RequestOptions): Promise<OriginListResult>;
  originsGet(params: OriginParams, options?: RequestOptions): Promise<Origin>;
  originsUpdate(params: OriginParams, body: OriginUpdateParameters, options?: RequestOptions): Promise<Origin>;
  endpointsPurgeContent(params: EndpointParams, body: PurgeParameters, options?: RequestOptions): Promise<void>;
  endpointsStart(params: EndpointParams, options?: RequestOptions): Promise<Endpoint | undefined>;
  endpointsStop(params: EndpointParams, options?: RequestOptions): Promise<Endpoint | undefined>;
  endpointsValidateCustomDomain(
    params: EndpointParams,
    body: ValidateCustomDomainInput,
    options?: RequestOptions
  ): Promise<ValidateCustomDomainOutput>;
  profilesGenerateSsoUri(params: ProfileParams, options?: RequestOptions): Promise<SsoUri>;
  profilesGetSupportedOptimizationTypes(
    params: ProfileParams,
    options?: RequestOptions
  ): Promise<SupportedOptimizationTypesResult>;
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
