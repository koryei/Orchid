/**
 * Zero-dependency TypeScript SDK for the Azure Traffic Manager management API
 * (`apisguru-apis-azure.com-trafficmanager-2017-05-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const CHECK_NAME_AVAILABILITY_PATH = "/providers/Microsoft.Network/checkTrafficManagerNameAvailability";
const GEOGRAPHIC_HIERARCHIES_PATH = "/providers/Microsoft.Network/trafficManagerGeographicHierarchies/default";
const PROFILES_SUBSCRIPTION_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficmanagerprofiles";
const PROFILES_GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles";
const PROFILE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}";
const ENDPOINT_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "POST",
    path: CHECK_NAME_AVAILABILITY_PATH,
    operationId: "Profiles_CheckTrafficManagerRelativeDnsNameAvailability",
  },
  {
    method: "GET",
    path: GEOGRAPHIC_HIERARCHIES_PATH,
    operationId: "GeographicHierarchies_GetDefault",
  },
  {
    method: "GET",
    path: PROFILES_SUBSCRIPTION_PATH,
    operationId: "Profiles_ListBySubscription",
  },
  {
    method: "GET",
    path: PROFILES_GROUP_PATH,
    operationId: "Profiles_ListByResourceGroup",
  },
  { method: "DELETE", path: PROFILE_PATH, operationId: "Profiles_Delete" },
  { method: "GET", path: PROFILE_PATH, operationId: "Profiles_Get" },
  { method: "PATCH", path: PROFILE_PATH, operationId: "Profiles_Update" },
  { method: "PUT", path: PROFILE_PATH, operationId: "Profiles_CreateOrUpdate" },
  { method: "DELETE", path: ENDPOINT_PATH, operationId: "Endpoints_Delete" },
  { method: "GET", path: ENDPOINT_PATH, operationId: "Endpoints_Get" },
  { method: "PATCH", path: ENDPOINT_PATH, operationId: "Endpoints_Update" },
  { method: "PUT", path: ENDPOINT_PATH, operationId: "Endpoints_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The core properties of ARM resources. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** The resource model definition for an ARM proxy resource. */
export interface ProxyResource extends Resource {}

/** The resource model definition for an ARM tracked top level resource. */
export interface TrackedResource extends Resource {
  readonly location?: string;
  readonly tags?: Readonly<Record<string, string>>;
}

/** The status of the Traffic Manager profile. */
export type ProfileStatus = "Enabled" | "Disabled";

/** The traffic routing method of the Traffic Manager profile. */
export type TrafficRoutingMethod = "Performance" | "Priority" | "Weighted" | "Geographic";

/** The profile-level monitoring status of the Traffic Manager profile. */
export type ProfileMonitorStatus = "CheckingEndpoints" | "Online" | "Degraded" | "Disabled" | "Inactive";

/** The protocol (HTTP, HTTPS or TCP) used to probe for endpoint health. */
export type MonitorProtocol = "HTTP" | "HTTPS" | "TCP";

/** The monitoring status of an endpoint. */
export type EndpointMonitorStatus = "CheckingEndpoint" | "Online" | "Degraded" | "Disabled" | "Inactive" | "Stopped";

/** The status of an endpoint. */
export type EndpointStatus = "Enabled" | "Disabled";

/** Class containing DNS settings in a Traffic Manager profile. */
export interface DnsConfig {
  readonly fqdn?: string;
  readonly relativeName?: string;
  readonly ttl?: number;
}

/** Class containing endpoint monitoring settings in a Traffic Manager profile. */
export interface MonitorConfig {
  readonly intervalInSeconds?: number;
  readonly path?: string;
  readonly port?: number;
  readonly profileMonitorStatus?: ProfileMonitorStatus;
  readonly protocol?: MonitorProtocol;
  readonly timeoutInSeconds?: number;
  readonly toleratedNumberOfFailures?: number;
}

/** Class representing the properties of a Traffic Manager endpoint. */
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

/** Class representing a Traffic Manager endpoint. */
export interface Endpoint extends ProxyResource {
  readonly properties?: EndpointProperties;
}

/** Class representing the Traffic Manager profile properties. */
export interface ProfileProperties {
  readonly dnsConfig?: DnsConfig;
  readonly endpoints?: readonly Endpoint[];
  readonly monitorConfig?: MonitorConfig;
  readonly profileStatus?: ProfileStatus;
  readonly trafficRoutingMethod?: TrafficRoutingMethod;
}

/** Class representing a Traffic Manager profile. */
export interface Profile extends TrackedResource {
  readonly properties?: ProfileProperties;
}

/** The list Traffic Manager profiles operation response. */
export interface ProfileListResult {
  readonly value?: readonly Profile[];
}

/** The result of a delete request or operation. */
export interface DeleteOperationResult {
  readonly boolean?: boolean;
}

/** The content of an error returned by the Azure Resource Manager. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly details?: readonly CloudErrorBody[];
  readonly message?: string;
  readonly target?: string;
}

/** An error returned by the Azure Resource Manager. */
export interface CloudError {
  readonly error?: CloudErrorBody;
}

/** Parameters supplied to the check Traffic Manager name operation. */
export interface CheckTrafficManagerRelativeDnsNameAvailabilityParameters {
  readonly name?: string;
  readonly type?: string;
}

/** Class representing a Traffic Manager name availability response. */
export interface TrafficManagerNameAvailability {
  readonly message?: string;
  readonly name?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: string;
  readonly type?: string;
}

/** Class representing a region in the Geographic hierarchy. */
export interface Region {
  readonly code?: string;
  readonly name?: string;
  readonly regions?: readonly Region[];
}

/** Class representing the properties of the Geographic hierarchy. */
export interface GeographicHierarchyProperties {
  readonly geographicHierarchy?: Region;
}

/** Class representing the Geographic hierarchy used with the Geographic routing method. */
export interface TrafficManagerGeographicHierarchy extends ProxyResource {
  readonly properties?: GeographicHierarchyProperties;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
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

/** Options accepted by `Profiles_ListBySubscription`. */
export interface SubscriptionParams {
  readonly subscriptionId: string;
  readonly apiVersion?: string;
}

/** Options accepted by `Profiles_ListByResourceGroup`. */
export interface ResourceGroupParams extends SubscriptionParams {
  readonly resourceGroupName: string;
}

/** Options accepted by the profile-level operations. */
export interface ProfileParams extends ResourceGroupParams {
  readonly profileName: string;
}

/** Options accepted by the endpoint-level operations. */
export interface EndpointParams extends ProfileParams {
  readonly endpointType: string;
  readonly endpointName: string;
}

/** Options accepted by `GeographicHierarchies_GetDefault`. */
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
const DEFAULT_API_VERSION = "2017-05-01";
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
 * Typed client for the Azure Traffic Manager management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const profiles = await client.profilesListBySubscription({ subscriptionId: id });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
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
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /providers/Microsoft.Network/checkTrafficManagerNameAvailability` — check a relative DNS name. */
  async checkTrafficManagerRelativeDnsNameAvailability(
    body: CheckTrafficManagerRelativeDnsNameAvailabilityParameters,
    params: ApiVersionParams = {},
    options: RequestOptions = {}
  ): Promise<TrafficManagerNameAvailability> {
    return this.request<TrafficManagerNameAvailability>(
      "POST",
      CHECK_NAME_AVAILABILITY_PATH,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `GET /providers/Microsoft.Network/trafficManagerGeographicHierarchies/default` — default geo hierarchy. */
  async geographicHierarchiesGetDefault(
    params: ApiVersionParams = {},
    options: RequestOptions = {}
  ): Promise<TrafficManagerGeographicHierarchy> {
    return this.request<TrafficManagerGeographicHierarchy>(
      "GET",
      GEOGRAPHIC_HIERARCHIES_PATH,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficmanagerprofiles` — list all profiles. */
  async profilesListBySubscription(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ProfileListResult> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Network/trafficmanagerprofiles`;
    return this.request<ProfileListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles` — list by group. */
  async profilesListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ProfileListResult> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Network/trafficmanagerprofiles";
    return this.request<ProfileListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../trafficmanagerprofiles/{profileName}` — get a profile. */
  async profilesGet(params: ProfileParams, options: RequestOptions = {}): Promise<Profile> {
    return this.request<Profile>(
      "GET",
      this.profilePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../trafficmanagerprofiles/{profileName}` — create or update a profile. */
  async profilesCreateOrUpdate(
    params: ProfileParams,
    body: Profile,
    options: RequestOptions = {}
  ): Promise<Profile> {
    return this.request<Profile>(
      "PUT",
      this.profilePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PATCH .../trafficmanagerprofiles/{profileName}` — update a profile. */
  async profilesUpdate(params: ProfileParams, body: Profile, options: RequestOptions = {}): Promise<Profile> {
    return this.request<Profile>(
      "PATCH",
      this.profilePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../trafficmanagerprofiles/{profileName}` — delete a profile. */
  async profilesDelete(
    params: ProfileParams,
    options: RequestOptions = {}
  ): Promise<DeleteOperationResult | undefined> {
    return this.request<DeleteOperationResult | undefined>(
      "DELETE",
      this.profilePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}` — get an endpoint. */
  async endpointsGet(params: EndpointParams, options: RequestOptions = {}): Promise<Endpoint> {
    return this.request<Endpoint>(
      "GET",
      this.endpointPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}` — create or update an endpoint. */
  async endpointsCreateOrUpdate(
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

  /** `PATCH .../trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}` — update an endpoint. */
  async endpointsUpdate(params: EndpointParams, body: Endpoint, options: RequestOptions = {}): Promise<Endpoint> {
    return this.request<Endpoint>(
      "PATCH",
      this.endpointPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}` — delete an endpoint. */
  async endpointsDelete(
    params: EndpointParams,
    options: RequestOptions = {}
  ): Promise<DeleteOperationResult | undefined> {
    return this.request<DeleteOperationResult | undefined>(
      "DELETE",
      this.endpointPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private profilePath(params: ProfileParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      `/providers/Microsoft.Network/trafficmanagerprofiles/${encodeSegment(params.profileName, "profileName")}`
    );
  }

  private endpointPath(params: EndpointParams): string {
    return (
      `${this.profilePath(params)}` +
      `/${encodeSegment(params.endpointType, "endpointType")}` +
      `/${encodeSegment(params.endpointName, "endpointName")}`
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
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
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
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
