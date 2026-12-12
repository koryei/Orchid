/**
 * Zero-dependency TypeScript SDK for the Azure Traffic Manager management API
 * (`apisguru-apis-azure.com-trafficmanager-2018-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 *
 * Hardened against: SSRF origin overrides, path traversal in path parameters,
 * prototype pollution and oversized/deeply nested payloads, CRLF header
 * injection, OAuth refresh races, and bearer-token leakage in error messages.
 */
import type { DeleteOperationResult } from "./delete-result";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUB = "/subscriptions/{subscriptionId}";
const RG = "/resourceGroups/{resourceGroupName}";
const NET = "/providers/Microsoft.Network";
const PROFILES = `${NET}/trafficmanagerprofiles`;
const PROFILE = `${SUB}${RG}${PROFILES}/{profileName}`;
const ENDPOINT = `${PROFILE}/{endpointType}/{endpointName}`;
const METRICS = `${SUB}${NET}/trafficManagerUserMetricsKeys/default`;
const HEATMAP = `${PROFILE}/heatMaps/{heatMapType}`;
const GEO = `${NET}/trafficManagerGeographicHierarchies/default`;
const CHECK = `${NET}/checkTrafficManagerNameAvailability`;
const JSON_TYPE = "application/json";

/** method, path template and operationId of every OpenAPI operation. */
const ROUTES: readonly (readonly [string, string, string])[] = [
  ["POST", CHECK, "Profiles_CheckTrafficManagerRelativeDnsNameAvailability"],
  ["GET", GEO, "GeographicHierarchies_GetDefault"],
  ["DELETE", METRICS, "TrafficManagerUserMetricsKeys_Delete"],
  ["GET", METRICS, "TrafficManagerUserMetricsKeys_Get"],
  ["PUT", METRICS, "TrafficManagerUserMetricsKeys_CreateOrUpdate"],
  ["GET", `${SUB}${PROFILES}`, "Profiles_ListBySubscription"],
  ["GET", `${SUB}${RG}${PROFILES}`, "Profiles_ListByResourceGroup"],
  ["DELETE", PROFILE, "Profiles_Delete"],
  ["GET", PROFILE, "Profiles_Get"],
  ["PATCH", PROFILE, "Profiles_Update"],
  ["PUT", PROFILE, "Profiles_CreateOrUpdate"],
  ["GET", HEATMAP, "HeatMap_Get"],
  ["DELETE", ENDPOINT, "Endpoints_Delete"],
  ["GET", ENDPOINT, "Endpoints_Get"],
  ["PATCH", ENDPOINT, "Endpoints_Update"],
  ["PUT", ENDPOINT, "Endpoints_CreateOrUpdate"],
];

/** 100% of the operations defined in the Traffic Manager OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(
  ([method, path, operationId]) => ({ method, path, operationId })
);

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

/** Supplies an OAuth2 bearer token, possibly refreshing it first. */
export type TokenProvider = () => string | Promise<string>;

/** Constructor options for {@link TrafficManagerClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-04-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Async token source; concurrent callers share one refresh. */
  getToken?: TokenProvider;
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

const BASE = "https://management.azure.com";
const VERSION = "2018-04-01";
const RETRYABLE: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const UNSAFE: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const MAX_DEPTH = 32;
const MAX_NODES = 20_000;
const MAX_TEXT = 1_000_000;
const TRAVERSAL = "Path traversal segment rejected";

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

/**
 * Reject header values that could split the HTTP message.
 * @throws Error when a CR, LF or NUL character is present.
 */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Validate a header name against the HTTP token grammar.
 * @throws Error when the name is not a valid token.
 */
export function sanitizeHeaderName(name: string): string {
  if (!/^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/**
 * Recursively scrub a JSON value: dangerous keys are dropped and the shape is
 * bounded by depth, node count and string length.
 * @throws Error on cycles, excessive depth/nodes or oversized text.
 */
export function sanitizeJson(value: unknown): unknown {
  let nodes = 0;
  const seen = new Set<object>();
  const walk = (node: unknown, depth: number): unknown => {
    if (++nodes > MAX_NODES) {
      throw new Error("Payload too large");
    }
    if (depth > MAX_DEPTH) {
      throw new Error("Payload nesting too deep");
    }
    if (typeof node === "string") {
      return node.length > MAX_TEXT ? node.slice(0, MAX_TEXT) : node;
    }
    if (node === null || typeof node !== "object") {
      return node;
    }
    if (seen.has(node)) {
      throw new Error("Cyclic payload rejected");
    }
    seen.add(node);
    try {
      if (Array.isArray(node)) {
        return node.map((item) => walk(item, depth + 1));
      }
      const out: Record<string, unknown> = {};
      for (const [key, item] of Object.entries(node)) {
        if (!UNSAFE.has(key)) {
          out[key] = walk(item, depth + 1);
        }
      }
      return out;
    } finally {
      seen.delete(node);
    }
  };
  return walk(value, 0);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Encode one path parameter after decoding it, rejecting traversal attempts.
 * @throws Error for dot segments, encoded separators, empty values.
 */
export function encodeSegment(key: string, value: string): string {
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    decoded = value;
  }
  if (/^\.\.?$/.test(decoded)) {
    throw new Error(TRAVERSAL);
  }
  if (/\.\.|[\\/]|%2e|%2f|%5c/i.test(decoded)) {
    throw new Error(`Path parameter ${key} contains a path separator`);
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, values: readonly string[]): string {
  let index = 0;
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = values[index++];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
  });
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
  private readonly provider: TokenProvider | undefined;
  private readonly extra: Readonly<Record<string, string>>;
  private readonly timeout: number;
  private readonly retries: number;
  private readonly delay: number;
  private readonly fetchImpl: FetchLike;
  private inflight: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE;
    this.apiVersion = options.apiVersion ?? VERSION;
    this.token = options.token;
    this.provider = options.getToken;
    this.extra = options.headers ?? {};
    this.timeout = options.timeoutMs ?? 15_000;
    this.retries = options.maxRetries ?? 2;
    this.delay = options.baseDelayMs ?? 50;
    this.fetchImpl = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//")) {
      throw new Error("Protocol-relative path rejected (SSRF blocked)");
    }
    const url = new URL(`${base}${relative}`);
    if (!/^https?:$/.test(url.protocol)) {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (UNSAFE.has(key)) {
        throw new Error(`Unsafe query parameter name: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** One request against a path template, filling parameters in order. */
  private async call<T>(
    method: string,
    template: string,
    values: readonly string[],
    options: RequestOptions,
    body?: unknown,
    query?: Record<string, QueryValue>
  ): Promise<T> {
    return this.send<T>(method, fillPath(template, values), { body, query, signal: options.signal });
  }

  /** `POST /providers/Microsoft.Network/checkTrafficManagerNameAvailability`. */
  checkTrafficManagerRelativeDnsNameAvailability(
    body: CheckTrafficManagerRelativeDnsNameAvailabilityParameters,
    options: RequestOptions = {}
  ): Promise<TrafficManagerNameAvailability> {
    return this.call("POST", CHECK, [], options, body);
  }

  /** `GET /providers/Microsoft.Network/trafficManagerGeographicHierarchies/default`. */
  getDefaultGeographicHierarchy(options: RequestOptions = {}): Promise<TrafficManagerGeographicHierarchy> {
    return this.call("GET", GEO, [], options);
  }

  /** `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficManagerUserMetricsKeys/default`. */
  deleteUserMetricsKey(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<DeleteOperationResult | undefined> {
    return this.call("DELETE", METRICS, [subscriptionId], options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficManagerUserMetricsKeys/default`. */
  getUserMetricsKey(subscriptionId: string, options: RequestOptions = {}): Promise<UserMetricsModel> {
    return this.call("GET", METRICS, [subscriptionId], options);
  }

  /** `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficManagerUserMetricsKeys/default`. */
  createOrUpdateUserMetricsKey(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<UserMetricsModel> {
    return this.call("PUT", METRICS, [subscriptionId], options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficmanagerprofiles`. */
  listProfilesBySubscription(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ProfileListResult> {
    return this.call("GET", `${SUB}${PROFILES}`, [subscriptionId], options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles`. */
  listProfilesByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ProfileListResult> {
    return this.call("GET", `${SUB}${RG}${PROFILES}`, [subscriptionId, resourceGroupName], options);
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}`. */
  deleteProfile(
    subscriptionId: string,
    resourceGroupName: string,
    profileName: string,
    options: RequestOptions = {}
  ): Promise<DeleteOperationResult | undefined> {
    return this.call("DELETE", PROFILE, [subscriptionId, resourceGroupName, profileName], options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}`. */
  getProfile(
    subscriptionId: string,
    resourceGroupName: string,
    profileName: string,
    options: RequestOptions = {}
  ): Promise<Profile> {
    return this.call("GET", PROFILE, [subscriptionId, resourceGroupName, profileName], options);
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}`. */
  updateProfile(
    subscriptionId: string,
    resourceGroupName: string,
    profileName: string,
    body: Profile,
    options: RequestOptions = {}
  ): Promise<Profile> {
    return this.call("PATCH", PROFILE, [subscriptionId, resourceGroupName, profileName], options, body);
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}`. */
  createOrUpdateProfile(
    subscriptionId: string,
    resourceGroupName: string,
    profileName: string,
    body: Profile,
    options: RequestOptions = {}
  ): Promise<Profile> {
    return this.call("PUT", PROFILE, [subscriptionId, resourceGroupName, profileName], options, body);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/heatMaps/{heatMapType}`. */
  getHeatMap(
    subscriptionId: string,
    resourceGroupName: string,
    profileName: string,
    heatMapType: string,
    params: GetHeatMapParams = {},
    options: RequestOptions = {}
  ): Promise<HeatMapModel> {
    return this.call(
      "GET",
      HEATMAP,
      [subscriptionId, resourceGroupName, profileName, heatMapType],
      options,
      undefined,
      { topLeft: params.topLeft?.join(","), botRight: params.botRight?.join(",") }
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}`. */
  deleteEndpoint(
    subscriptionId: string,
    resourceGroupName: string,
    profileName: string,
    endpointType: string,
    endpointName: string,
    options: RequestOptions = {}
  ): Promise<DeleteOperationResult | undefined> {
    return this.call(
      "DELETE",
      ENDPOINT,
      [subscriptionId, resourceGroupName, profileName, endpointType, endpointName],
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}`. */
  getEndpoint(
    subscriptionId: string,
    resourceGroupName: string,
    profileName: string,
    endpointType: string,
    endpointName: string,
    options: RequestOptions = {}
  ): Promise<Endpoint> {
    return this.call(
      "GET",
      ENDPOINT,
      [subscriptionId, resourceGroupName, profileName, endpointType, endpointName],
      options
    );
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}`. */
  updateEndpoint(
    subscriptionId: string,
    resourceGroupName: string,
    profileName: string,
    endpointType: string,
    endpointName: string,
    body: Endpoint,
    options: RequestOptions = {}
  ): Promise<Endpoint> {
    return this.call(
      "PATCH",
      ENDPOINT,
      [subscriptionId, resourceGroupName, profileName, endpointType, endpointName],
      options,
      body
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}`. */
  createOrUpdateEndpoint(
    subscriptionId: string,
    resourceGroupName: string,
    profileName: string,
    endpointType: string,
    endpointName: string,
    body: Endpoint,
    options: RequestOptions = {}
  ): Promise<Endpoint> {
    return this.call(
      "PUT",
      ENDPOINT,
      [subscriptionId, resourceGroupName, profileName, endpointType, endpointName],
      options,
      body
    );
  }

  /** Resolve the bearer token, refreshing concurrently at most once. */
  private async resolveToken(): Promise<string | undefined> {
    if (this.provider === undefined) {
      return this.token;
    }
    if (this.inflight === null) {
      this.inflight = Promise.resolve()
        .then(() => this.provider?.() ?? "")
        .finally(() => {
          this.inflight = null;
        });
    }
    return this.inflight;
  }

  /** Remove any known secret from a message before it leaves the SDK. */
  private redact(message: string): string {
    const secret = this.token;
    return secret === undefined || secret.length === 0
      ? message
      : message.split(secret).join("[REDACTED]");
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const clean = options.body === undefined ? undefined : sanitizeJson(options.body);
    const bodyText = clean === undefined ? undefined : JSON.stringify(clean);
    const token = await this.resolveToken();
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.extra)) {
      headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
    }
    headers.set("Accept", JSON_TYPE);
    if (bodyText !== undefined) {
      headers.set("Content-Type", JSON_TYPE);
    }
    if (token !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
    }

    for (let attempt = 0; attempt <= this.retries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeout);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown = text;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError("Malformed JSON response", 200, text);
            }
          }
        } else {
          parsed = undefined;
        }

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.retries) {
          const after = Number(response.headers.get("Retry-After") ?? "0");
          await sleep(after > 0 ? Math.min(after * 1000, 2_000) : this.delay * (attempt + 1));
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.retries) {
          await sleep(this.delay * (attempt + 1));
          continue;
        }
        throw new Error(this.redact(error instanceof Error ? error.message : String(error)));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }
}

/** Convenience factory mirroring `new TrafficManagerClient(options)`. */
export function createClient(options: ClientOptions = {}): TrafficManagerClient {
  return new TrafficManagerClient(options);
}
