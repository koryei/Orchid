/**
 * Zero-dependency TypeScript SDK for the Azure CDN Management REST API (2016-04-02).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Resource {
  id?: string;
  name?: string;
  type?: string;
}

export interface TrackedResource extends Resource {
  location?: string;
  tags?: Record<string, string>;
}

export type ProvisioningState = "Creating" | "Succeeded" | "Failed";

export type SkuName = "Standard_Verizon" | "Premium_Verizon" | "Custom_Verizon" | "Standard_Akamai";

export interface Sku {
  name?: SkuName;
}

export type QueryStringCachingBehavior = "IgnoreQueryString" | "BypassCaching" | "UseQueryString" | "NotSet";

export type ProfileResourceState = "Creating" | "Active" | "Deleting" | "Disabled";

export type EndpointResourceState = "Creating" | "Deleting" | "Running" | "Starting" | "Stopped" | "Stopping";

export type OriginResourceState = "Creating" | "Active" | "Deleting";

export type CustomDomainResourceState = "Creating" | "Active" | "Deleting";

export interface ProfileProperties {
  provisioningState?: ProvisioningState;
  resourceState?: ProfileResourceState;
}

export interface Profile extends TrackedResource {
  properties?: ProfileProperties;
  sku?: Sku;
}

export interface ProfileListResult {
  value?: Profile[];
}

export interface ProfileCreateParameters {
  location: string;
  sku: Sku;
  tags?: Record<string, string>;
}

export interface ProfileUpdateParameters {
  tags: Record<string, string>;
}

export interface DeepCreatedOriginProperties {
  hostName: string;
  httpPort?: number;
  httpsPort?: number;
}

export interface DeepCreatedOrigin {
  name: string;
  properties?: DeepCreatedOriginProperties;
}

export interface EndpointProperties {
  contentTypesToCompress?: string[];
  hostName?: string;
  isCompressionEnabled?: boolean;
  isHttpAllowed?: boolean;
  isHttpsAllowed?: boolean;
  originHostHeader?: string;
  originPath?: string;
  origins?: DeepCreatedOrigin[];
  provisioningState?: ProvisioningState;
  queryStringCachingBehavior?: QueryStringCachingBehavior;
  resourceState?: EndpointResourceState;
}

export interface Endpoint extends TrackedResource {
  properties?: EndpointProperties;
}

export interface EndpointListResult {
  value?: Endpoint[];
}

export interface EndpointPropertiesCreateParameters {
  contentTypesToCompress?: string[];
  isCompressionEnabled?: boolean;
  isHttpAllowed?: boolean;
  isHttpsAllowed?: boolean;
  originHostHeader?: string;
  originPath?: string;
  origins: DeepCreatedOrigin[];
  queryStringCachingBehavior?: QueryStringCachingBehavior;
}

export interface EndpointCreateParameters {
  location: string;
  properties?: EndpointPropertiesCreateParameters;
  tags?: Record<string, string>;
}

export interface EndpointPropertiesUpdateParameters {
  contentTypesToCompress?: string[];
  isCompressionEnabled?: boolean;
  isHttpAllowed?: boolean;
  isHttpsAllowed?: boolean;
  originHostHeader?: string;
  originPath?: string;
  queryStringCachingBehavior?: QueryStringCachingBehavior;
}

export interface EndpointUpdateParameters {
  properties?: EndpointPropertiesUpdateParameters;
  tags?: Record<string, string>;
}

export interface CustomDomainProperties {
  hostName: string;
  provisioningState?: ProvisioningState;
  resourceState?: CustomDomainResourceState;
}

export interface CustomDomain extends Resource {
  properties?: CustomDomainProperties;
}

export interface CustomDomainListResult {
  value?: CustomDomain[];
}

export interface CustomDomainPropertiesParameters {
  hostName: string;
}

export interface CustomDomainParameters {
  properties?: CustomDomainPropertiesParameters;
}

export interface OriginProperties {
  hostName: string;
  httpPort?: number;
  httpsPort?: number;
  provisioningState?: ProvisioningState;
  resourceState?: OriginResourceState;
}

export interface Origin extends Resource {
  properties?: OriginProperties;
}

export interface OriginListResult {
  value?: Origin[];
}

export interface OriginPropertiesParameters {
  hostName: string;
  httpPort?: number;
  httpsPort?: number;
}

export interface OriginParameters {
  properties?: OriginPropertiesParameters;
}

export interface LoadParameters {
  contentPaths: string[];
}

export interface PurgeParameters {
  contentPaths: string[];
}

export interface ValidateCustomDomainInput {
  hostName: string;
}

export interface ValidateCustomDomainOutput {
  customDomainValidated?: boolean;
  message?: string;
  reason?: string;
}

export type ResourceType = "Microsoft.Cdn/Profiles/Endpoints";

export interface CheckNameAvailabilityInput {
  name: string;
  type: ResourceType;
}

export interface CheckNameAvailabilityOutput {
  Message?: string;
  NameAvailable?: boolean;
  Reason?: string;
}

export interface OperationDisplay {
  operation?: string;
  provider?: string;
  resource?: string;
}

export interface Operation {
  display?: OperationDisplay;
  name?: string;
}

export interface OperationListResult {
  value?: Operation[];
}

export interface SsoUri {
  ssoUriValue?: string;
}

export interface ErrorResponse {
  code?: string;
  message?: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  apiVersion?: string;
}

export interface ResourceGroupScope {
  subscriptionId: string;
  resourceGroupName: string;
}

export interface ProfileScope extends ResourceGroupScope {
  profileName: string;
}

export interface EndpointScope extends ProfileScope {
  endpointName: string;
}

export interface CustomDomainScope extends EndpointScope {
  customDomainName: string;
}

export interface OriginScope extends EndpointScope {
  originName: string;
}

export interface CreateProfileParams extends ProfileScope {
  body: ProfileCreateParameters;
}

export interface UpdateProfileParams extends ProfileScope {
  body: ProfileUpdateParameters;
}

export interface CreateEndpointParams extends EndpointScope {
  body: EndpointCreateParameters;
}

export interface UpdateEndpointParams extends EndpointScope {
  body: EndpointUpdateParameters;
}

export interface CreateCustomDomainParams extends CustomDomainScope {
  body: CustomDomainParameters;
}

export interface CreateOriginParams extends OriginScope {
  body: OriginParameters;
}

export interface ContentPathParams extends EndpointScope {
  body: LoadParameters | PurgeParameters;
}

export interface ValidateCustomDomainParams extends EndpointScope {
  body: ValidateCustomDomainInput;
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: "/providers/Microsoft.Cdn/checkNameAvailability", operationId: "NameAvailability_CheckNameAvailability" },
  { method: "GET", path: "/providers/Microsoft.Cdn/operations", operationId: "Operations_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Cdn/profiles", operationId: "Profiles_ListBySubscriptionId" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles", operationId: "Profiles_ListByResourceGroup" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}", operationId: "Profiles_DeleteIfExists" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}", operationId: "Profiles_Get" },
  { method: "PATCH", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}", operationId: "Profiles_Update" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}", operationId: "Profiles_Create" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints", operationId: "Endpoints_ListByProfile" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}", operationId: "Endpoints_DeleteIfExists" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}", operationId: "Endpoints_Get" },
  { method: "PATCH", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}", operationId: "Endpoints_Update" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}", operationId: "Endpoints_Create" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains", operationId: "CustomDomains_ListByEndpoint" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName}", operationId: "CustomDomains_DeleteIfExists" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName}", operationId: "CustomDomains_Get" },
  { method: "PATCH", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName}", operationId: "CustomDomains_Update" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName}", operationId: "CustomDomains_Create" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/load", operationId: "Endpoints_LoadContent" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/origins", operationId: "Origins_ListByEndpoint" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/origins/{originName}", operationId: "Origins_DeleteIfExists" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/origins/{originName}", operationId: "Origins_Get" },
  { method: "PATCH", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/origins/{originName}", operationId: "Origins_Update" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/origins/{originName}", operationId: "Origins_Create" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/purge", operationId: "Endpoints_PurgeContent" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/start", operationId: "Endpoints_Start" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/stop", operationId: "Endpoints_Stop" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/validateCustomDomain", operationId: "Endpoints_ValidateCustomDomain" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/generateSsoUri", operationId: "Profiles_GenerateSsoUri" },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2016-04-02";

export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (raw.length === 0 || raw.includes("..") || raw.includes("\\") || /[\r\n\u0000]/.test(raw) || /%2e/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function buildPath(template: string, params: Record<string, string>): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const normalized = resolved.replace(/\/{2,}/g, "/");
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

function requireValue(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  return value;
}

function scopePath(scope: ResourceGroupScope): Record<string, string> {
  return {
    subscriptionId: requireValue("subscriptionId", scope.subscriptionId),
    resourceGroupName: requireValue("resourceGroupName", scope.resourceGroupName),
  };
}

function profilePath(scope: ProfileScope): Record<string, string> {
  return { ...scopePath(scope), profileName: requireValue("profileName", scope.profileName) };
}

function endpointPath(scope: EndpointScope): Record<string, string> {
  return { ...profilePath(scope), endpointName: requireValue("endpointName", scope.endpointName) };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const PROFILE_BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles";
const ENDPOINT_BASE = `${PROFILE_BASE}/{profileName}/endpoints`;
const ENDPOINT_ITEM = `${ENDPOINT_BASE}/{endpointName}`;

export class CdnClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly apiVersion: string;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
  }

  private buildUrl(path: string): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    return url.toString();
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        if (/[\r\n]/.test(value)) {
          throw new Error("Invalid CRLF sequence in header value");
        }
        headers.set(key, value);
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 || response.status === 502 || response.status === 503 || response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Checks the availability of a resource name such as a CDN endpoint name. */
  async checkNameAvailability(body: CheckNameAvailabilityInput): Promise<CheckNameAvailabilityOutput | undefined> {
    return this.request<CheckNameAvailabilityOutput | undefined>(
      "POST",
      "/providers/Microsoft.Cdn/checkNameAvailability",
      body
    );
  }

  /** Lists all of the available CDN REST API operations. */
  async listOperations(): Promise<OperationListResult | undefined> {
    return this.request<OperationListResult | undefined>("GET", "/providers/Microsoft.Cdn/operations");
  }

  /** Lists the CDN profiles within an Azure subscription. */
  async listProfilesBySubscriptionId(subscriptionId: string): Promise<ProfileListResult | undefined> {
    return this.request<ProfileListResult | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Cdn/profiles", {
        subscriptionId: requireValue("subscriptionId", subscriptionId),
      })
    );
  }

  /** Lists the CDN profiles within a resource group. */
  async listProfilesByResourceGroup(scope: ResourceGroupScope): Promise<ProfileListResult | undefined> {
    return this.request<ProfileListResult | undefined>("GET", buildPath(PROFILE_BASE, scopePath(scope)));
  }

  /** Gets a CDN profile with the specified parameters. */
  async getProfile(scope: ProfileScope): Promise<Profile | undefined> {
    return this.request<Profile | undefined>("GET", buildPath(`${PROFILE_BASE}/{profileName}`, profilePath(scope)));
  }

  /** Creates a new CDN profile with the specified parameters. */
  async createProfile(params: CreateProfileParams): Promise<Profile | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<Profile | undefined>(
      "PUT",
      buildPath(`${PROFILE_BASE}/{profileName}`, profilePath(params)),
      params.body
    );
  }

  /** Updates an existing CDN profile with the specified parameters. */
  async updateProfile(params: UpdateProfileParams): Promise<Profile | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<Profile | undefined>(
      "PATCH",
      buildPath(`${PROFILE_BASE}/{profileName}`, profilePath(params)),
      params.body
    );
  }

  /** Deletes an existing CDN profile with the specified parameters. */
  async deleteProfile(scope: ProfileScope): Promise<void> {
    await this.request<undefined>("DELETE", buildPath(`${PROFILE_BASE}/{profileName}`, profilePath(scope)));
  }

  /** Generates a dynamic SSO URI used to sign in to the CDN Supplemental Portal. */
  async generateSsoUri(scope: ProfileScope): Promise<SsoUri | undefined> {
    return this.request<SsoUri | undefined>(
      "POST",
      buildPath(`${PROFILE_BASE}/{profileName}/generateSsoUri`, profilePath(scope))
    );
  }

  /** Lists existing CDN endpoints within a profile. */
  async listEndpoints(scope: ProfileScope): Promise<EndpointListResult | undefined> {
    return this.request<EndpointListResult | undefined>("GET", buildPath(ENDPOINT_BASE, profilePath(scope)));
  }

  /** Gets an existing CDN endpoint with the specified parameters. */
  async getEndpoint(scope: EndpointScope): Promise<Endpoint | undefined> {
    return this.request<Endpoint | undefined>("GET", buildPath(ENDPOINT_ITEM, endpointPath(scope)));
  }

  /** Creates a new CDN endpoint with the specified parameters. */
  async createEndpoint(params: CreateEndpointParams): Promise<Endpoint | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<Endpoint | undefined>(
      "PUT",
      buildPath(ENDPOINT_ITEM, endpointPath(params)),
      params.body
    );
  }

  /** Updates an existing CDN endpoint with the specified parameters. */
  async updateEndpoint(params: UpdateEndpointParams): Promise<Endpoint | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<Endpoint | undefined>(
      "PATCH",
      buildPath(ENDPOINT_ITEM, endpointPath(params)),
      params.body
    );
  }

  /** Deletes an existing CDN endpoint with the specified parameters. */
  async deleteEndpoint(scope: EndpointScope): Promise<void> {
    await this.request<undefined>("DELETE", buildPath(ENDPOINT_ITEM, endpointPath(scope)));
  }

  /** Starts an existing stopped CDN endpoint. */
  async startEndpoint(scope: EndpointScope): Promise<Endpoint | undefined> {
    return this.request<Endpoint | undefined>("POST", buildPath(`${ENDPOINT_ITEM}/start`, endpointPath(scope)));
  }

  /** Stops an existing running CDN endpoint. */
  async stopEndpoint(scope: EndpointScope): Promise<Endpoint | undefined> {
    return this.request<Endpoint | undefined>("POST", buildPath(`${ENDPOINT_ITEM}/stop`, endpointPath(scope)));
  }

  /** Forcibly pre-loads CDN endpoint content. */
  async loadContent(params: ContentPathParams): Promise<void> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    await this.request<undefined>("POST", buildPath(`${ENDPOINT_ITEM}/load`, endpointPath(params)), params.body);
  }

  /** Forcibly purges CDN endpoint content. */
  async purgeContent(params: ContentPathParams): Promise<void> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    await this.request<undefined>("POST", buildPath(`${ENDPOINT_ITEM}/purge`, endpointPath(params)), params.body);
  }

  /** Validates a custom domain mapping to ensure it maps to the correct CNAME in DNS. */
  async validateCustomDomain(params: ValidateCustomDomainParams): Promise<ValidateCustomDomainOutput | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<ValidateCustomDomainOutput | undefined>(
      "POST",
      buildPath(`${ENDPOINT_ITEM}/validateCustomDomain`, endpointPath(params)),
      params.body
    );
  }

  /** Lists the existing CDN custom domains within an endpoint. */
  async listCustomDomains(scope: EndpointScope): Promise<CustomDomainListResult | undefined> {
    return this.request<CustomDomainListResult | undefined>(
      "GET",
      buildPath(`${ENDPOINT_ITEM}/customDomains`, endpointPath(scope))
    );
  }

  /** Gets an existing CDN custom domain within an endpoint. */
  async getCustomDomain(scope: CustomDomainScope): Promise<CustomDomain | undefined> {
    const params = { ...endpointPath(scope), customDomainName: requireValue("customDomainName", scope.customDomainName) };
    return this.request<CustomDomain | undefined>(
      "GET",
      buildPath(`${ENDPOINT_ITEM}/customDomains/{customDomainName}`, params)
    );
  }

  /** Creates a new CDN custom domain within an endpoint. */
  async createCustomDomain(params: CreateCustomDomainParams): Promise<CustomDomain | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    const resolved = { ...endpointPath(params), customDomainName: requireValue("customDomainName", params.customDomainName) };
    return this.request<CustomDomain | undefined>(
      "PUT",
      buildPath(`${ENDPOINT_ITEM}/customDomains/{customDomainName}`, resolved),
      params.body
    );
  }

  /** Updates an existing CDN custom domain within an endpoint. */
  async updateCustomDomain(params: CreateCustomDomainParams): Promise<CustomDomain | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    const resolved = { ...endpointPath(params), customDomainName: requireValue("customDomainName", params.customDomainName) };
    return this.request<CustomDomain | undefined>(
      "PATCH",
      buildPath(`${ENDPOINT_ITEM}/customDomains/{customDomainName}`, resolved),
      params.body
    );
  }

  /** Deletes an existing CDN custom domain within an endpoint. */
  async deleteCustomDomain(scope: CustomDomainScope): Promise<void> {
    const resolved = { ...endpointPath(scope), customDomainName: requireValue("customDomainName", scope.customDomainName) };
    await this.request<undefined>("DELETE", buildPath(`${ENDPOINT_ITEM}/customDomains/{customDomainName}`, resolved));
  }

  /** Lists the existing CDN origins within an endpoint. */
  async listOrigins(scope: EndpointScope): Promise<OriginListResult | undefined> {
    return this.request<OriginListResult | undefined>("GET", buildPath(`${ENDPOINT_ITEM}/origins`, endpointPath(scope)));
  }

  /** Gets an existing CDN origin within an endpoint. */
  async getOrigin(scope: OriginScope): Promise<Origin | undefined> {
    const params = { ...endpointPath(scope), originName: requireValue("originName", scope.originName) };
    return this.request<Origin | undefined>("GET", buildPath(`${ENDPOINT_ITEM}/origins/{originName}`, params));
  }

  /** Creates a new CDN origin within an endpoint. */
  async createOrigin(params: CreateOriginParams): Promise<Origin | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    const resolved = { ...endpointPath(params), originName: requireValue("originName", params.originName) };
    return this.request<Origin | undefined>(
      "PUT",
      buildPath(`${ENDPOINT_ITEM}/origins/{originName}`, resolved),
      params.body
    );
  }

  /** Updates an existing CDN origin within an endpoint. */
  async updateOrigin(params: CreateOriginParams): Promise<Origin | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    const resolved = { ...endpointPath(params), originName: requireValue("originName", params.originName) };
    return this.request<Origin | undefined>(
      "PATCH",
      buildPath(`${ENDPOINT_ITEM}/origins/{originName}`, resolved),
      params.body
    );
  }

  /** Deletes an existing CDN origin within an endpoint. */
  async deleteOrigin(scope: OriginScope): Promise<void> {
    const resolved = { ...endpointPath(scope), originName: requireValue("originName", scope.originName) };
    await this.request<undefined>("DELETE", buildPath(`${ENDPOINT_ITEM}/origins/{originName}`, resolved));
  }
}

export function createClient(options: ClientOptions = {}): CdnClient {
  return new CdnClient(options);
}
