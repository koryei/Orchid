/**
 * Zero-dependency TypeScript SDK for the Azure Traffic Manager Management API
 * (`apisguru-apis-azure.com-trafficmanager-2018-02-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "POST",
    path: "/providers/Microsoft.Network/checkTrafficManagerNameAvailability",
    operationId: "Profiles_CheckTrafficManagerRelativeDnsNameAvailability",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Network/trafficManagerGeographicHierarchies/default",
    operationId: "GeographicHierarchies_GetDefault",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficmanagerprofiles",
    operationId: "Profiles_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles",
    operationId: "Profiles_ListByResourceGroup",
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

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Traffic routing method of a Traffic Manager profile. */
export type TrafficRoutingMethod = "Performance" | "Priority" | "Weighted" | "Geographic";

/** Status of a Traffic Manager profile. */
export type ProfileStatus = "Enabled" | "Disabled";

/** Traffic View enrollment status of a Traffic Manager profile. */
export type TrafficViewEnrollmentStatus = "Enabled" | "Disabled";

/** Monitor protocol used to probe endpoint health. */
export type MonitorProtocol = "HTTP" | "HTTPS" | "TCP";

/** Profile-level monitoring status. */
export type ProfileMonitorStatus = "CheckingEndpoints" | "Online" | "Degraded" | "Disabled" | "Inactive";

/** Monitoring status of one endpoint. */
export type EndpointMonitorStatus = "CheckingEndpoint" | "Online" | "Degraded" | "Disabled" | "Inactive" | "Stopped";

/** Status of one endpoint. */
export type EndpointStatus = "Enabled" | "Disabled";

/** The core properties of ARM resources. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** The resource model definition for an ARM tracked top level resource. */
export interface TrackedResource extends Resource {
  readonly location?: string;
  readonly tags?: Record<string, string>;
}

/** The resource model definition for an ARM proxy resource. */
export interface ProxyResource extends Resource {}

/** DNS settings of a Traffic Manager profile. */
export interface DnsConfig {
  readonly fqdn?: string;
  readonly relativeName?: string;
  readonly ttl?: number;
}

/** Endpoint monitoring settings of a Traffic Manager profile. */
export interface MonitorConfig {
  readonly intervalInSeconds?: number;
  readonly path?: string;
  readonly port?: number;
  readonly profileMonitorStatus?: ProfileMonitorStatus;
  readonly protocol?: MonitorProtocol;
  readonly timeoutInSeconds?: number;
  readonly toleratedNumberOfFailures?: number;
}

/** Properties of a Traffic Manager endpoint. */
export interface EndpointProperties {
  readonly endpointLocation?: string;
  readonly endpointMonitorStatus?: EndpointMonitorStatus;
  readonly endpointStatus?: EndpointStatus;
  readonly geoMapping?: readonly string[];
  readonly minChildEndpoints?: number;
  readonly priority?: number;
  readonly target?: string;
  readonly targetResourceId?: string;
  readonly weight?: number;
}

/** A Traffic Manager endpoint. */
export interface Endpoint extends ProxyResource {
  readonly properties?: EndpointProperties;
}

/** Properties of a Traffic Manager profile. */
export interface ProfileProperties {
  readonly dnsConfig?: DnsConfig;
  readonly endpoints?: readonly Endpoint[];
  readonly monitorConfig?: MonitorConfig;
  readonly profileStatus?: ProfileStatus;
  readonly trafficRoutingMethod?: TrafficRoutingMethod;
  readonly trafficViewEnrollmentStatus?: TrafficViewEnrollmentStatus;
}

/** A Traffic Manager profile. */
export interface Profile extends TrackedResource {
  readonly properties?: ProfileProperties;
}

/** The list Traffic Manager profiles operation response. */
export interface ProfileListResult {
  readonly value?: readonly Profile[];
}

/** A region in the Geographic hierarchy. */
export interface Region {
  readonly code?: string;
  readonly name?: string;
  readonly regions?: readonly Region[];
}

/** Properties of the Geographic hierarchy. */
export interface GeographicHierarchyProperties {
  readonly geographicHierarchy?: Region;
}

/** The Geographic hierarchy used by the Geographic traffic routing method. */
export interface TrafficManagerGeographicHierarchy extends ProxyResource {
  readonly properties?: GeographicHierarchyProperties;
}

/** Parameters supplied to the check name operation. */
export interface CheckTrafficManagerRelativeDnsNameAvailabilityParameters {
  readonly name?: string;
  readonly type?: string;
}

/** Traffic Manager name availability response. */
export interface TrafficManagerNameAvailability {
  readonly message?: string;
  readonly name?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: string;
  readonly type?: string;
}

/** The result of a delete request or operation. */
export interface DeleteOperationResult {
  readonly boolean?: boolean;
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

/** Parameters identifying one Traffic Manager profile. */
export interface ProfileParams {
  readonly resourceGroupName: string;
  readonly profileName: string;
}

/** Parameters identifying one Traffic Manager endpoint. */
export interface EndpointParams extends ProfileParams {
  readonly endpointType: string;
  readonly endpointName: string;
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
const DEFAULT_API_VERSION = "2018-02-01";
const SUBSCRIPTION_PROFILES = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficmanagerprofiles";
const RESOURCE_GROUP_PROFILES =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles";
const PROFILE_PATH = `${RESOURCE_GROUP_PROFILES}/{profileName}`;
const ENDPOINT_PATH = `${PROFILE_PATH}/{endpointType}/{endpointName}`;
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Traffic Manager Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN, subscriptionId });
 * const profiles = await client.listProfilesBySubscription();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions & { subscriptionId?: string } = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST .../checkTrafficManagerNameAvailability` — check relative DNS name availability. */
  async checkTrafficManagerRelativeDnsNameAvailability(
    body: CheckTrafficManagerRelativeDnsNameAvailabilityParameters,
    options: RequestOptions = {}
  ): Promise<TrafficManagerNameAvailability> {
    return this.request<TrafficManagerNameAvailability>(
      "POST",
      "/providers/Microsoft.Network/checkTrafficManagerNameAvailability",
      {},
      body,
      options
    );
  }

  /** `GET .../trafficManagerGeographicHierarchies/default` — default geographic hierarchy. */
  async getGeographicHierarchyDefault(options: RequestOptions = {}): Promise<TrafficManagerGeographicHierarchy> {
    return this.request<TrafficManagerGeographicHierarchy>(
      "GET",
      "/providers/Microsoft.Network/trafficManagerGeographicHierarchies/default",
      {},
      undefined,
      options
    );
  }

  /** `GET .../trafficmanagerprofiles` — list profiles within a subscription. */
  async listProfilesBySubscription(options: RequestOptions = {}): Promise<ProfileListResult> {
    return this.request<ProfileListResult>("GET", SUBSCRIPTION_PROFILES, {}, undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../trafficmanagerprofiles` — list profiles in a group. */
  async listProfilesByResourceGroup(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ProfileListResult> {
    return this.request<ProfileListResult>("GET", RESOURCE_GROUP_PROFILES, { resourceGroupName }, undefined, options);
  }

  /** `GET .../trafficmanagerprofiles/{profileName}` — get one profile. */
  async getProfile(params: ProfileParams, options: RequestOptions = {}): Promise<Profile> {
    return this.request<Profile>("GET", PROFILE_PATH, { ...params }, undefined, options);
  }

  /** `PUT .../trafficmanagerprofiles/{profileName}` — create or update one profile. */
  async createOrUpdateProfile(params: ProfileParams, body: Profile, options: RequestOptions = {}): Promise<Profile> {
    return this.request<Profile>("PUT", PROFILE_PATH, { ...params }, body, options);
  }

  /** `PATCH .../trafficmanagerprofiles/{profileName}` — update one profile. */
  async updateProfile(params: ProfileParams, body: Profile, options: RequestOptions = {}): Promise<Profile> {
    return this.request<Profile>("PATCH", PROFILE_PATH, { ...params }, body, options);
  }

  /** `DELETE .../trafficmanagerprofiles/{profileName}` — delete one profile. */
  async deleteProfile(params: ProfileParams, options: RequestOptions = {}): Promise<DeleteOperationResult | undefined> {
    return this.request<DeleteOperationResult | undefined>("DELETE", PROFILE_PATH, { ...params }, undefined, options);
  }

  /** `GET .../{profileName}/{endpointType}/{endpointName}` — get one endpoint. */
  async getEndpoint(params: EndpointParams, options: RequestOptions = {}): Promise<Endpoint> {
    return this.request<Endpoint>("GET", ENDPOINT_PATH, { ...params }, undefined, options);
  }

  /** `PUT .../{profileName}/{endpointType}/{endpointName}` — create or update one endpoint. */
  async createOrUpdateEndpoint(
    params: EndpointParams,
    body: Endpoint,
    options: RequestOptions = {}
  ): Promise<Endpoint> {
    return this.request<Endpoint>("PUT", ENDPOINT_PATH, { ...params }, body, options);
  }

  /** `PATCH .../{profileName}/{endpointType}/{endpointName}` — update one endpoint. */
  async updateEndpoint(params: EndpointParams, body: Endpoint, options: RequestOptions = {}): Promise<Endpoint> {
    return this.request<Endpoint>("PATCH", ENDPOINT_PATH, { ...params }, body, options);
  }

  /** `DELETE .../{profileName}/{endpointType}/{endpointName}` — delete one endpoint. */
  async deleteEndpoint(
    params: EndpointParams,
    options: RequestOptions = {}
  ): Promise<DeleteOperationResult | undefined> {
    return this.request<DeleteOperationResult | undefined>("DELETE", ENDPOINT_PATH, { ...params }, undefined, options);
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
export function createClient(options: ClientOptions & { subscriptionId?: string } = {}): OrchidClient {
  return new OrchidClient(options);
}
