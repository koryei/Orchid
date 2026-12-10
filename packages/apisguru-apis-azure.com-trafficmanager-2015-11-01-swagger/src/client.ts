/**
 * Zero-dependency TypeScript SDK for the Azure Traffic Manager REST API (2015-11-01).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Resource {
  id?: string;
  location?: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
}

export interface SubResource {
  id?: string;
}

export interface DnsConfig {
  fqdn?: string;
  relativeName?: string;
  ttl?: number;
}

export interface MonitorConfig {
  path?: string;
  port?: number;
  profileMonitorStatus?: string;
  protocol?: string;
}

export interface EndpointProperties {
  endpointLocation?: string;
  endpointMonitorStatus?: string;
  endpointStatus?: string;
  minChildEndpoints?: number;
  priority?: number;
  target?: string;
  targetResourceId?: string;
  weight?: number;
}

export interface Endpoint {
  id?: string;
  name?: string;
  properties?: EndpointProperties;
  type?: string;
}

export interface ProfileProperties {
  dnsConfig?: DnsConfig;
  endpoints?: Endpoint[];
  monitorConfig?: MonitorConfig;
  profileStatus?: string;
  trafficRoutingMethod?: string;
}

export interface Profile extends Resource {
  properties?: ProfileProperties;
}

export interface ProfileListResult {
  value?: Profile[];
}

export interface CheckTrafficManagerRelativeDnsNameAvailabilityParameters {
  name?: string;
  type?: string;
}

export interface TrafficManagerNameAvailability {
  message?: string;
  name?: string;
  nameAvailable?: boolean;
  reason?: string;
  type?: string;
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

export interface SubscriptionScope {
  subscriptionId: string;
}

export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

export interface ProfileScope extends ResourceGroupScope {
  profileName: string;
}

export interface EndpointScope extends ProfileScope {
  endpointType: string;
  endpointName: string;
}

export interface CheckNameAvailabilityParams {
  body: CheckTrafficManagerRelativeDnsNameAvailabilityParameters;
}

export interface CreateOrUpdateProfileParams extends ProfileScope {
  body: Profile;
}

export interface UpdateProfileParams extends ProfileScope {
  body: Profile;
}

export interface CreateOrUpdateEndpointParams extends EndpointScope {
  body: Endpoint;
}

export interface UpdateEndpointParams extends EndpointScope {
  body: Endpoint;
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
  {
    method: "POST",
    path: "/providers/Microsoft.Network/checkTrafficManagerNameAvailability",
    operationId: "Profiles_CheckTrafficManagerRelativeDnsNameAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficmanagerprofiles",
    operationId: "Profiles_ListAll",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles",
    operationId: "Profiles_ListAllInResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}",
    operationId: "Profiles_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}",
    operationId: "Profiles_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}",
    operationId: "Profiles_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}",
    operationId: "Profiles_CreateOrUpdate",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}",
    operationId: "Endpoints_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}",
    operationId: "Endpoints_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}",
    operationId: "Endpoints_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}",
    operationId: "Endpoints_CreateOrUpdate",
  },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2015-11-01";

export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (
    raw.length === 0 ||
    raw.includes("..") ||
    raw.includes("\\") ||
    /[\r\n\u0000]/.test(raw) ||
    /%2e/i.test(raw)
  ) {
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

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface ResolvedProfileScope {
  subscriptionId: string;
  resourceGroupName: string;
  profileName: string;
}

interface ResolvedEndpointScope extends ResolvedProfileScope {
  endpointType: string;
  endpointName: string;
}

export class TrafficManagerClient {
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

  private buildUrl(path: string, query: Record<string, string | number | undefined>): string {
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
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | number | undefined>,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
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

  /** Checks the availability of a Traffic Manager relative DNS name. */
  async checkNameAvailability(params: CheckNameAvailabilityParams): Promise<TrafficManagerNameAvailability | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<TrafficManagerNameAvailability | undefined>(
      "POST",
      "/providers/Microsoft.Network/checkTrafficManagerNameAvailability",
      {},
      params.body
    );
  }

  /** Lists all Traffic Manager profiles within a subscription. */
  async listAllProfiles(params: SubscriptionScope): Promise<ProfileListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<ProfileListResult | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficmanagerprofiles", {
        subscriptionId,
      }),
      {}
    );
  }

  /** Lists all Traffic Manager profiles within a resource group. */
  async listProfilesInResourceGroup(params: ResourceGroupScope): Promise<ProfileListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    return this.request<ProfileListResult | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles",
        { subscriptionId, resourceGroupName }
      ),
      {}
    );
  }

  /** Gets a Traffic Manager profile. */
  async getProfile(params: ProfileScope): Promise<Profile | undefined> {
    const { subscriptionId, resourceGroupName, profileName } = resolveProfileScope(params);
    return this.request<Profile | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}",
        { subscriptionId, resourceGroupName, profileName }
      ),
      {}
    );
  }

  /** Creates or updates a Traffic Manager profile. */
  async createOrUpdateProfile(params: CreateOrUpdateProfileParams): Promise<Profile | undefined> {
    const { subscriptionId, resourceGroupName, profileName } = resolveProfileScope(params);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<Profile | undefined>(
      "PUT",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}",
        { subscriptionId, resourceGroupName, profileName }
      ),
      {},
      params.body
    );
  }

  /** Updates a Traffic Manager profile. */
  async updateProfile(params: UpdateProfileParams): Promise<Profile | undefined> {
    const { subscriptionId, resourceGroupName, profileName } = resolveProfileScope(params);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<Profile | undefined>(
      "PATCH",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}",
        { subscriptionId, resourceGroupName, profileName }
      ),
      {},
      params.body
    );
  }

  /** Deletes a Traffic Manager profile. */
  async deleteProfile(params: ProfileScope): Promise<void> {
    const { subscriptionId, resourceGroupName, profileName } = resolveProfileScope(params);
    await this.request<undefined>(
      "DELETE",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}",
        { subscriptionId, resourceGroupName, profileName }
      ),
      {}
    );
  }

  /** Gets a Traffic Manager endpoint. */
  async getEndpoint(params: EndpointScope): Promise<Endpoint | undefined> {
    const { subscriptionId, resourceGroupName, profileName, endpointType, endpointName } =
      resolveEndpointScope(params);
    return this.request<Endpoint | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}",
        { subscriptionId, resourceGroupName, profileName, endpointType, endpointName }
      ),
      {}
    );
  }

  /** Creates or updates a Traffic Manager endpoint. */
  async createOrUpdateEndpoint(params: CreateOrUpdateEndpointParams): Promise<Endpoint | undefined> {
    const { subscriptionId, resourceGroupName, profileName, endpointType, endpointName } =
      resolveEndpointScope(params);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<Endpoint | undefined>(
      "PUT",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}",
        { subscriptionId, resourceGroupName, profileName, endpointType, endpointName }
      ),
      {},
      params.body
    );
  }

  /** Updates a Traffic Manager endpoint. */
  async updateEndpoint(params: UpdateEndpointParams): Promise<Endpoint | undefined> {
    const { subscriptionId, resourceGroupName, profileName, endpointType, endpointName } =
      resolveEndpointScope(params);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<Endpoint | undefined>(
      "PATCH",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}",
        { subscriptionId, resourceGroupName, profileName, endpointType, endpointName }
      ),
      {},
      params.body
    );
  }

  /** Deletes a Traffic Manager endpoint. */
  async deleteEndpoint(params: EndpointScope): Promise<void> {
    const { subscriptionId, resourceGroupName, profileName, endpointType, endpointName } =
      resolveEndpointScope(params);
    await this.request<undefined>(
      "DELETE",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}",
        { subscriptionId, resourceGroupName, profileName, endpointType, endpointName }
      ),
      {}
    );
  }
}

function resolveProfileScope(params: ProfileScope): ResolvedProfileScope {
  return {
    subscriptionId: requireValue("subscriptionId", params.subscriptionId),
    resourceGroupName: requireValue("resourceGroupName", params.resourceGroupName),
    profileName: requireValue("profileName", params.profileName),
  };
}

function resolveEndpointScope(params: EndpointScope): ResolvedEndpointScope {
  return {
    subscriptionId: requireValue("subscriptionId", params.subscriptionId),
    resourceGroupName: requireValue("resourceGroupName", params.resourceGroupName),
    profileName: requireValue("profileName", params.profileName),
    endpointType: requireValue("endpointType", params.endpointType),
    endpointName: requireValue("endpointName", params.endpointName),
  };
}

export function createClient(options: ClientOptions = {}): TrafficManagerClient {
  return new TrafficManagerClient(options);
}
