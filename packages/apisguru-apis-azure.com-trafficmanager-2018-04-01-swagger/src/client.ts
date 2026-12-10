/**
 * Zero-dependency TypeScript SDK for the Azure Traffic Manager management API
 * (`apisguru-apis-azure.com-trafficmanager-2018-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import type { DeleteOperationResult } from "./delete-result";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Traffic Manager OpenAPI document. */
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
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficManagerUserMetricsKeys/default",
    operationId: "TrafficManagerUserMetricsKeys_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficManagerUserMetricsKeys/default",
    operationId: "TrafficManagerUserMetricsKeys_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficManagerUserMetricsKeys/default",
    operationId: "TrafficManagerUserMetricsKeys_CreateOrUpdate",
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
export type QueryValue = string | number | boolean | null | undefined;

/** The core properties of an ARM resource. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** An ARM proxy resource (everything but required location and tags). */
export type ProxyResource = Resource;

/** An ARM tracked top level resource. */
export interface TrackedResource extends Resource {
  readonly location?: string;
  readonly tags?: Readonly<Record<string, string>>;
}

/** Class containing DNS settings in a Traffic Manager profile. */
export interface DnsConfig {
  readonly fqdn?: string;
  readonly relativeName?: string;
  readonly ttl?: number;
}

/** A custom header name and value pair. */
export interface CustomHeader {
  readonly name?: string;
  readonly value?: string;
}

/** Min and max value of a status code range. */
export interface ExpectedStatusCodeRange {
  readonly max?: number;
  readonly min?: number;
}

/** Class containing endpoint monitoring settings in a Traffic Manager profile. */
export interface MonitorConfig {
  readonly customHeaders?: readonly CustomHeader[];
  readonly expectedStatusCodeRanges?: readonly ExpectedStatusCodeRange[];
  readonly intervalInSeconds?: number;
  readonly path?: string;
  readonly port?: number;
  readonly profileMonitorStatus?: string;
  readonly protocol?: string;
  readonly timeoutInSeconds?: number;
  readonly toleratedNumberOfFailures?: number;
}

/** Subnet first address, scope, and/or last address. */
export interface EndpointSubnet {
  readonly first?: string;
  readonly last?: string;
  readonly scope?: number;
}

/** Class representing Traffic Manager endpoint properties. */
export interface EndpointProperties {
  readonly customHeaders?: readonly CustomHeader[];
  readonly endpointLocation?: string;
  readonly endpointMonitorStatus?: string;
  readonly endpointStatus?: string;
  readonly geoMapping?: readonly string[];
  readonly minChildEndpoints?: number;
  readonly priority?: number;
  readonly subnets?: readonly EndpointSubnet[];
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
  readonly maxReturn?: number;
  readonly monitorConfig?: MonitorConfig;
  readonly profileStatus?: string;
  readonly trafficRoutingMethod?: string;
  readonly trafficViewEnrollmentStatus?: string;
}

/** Class representing a Traffic Manager profile. */
export interface Profile extends TrackedResource {
  readonly properties?: ProfileProperties;
}

/** The list Traffic Manager profiles operation response. */
export interface ProfileListResult {
  readonly value?: readonly Profile[];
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

/** Sparse representation of a Traffic Manager endpoint in a heat map. */
export interface HeatMapEndpoint {
  readonly endpointId?: number;
  readonly resourceId?: string;
}

/** Heat map query experience properties. */
export interface QueryExperience {
  readonly endpointId: number;
  readonly latency?: number;
  readonly queryCount: number;
}

/** Heat map traffic flow properties. */
export interface TrafficFlow {
  readonly latitude?: number;
  readonly longitude?: number;
  readonly queryExperiences?: readonly QueryExperience[];
  readonly sourceIp?: string;
}

/** Class representing Traffic Manager HeatMap properties. */
export interface HeatMapProperties {
  readonly endTime?: string;
  readonly endpoints?: readonly HeatMapEndpoint[];
  readonly startTime?: string;
  readonly trafficFlows?: readonly TrafficFlow[];
}

/** Class representing a Traffic Manager HeatMap. */
export interface HeatMapModel extends ProxyResource {
  readonly properties?: HeatMapProperties;
}

/** Class representing a Traffic Manager Name Availability response. */
export interface TrafficManagerNameAvailability {
  readonly message?: string;
  readonly name?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: string;
  readonly type?: string;
}

/** Parameters supplied to the check Traffic Manager name operation. */
export interface CheckTrafficManagerRelativeDnsNameAvailabilityParameters {
  readonly name?: string;
  readonly type?: string;
}

/** Class representing a Traffic Manager Real User Metrics key response. */
export interface UserMetricsProperties {
  readonly key?: string;
}

/** Class representing Traffic Manager User Metrics. */
export interface UserMetricsModel extends ProxyResource {
  readonly properties?: UserMetricsProperties;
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

/** Query parameters accepted by {@link TrafficManagerClient.getHeatMap}. */
export interface GetHeatMapParams {
  readonly topLeft?: readonly number[];
  readonly botRight?: readonly number[];
}

/** Constructor options for {@link TrafficManagerClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-04-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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
const DEFAULT_API_VERSION = "2018-04-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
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
 * const client = new TrafficManagerClient({ token: process.env.AZURE_TOKEN });
 * const profiles = await client.listProfilesBySubscription("00000000-0000-0000-0000-000000000000");
 */
export class TrafficManagerClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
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

  /** `POST /providers/Microsoft.Network/checkTrafficManagerNameAvailability`. */
  async checkTrafficManagerRelativeDnsNameAvailability(
    body: CheckTrafficManagerRelativeDnsNameAvailabilityParameters,
    options: RequestOptions = {}
  ): Promise<TrafficManagerNameAvailability> {
    return this.send<TrafficManagerNameAvailability>(
      "POST",
      "/providers/Microsoft.Network/checkTrafficManagerNameAvailability",
      { body, signal: options.signal }
    );
  }

  /** `GET /providers/Microsoft.Network/trafficManagerGeographicHierarchies/default`. */
  async getDefaultGeographicHierarchy(
    options: RequestOptions = {}
  ): Promise<TrafficManagerGeographicHierarchy> {
    return this.send<TrafficManagerGeographicHierarchy>(
      "GET",
      "/providers/Microsoft.Network/trafficManagerGeographicHierarchies/default",
      { signal: options.signal }
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficManagerUserMetricsKeys/default`. */
  async deleteUserMetricsKey(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<DeleteOperationResult | undefined> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficManagerUserMetricsKeys/default",
      { subscriptionId }
    );
    return this.send<DeleteOperationResult | undefined>("DELETE", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficManagerUserMetricsKeys/default`. */
  async getUserMetricsKey(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<UserMetricsModel> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficManagerUserMetricsKeys/default",
      { subscriptionId }
    );
    return this.send<UserMetricsModel>("GET", path, { signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficManagerUserMetricsKeys/default`. */
  async createOrUpdateUserMetricsKey(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<UserMetricsModel> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficManagerUserMetricsKeys/default",
      { subscriptionId }
    );
    return this.send<UserMetricsModel>("PUT", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficmanagerprofiles`. */
  async listProfilesBySubscription(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ProfileListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficmanagerprofiles",
      { subscriptionId }
    );
    return this.send<ProfileListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles`. */
  async listProfilesByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ProfileListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles",
      { subscriptionId, resourceGroupName }
    );
    return this.send<ProfileListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}`. */
  async deleteProfile(
    subscriptionId: string,
    resourceGroupName: string,
    profileName: string,
    options: RequestOptions = {}
  ): Promise<DeleteOperationResult | undefined> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}",
      { subscriptionId, resourceGroupName, profileName }
    );
    return this.send<DeleteOperationResult | undefined>("DELETE", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}`. */
  async getProfile(
    subscriptionId: string,
    resourceGroupName: string,
    profileName: string,
    options: RequestOptions = {}
  ): Promise<Profile> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}",
      { subscriptionId, resourceGroupName, profileName }
    );
    return this.send<Profile>("GET", path, { signal: options.signal });
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}`. */
  async updateProfile(
    subscriptionId: string,
    resourceGroupName: string,
    profileName: string,
    body: Profile,
    options: RequestOptions = {}
  ): Promise<Profile> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}",
      { subscriptionId, resourceGroupName, profileName }
    );
    return this.send<Profile>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}`. */
  async createOrUpdateProfile(
    subscriptionId: string,
    resourceGroupName: string,
    profileName: string,
    body: Profile,
    options: RequestOptions = {}
  ): Promise<Profile> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}",
      { subscriptionId, resourceGroupName, profileName }
    );
    return this.send<Profile>("PUT", path, { body, signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/heatMaps/{heatMapType}`. */
  async getHeatMap(
    subscriptionId: string,
    resourceGroupName: string,
    profileName: string,
    heatMapType: string,
    params: GetHeatMapParams = {},
    options: RequestOptions = {}
  ): Promise<HeatMapModel> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/heatMaps/{heatMapType}",
      { subscriptionId, resourceGroupName, profileName, heatMapType }
    );
    return this.send<HeatMapModel>("GET", path, {
      query: {
        topLeft: params.topLeft === undefined ? undefined : params.topLeft.join(","),
        botRight: params.botRight === undefined ? undefined : params.botRight.join(","),
      },
      signal: options.signal,
    });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}`. */
  async deleteEndpoint(
    subscriptionId: string,
    resourceGroupName: string,
    profileName: string,
    endpointType: string,
    endpointName: string,
    options: RequestOptions = {}
  ): Promise<DeleteOperationResult | undefined> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}",
      { subscriptionId, resourceGroupName, profileName, endpointType, endpointName }
    );
    return this.send<DeleteOperationResult | undefined>("DELETE", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}`. */
  async getEndpoint(
    subscriptionId: string,
    resourceGroupName: string,
    profileName: string,
    endpointType: string,
    endpointName: string,
    options: RequestOptions = {}
  ): Promise<Endpoint> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}",
      { subscriptionId, resourceGroupName, profileName, endpointType, endpointName }
    );
    return this.send<Endpoint>("GET", path, { signal: options.signal });
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}`. */
  async updateEndpoint(
    subscriptionId: string,
    resourceGroupName: string,
    profileName: string,
    endpointType: string,
    endpointName: string,
    body: Endpoint,
    options: RequestOptions = {}
  ): Promise<Endpoint> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}",
      { subscriptionId, resourceGroupName, profileName, endpointType, endpointName }
    );
    return this.send<Endpoint>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}`. */
  async createOrUpdateEndpoint(
    subscriptionId: string,
    resourceGroupName: string,
    profileName: string,
    endpointType: string,
    endpointName: string,
    body: Endpoint,
    options: RequestOptions = {}
  ): Promise<Endpoint> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}",
      { subscriptionId, resourceGroupName, profileName, endpointType, endpointName }
    );
    return this.send<Endpoint>("PUT", path, { body, signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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

/** Convenience factory mirroring `new TrafficManagerClient(options)`. */
export function createClient(options: ClientOptions = {}): TrafficManagerClient {
  return new TrafficManagerClient(options);
}
