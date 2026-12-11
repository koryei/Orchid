/**
 * Zero-dependency TypeScript SDK for the Azure CDN Management REST API (2016-04-02).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

import {
  buildPath,
  parseBaseUrl,
  redactSecrets,
  redactValue,
  safeJsonStringify,
  sanitizeHeaderName,
  sanitizeHeaderValue,
} from "./guard.js";
import type {
  AccountSsoUri,
  CheckNameAvailabilityInput,
  CheckNameAvailabilityOutput,
  ClientOptions,
  ContentPathParams,
  CreateCustomDomainParams,
  CreateEndpointParams,
  CreateOriginParams,
  CreateProfileParams,
  CustomDomain,
  CustomDomainListResult,
  CustomDomainScope,
  Endpoint,
  EndpointListResult,
  EndpointScope,
  OperationListResult,
  Origin,
  OriginListResult,
  OriginScope,
  Profile,
  ProfileListResult,
  ProfileScope,
  ResourceGroupScope,
  SdkEndpoint,
  UpdateEndpointParams,
  UpdateProfileParams,
  ValidateCustomDomainOutput,
  ValidateCustomDomainParams,
} from "./types.js";

export * from "./types.js";
export { buildPath, sanitizePathParam, redactSecrets } from "./guard.js";

/** Error raised for a non-successful HTTP response, with secrets redacted. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactSecrets(message));
    this.name = "ApiError";
    this.status = status;
    this.body = redactValue(body);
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
const MAX_RESPONSE_CHARS = 4_000_000;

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

function namedPath(scope: EndpointScope, key: string, value: string): Record<string, string> {
  return { ...endpointPath(scope), [key]: requireValue(key, value) };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const PROFILE_BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles";
const ENDPOINT_BASE = `${PROFILE_BASE}/{profileName}/endpoints`;
const ENDPOINT_ITEM = `${ENDPOINT_BASE}/{endpointName}`;
const CUSTOM_DOMAIN_ITEM = `${ENDPOINT_ITEM}/customDomains/{customDomainName}`;
const ORIGIN_ITEM = `${ENDPOINT_ITEM}/origins/{originName}`;

/** CDN management client: hardened URLs, headers, payloads and error surfaces. */
export class CdnClient {
  private readonly baseUrlRaw: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly apiVersion: string;

  constructor(options: ClientOptions = {}) {
    this.baseUrlRaw = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = Math.max(0, Math.min(options.maxRetries ?? 2, 5));
    this.baseDelayMs = Math.max(0, Math.min(options.baseDelayMs ?? 20, 2000));
    this.timeoutMs = Math.max(1, Math.min(options.timeoutMs ?? 15_000, 120_000));
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
  }

  private buildUrl(path: string): string {
    const base = parseBaseUrl(this.baseUrlRaw);
    if (!path.startsWith("/") || path.startsWith("//") || /[\r\n\u0000]/.test(path)) {
      throw new Error("Invalid request path");
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(this.apiVersion)) {
      throw new Error("Invalid api-version");
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${path}`);
    if (url.origin !== base.origin || url.hostname !== base.hostname) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    return url.toString();
  }

  private buildHeaders(payload: string | undefined): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
    }
    if (payload !== undefined) {
      headers.set("Content-Type", "application/json");
    }
    return headers;
  }

  private parseResponse(text: string, ok: boolean, status: number): unknown {
    if (text.length > MAX_RESPONSE_CHARS) {
      throw new ApiError(`Response too large (${status})`, status, "[TRUNCATED]");
    }
    if (text.length === 0) {
      return undefined;
    }
    try {
      return JSON.parse(text);
    } catch {
      if (ok) {
        throw new ApiError(`Malformed JSON response (${status})`, status, "[MALFORMED]");
      }
      return text.slice(0, 4096);
    }
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const url = this.buildUrl(path);
    const headers = this.buildHeaders(body === undefined ? undefined : "json");
    const payload = body === undefined ? undefined : safeJsonStringify(body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = this.parseResponse(text, response.ok, response.status);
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

  private async bodyRequest<T>(method: string, path: string, body: unknown): Promise<T> {
    if (body === undefined || body === null) {
      throw new Error("body is required");
    }
    return this.request<T>(method, path, body);
  }

  /** Checks the availability of a resource name such as a CDN endpoint name. */
  async checkNameAvailability(body: CheckNameAvailabilityInput): Promise<CheckNameAvailabilityOutput | undefined> {
    return this.bodyRequest<CheckNameAvailabilityOutput | undefined>(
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
    return this.bodyRequest<Profile | undefined>(
      "PUT",
      buildPath(`${PROFILE_BASE}/{profileName}`, profilePath(params)),
      params.body
    );
  }

  /** Updates an existing CDN profile with the specified parameters. */
  async updateProfile(params: UpdateProfileParams): Promise<Profile | undefined> {
    return this.bodyRequest<Profile | undefined>(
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
  async generateSsoUri(scope: ProfileScope): Promise<AccountSsoUri | undefined> {
    return this.request<AccountSsoUri | undefined>(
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
    return this.bodyRequest<Endpoint | undefined>("PUT", buildPath(ENDPOINT_ITEM, endpointPath(params)), params.body);
  }

  /** Updates an existing CDN endpoint with the specified parameters. */
  async updateEndpoint(params: UpdateEndpointParams): Promise<Endpoint | undefined> {
    return this.bodyRequest<Endpoint | undefined>("PATCH", buildPath(ENDPOINT_ITEM, endpointPath(params)), params.body);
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
    await this.bodyRequest<undefined>("POST", buildPath(`${ENDPOINT_ITEM}/load`, endpointPath(params)), params.body);
  }

  /** Forcibly purges CDN endpoint content. */
  async purgeContent(params: ContentPathParams): Promise<void> {
    await this.bodyRequest<undefined>("POST", buildPath(`${ENDPOINT_ITEM}/purge`, endpointPath(params)), params.body);
  }

  /** Validates a custom domain mapping to ensure it maps to the correct CNAME in DNS. */
  async validateCustomDomain(params: ValidateCustomDomainParams): Promise<ValidateCustomDomainOutput | undefined> {
    return this.bodyRequest<ValidateCustomDomainOutput | undefined>(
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
    return this.request<CustomDomain | undefined>(
      "GET",
      buildPath(CUSTOM_DOMAIN_ITEM, namedPath(scope, "customDomainName", scope.customDomainName))
    );
  }

  /** Creates a new CDN custom domain within an endpoint. */
  async createCustomDomain(params: CreateCustomDomainParams): Promise<CustomDomain | undefined> {
    return this.bodyRequest<CustomDomain | undefined>(
      "PUT",
      buildPath(CUSTOM_DOMAIN_ITEM, namedPath(params, "customDomainName", params.customDomainName)),
      params.body
    );
  }

  /** Updates an existing CDN custom domain within an endpoint. */
  async updateCustomDomain(params: CreateCustomDomainParams): Promise<CustomDomain | undefined> {
    return this.bodyRequest<CustomDomain | undefined>(
      "PATCH",
      buildPath(CUSTOM_DOMAIN_ITEM, namedPath(params, "customDomainName", params.customDomainName)),
      params.body
    );
  }

  /** Deletes an existing CDN custom domain within an endpoint. */
  async deleteCustomDomain(scope: CustomDomainScope): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      buildPath(CUSTOM_DOMAIN_ITEM, namedPath(scope, "customDomainName", scope.customDomainName))
    );
  }

  /** Lists the existing CDN origins within an endpoint. */
  async listOrigins(scope: EndpointScope): Promise<OriginListResult | undefined> {
    return this.request<OriginListResult | undefined>("GET", buildPath(`${ENDPOINT_ITEM}/origins`, endpointPath(scope)));
  }

  /** Gets an existing CDN origin within an endpoint. */
  async getOrigin(scope: OriginScope): Promise<Origin | undefined> {
    return this.request<Origin | undefined>(
      "GET",
      buildPath(ORIGIN_ITEM, namedPath(scope, "originName", scope.originName))
    );
  }

  /** Creates a new CDN origin within an endpoint. */
  async createOrigin(params: CreateOriginParams): Promise<Origin | undefined> {
    return this.bodyRequest<Origin | undefined>(
      "PUT",
      buildPath(ORIGIN_ITEM, namedPath(params, "originName", params.originName)),
      params.body
    );
  }

  /** Updates an existing CDN origin within an endpoint. */
  async updateOrigin(params: CreateOriginParams): Promise<Origin | undefined> {
    return this.bodyRequest<Origin | undefined>(
      "PATCH",
      buildPath(ORIGIN_ITEM, namedPath(params, "originName", params.originName)),
      params.body
    );
  }

  /** Deletes an existing CDN origin within an endpoint. */
  async deleteOrigin(scope: OriginScope): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      buildPath(ORIGIN_ITEM, namedPath(scope, "originName", scope.originName))
    );
  }
}

export function createClient(options: ClientOptions = {}): CdnClient {
  return new CdnClient(options);
}
