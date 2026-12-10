/**
 * Zero-dependency TypeScript SDK for the Azure Traffic Manager Management API
 * (`apisguru-apis-azure.com-trafficmanager-2018-03-01-swagger`).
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
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/heatMaps/{heatMapType}",
    operationId: "HeatMap_Get",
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
export type QueryValue =
  | string
  | number
  | boolean
  | readonly (string | number)[]
  | null
  | undefined;

/** Path parameters accepted by the templated routes. */
export type PathValue = string | number | boolean;

/** Header name and value pair attached to a Traffic Manager endpoint probe. */
export interface CustomHeader {
  readonly name?: string;
  readonly value?: string;
}

/** DNS settings of a Traffic Manager profile. */
export interface DnsConfig {
  readonly fqdn?: string;
  readonly relativeName?: string;
  readonly ttl?: number;
}

/** Endpoint monitoring settings of a Traffic Manager profile. */
export interface MonitorConfig {
  readonly customHeaders?: readonly CustomHeader[];
  readonly expectedStatusCodeRanges?: readonly { readonly min?: number; readonly max?: number }[];
  readonly intervalInSeconds?: number;
  readonly path?: string;
  readonly port?: number;
  readonly profileMonitorStatus?: string;
  readonly protocol?: string;
  readonly timeoutInSeconds?: number;
  readonly toleratedNumberOfFailures?: number;
}

/** Properties of a Traffic Manager endpoint. */
export interface EndpointProperties {
  readonly customHeaders?: readonly CustomHeader[];
  readonly endpointLocation?: string;
  readonly endpointMonitorStatus?: string;
  readonly endpointStatus?: string;
  readonly geoMapping?: readonly string[];
  readonly minChildEndpoints?: number;
  readonly priority?: number;
  readonly target?: string;
  readonly targetResourceId?: string;
  readonly weight?: number;
}

/** Properties of a Traffic Manager profile. */
export interface ProfileProperties {
  readonly dnsConfig?: DnsConfig;
  readonly endpoints?: readonly Endpoint[];
  readonly monitorConfig?: MonitorConfig;
  readonly profileStatus?: string;
  readonly trafficRoutingMethod?: string;
  readonly trafficViewEnrollmentStatus?: string;
}

/** Core ARM resource properties. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** ARM proxy resource (no location or tags). */
export interface ProxyResource extends Resource {}

/** ARM tracked top level resource. */
export interface TrackedResource extends Resource {
  readonly location?: string;
  readonly tags?: Record<string, string>;
}

/** A Traffic Manager endpoint. */
export interface Endpoint extends ProxyResource {
  readonly properties?: EndpointProperties;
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

/** Sparse representation of a Traffic Manager endpoint inside a heatmap. */
export interface HeatMapEndpoint {
  readonly endpointId?: number;
  readonly resourceId?: string;
}

/** Query experience produced in a heatmap calculation. */
export interface QueryExperience {
  readonly endpointId: number;
  readonly queryCount: number;
  readonly latency?: number;
}

/** Traffic flow properties of a heatmap. */
export interface TrafficFlow {
  readonly latitude?: number;
  readonly longitude?: number;
  readonly queryExperiences?: readonly QueryExperience[];
  readonly sourceIp?: string;
}

/** Properties of a Traffic Manager heatmap. */
export interface HeatMapProperties {
  readonly endTime?: string;
  readonly endpoints?: readonly HeatMapEndpoint[];
  readonly startTime?: string;
  readonly trafficFlows?: readonly TrafficFlow[];
}

/** A Traffic Manager heatmap. */
export interface HeatMapModel extends ProxyResource {
  readonly properties?: HeatMapProperties;
}

/** Parameters supplied to the name availability check. */
export interface CheckTrafficManagerRelativeDnsNameAvailabilityParameters {
  readonly name?: string;
  readonly type?: string;
}

/** The Traffic Manager name availability response. */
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

/** Body of an Azure Resource Manager error. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
  readonly details?: readonly CloudErrorBody[];
}

/** An error returned by the Azure Resource Manager. */
export interface CloudError {
  readonly error?: CloudErrorBody;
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
  signal?: AbortSignal;
  apiVersion?: string;
}

/** Subscription scoped parameters. */
export interface SubscriptionParams {
  subscriptionId: string;
}

/** Subscription + resource group scoped parameters. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Subscription + resource group + profile scoped parameters. */
export interface ProfileParams extends ResourceGroupParams {
  profileName: string;
}

/** Profile + endpoint type + endpoint name scoped parameters. */
export interface EndpointParams extends ProfileParams {
  endpointType: string;
  endpointName: string;
}

/** Profile + heatmap type scoped parameters. */
export interface HeatMapParams extends ProfileParams {
  heatMapType: string;
  /** Top left latitude,longitude pair of the viewport. */
  topLeft?: readonly number[];
  /** Bottom right latitude,longitude pair of the viewport. */
  botRight?: readonly number[];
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
const DEFAULT_API_VERSION = "2018-03-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const NAME_AVAILABILITY_PATH = "/providers/Microsoft.Network/checkTrafficManagerNameAvailability";
const GEOGRAPHIC_HIERARCHY_PATH = "/providers/Microsoft.Network/trafficManagerGeographicHierarchies/default";
const SUBSCRIPTION_PROFILES_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficmanagerprofiles";
const RESOURCE_GROUP_PROFILES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles";
const PROFILE_PATH = `${RESOURCE_GROUP_PROFILES_PATH}/{profileName}`;
const HEAT_MAP_PATH = `${PROFILE_PATH}/heatMaps/{heatMapType}`;
const ENDPOINT_PATH = `${PROFILE_PATH}/{endpointType}/{endpointName}`;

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

function formatQueryValue(value: Exclude<QueryValue, null | undefined>): string {
  return Array.isArray(value) ? value.join(",") : String(value);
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
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const profiles = await client.profilesListBySubscription(subscriptionId);
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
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
      const value = pathParams[key];
      if (value === undefined) {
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
        url.searchParams.set(key, formatQueryValue(value));
      }
    }
    return url;
  }

  /** `POST /providers/Microsoft.Network/checkTrafficManagerNameAvailability` */
  async profilesCheckTrafficManagerRelativeDnsNameAvailability(
    body: CheckTrafficManagerRelativeDnsNameAvailabilityParameters,
    options: RequestOptions = {}
  ): Promise<TrafficManagerNameAvailability> {
    return this.request<TrafficManagerNameAvailability>("POST", NAME_AVAILABILITY_PATH, {}, {}, options, body);
  }

  /** `GET /providers/Microsoft.Network/trafficManagerGeographicHierarchies/default` */
  async geographicHierarchiesGetDefault(options: RequestOptions = {}): Promise<TrafficManagerGeographicHierarchy> {
    return this.request<TrafficManagerGeographicHierarchy>("GET", GEOGRAPHIC_HIERARCHY_PATH, {}, {}, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficmanagerprofiles` */
  async profilesListBySubscription(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ProfileListResult> {
    return this.request<ProfileListResult>(
      "GET",
      SUBSCRIPTION_PROFILES_PATH,
      { subscriptionId: params.subscriptionId },
      {},
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles` */
  async profilesListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ProfileListResult> {
    return this.request<ProfileListResult>(
      "GET",
      RESOURCE_GROUP_PROFILES_PATH,
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName },
      {},
      options
    );
  }

  /** `DELETE .../trafficmanagerprofiles/{profileName}` */
  async profilesDelete(params: ProfileParams, options: RequestOptions = {}): Promise<DeleteOperationResult | undefined> {
    return this.request<DeleteOperationResult | undefined>("DELETE", PROFILE_PATH, this.profilePath(params), {}, options);
  }

  /** `GET .../trafficmanagerprofiles/{profileName}` */
  async profilesGet(params: ProfileParams, options: RequestOptions = {}): Promise<Profile> {
    return this.request<Profile>("GET", PROFILE_PATH, this.profilePath(params), {}, options);
  }

  /** `PATCH .../trafficmanagerprofiles/{profileName}` */
  async profilesUpdate(params: ProfileParams, body: Profile, options: RequestOptions = {}): Promise<Profile> {
    return this.request<Profile>("PATCH", PROFILE_PATH, this.profilePath(params), {}, options, body);
  }

  /** `PUT .../trafficmanagerprofiles/{profileName}` */
  async profilesCreateOrUpdate(params: ProfileParams, body: Profile, options: RequestOptions = {}): Promise<Profile> {
    return this.request<Profile>("PUT", PROFILE_PATH, this.profilePath(params), {}, options, body);
  }

  /** `GET .../trafficmanagerprofiles/{profileName}/heatMaps/{heatMapType}` */
  async heatMapGet(params: HeatMapParams, options: RequestOptions = {}): Promise<HeatMapModel> {
    return this.request<HeatMapModel>(
      "GET",
      HEAT_MAP_PATH,
      { ...this.profilePath(params), heatMapType: params.heatMapType },
      { topLeft: params.topLeft, botRight: params.botRight },
      options
    );
  }

  /** `DELETE .../trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}` */
  async endpointsDelete(params: EndpointParams, options: RequestOptions = {}): Promise<DeleteOperationResult | undefined> {
    return this.request<DeleteOperationResult | undefined>(
      "DELETE",
      ENDPOINT_PATH,
      this.endpointPath(params),
      {},
      options
    );
  }

  /** `GET .../trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}` */
  async endpointsGet(params: EndpointParams, options: RequestOptions = {}): Promise<Endpoint> {
    return this.request<Endpoint>("GET", ENDPOINT_PATH, this.endpointPath(params), {}, options);
  }

  /** `PATCH .../trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}` */
  async endpointsUpdate(params: EndpointParams, body: Endpoint, options: RequestOptions = {}): Promise<Endpoint> {
    return this.request<Endpoint>("PATCH", ENDPOINT_PATH, this.endpointPath(params), {}, options, body);
  }

  /** `PUT .../trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}` */
  async endpointsCreateOrUpdate(params: EndpointParams, body: Endpoint, options: RequestOptions = {}): Promise<Endpoint> {
    return this.request<Endpoint>("PUT", ENDPOINT_PATH, this.endpointPath(params), {}, options, body);
  }

  private profilePath(params: ProfileParams): Record<string, PathValue> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      profileName: params.profileName,
    };
  }

  private endpointPath(params: EndpointParams): Record<string, PathValue> {
    return {
      ...this.profilePath(params),
      endpointType: params.endpointType,
      endpointName: params.endpointName,
    };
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
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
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
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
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
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
