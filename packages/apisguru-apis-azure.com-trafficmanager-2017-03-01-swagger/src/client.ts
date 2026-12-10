/**
 * Zero-dependency TypeScript SDK for the Azure Traffic Manager REST API
 * (`apisguru-apis-azure.com-trafficmanager-2017-03-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const PROFILES_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles";
const PROFILE_ITEM = `${PROFILES_BASE}/{profileName}`;
const ENDPOINT_ITEM = `${PROFILE_ITEM}/{endpointType}/{endpointName}`;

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
    operationId: "Profiles_ListAll",
  },
  {
    method: "GET",
    path: PROFILES_BASE,
    operationId: "Profiles_ListAllInResourceGroup",
  },
  {
    method: "DELETE",
    path: PROFILE_ITEM,
    operationId: "Profiles_Delete",
  },
  {
    method: "GET",
    path: PROFILE_ITEM,
    operationId: "Profiles_Get",
  },
  {
    method: "PATCH",
    path: PROFILE_ITEM,
    operationId: "Profiles_Update",
  },
  {
    method: "PUT",
    path: PROFILE_ITEM,
    operationId: "Profiles_CreateOrUpdate",
  },
  {
    method: "DELETE",
    path: ENDPOINT_ITEM,
    operationId: "Endpoints_Delete",
  },
  {
    method: "GET",
    path: ENDPOINT_ITEM,
    operationId: "Endpoints_Get",
  },
  {
    method: "PATCH",
    path: ENDPOINT_ITEM,
    operationId: "Endpoints_Update",
  },
  {
    method: "PUT",
    path: ENDPOINT_ITEM,
    operationId: "Endpoints_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The Resource model definition. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Sub-resource with an id. */
export interface SubResource {
  readonly id?: string;
}

/** Class containing DNS settings in a Traffic Manager profile. */
export interface DnsConfig {
  readonly fqdn?: string;
  readonly relativeName?: string;
  readonly ttl?: number;
}

/** Class containing endpoint monitoring settings in a Traffic Manager profile. */
export interface MonitorConfig {
  readonly path?: string;
  readonly port?: number;
  readonly profileMonitorStatus?: string;
  readonly protocol?: string;
}

/** Class representing a Traffic Manager endpoint properties. */
export interface EndpointProperties {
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

/** Class representing a Traffic Manager endpoint. */
export interface Endpoint {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: EndpointProperties;
  readonly type?: string;
}

/** Class representing the Traffic Manager profile properties. */
export interface ProfileProperties {
  readonly dnsConfig?: DnsConfig;
  readonly endpoints?: readonly Endpoint[];
  readonly monitorConfig?: MonitorConfig;
  readonly profileStatus?: string;
  readonly trafficRoutingMethod?: string;
}

/** Class representing a Traffic Manager profile. */
export interface Profile extends Resource {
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
export interface TrafficManagerGeographicHierarchy extends Resource {
  readonly properties?: GeographicHierarchyProperties;
}

/** Parameters supplied to check Traffic Manager name operation. */
export interface CheckTrafficManagerRelativeDnsNameAvailabilityParameters {
  readonly name?: string;
  readonly type?: string;
}

/** Class representing a Traffic Manager Name Availability response. */
export interface TrafficManagerNameAvailability {
  readonly message?: string;
  readonly name?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: string;
  readonly type?: string;
}

/** The result of the request or operation. */
export interface DeleteOperationResult {
  readonly boolean?: boolean;
}

/** Error body contract. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly details?: readonly CloudErrorBody[];
  readonly message?: string;
  readonly target?: string;
}

/** Error envelope returned by the Traffic Manager service. */
export interface CloudError {
  readonly error?: CloudErrorBody;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default subscription id used when a call omits it. */
  subscriptionId?: string;
  /** Bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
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
}

/** Parameters addressing a subscription. */
export interface SubscriptionParams {
  subscriptionId?: string;
}

/** Parameters addressing a resource group. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Parameters addressing a Traffic Manager profile. */
export interface ProfileParams extends ResourceGroupParams {
  profileName: string;
}

/** Parameters addressing a Traffic Manager endpoint. */
export interface EndpointParams extends ProfileParams {
  endpointType: string;
  endpointName: string;
}

/** Parameters of the profile write operations. */
export interface ProfileWriteParams extends ProfileParams {
  body: Profile;
}

/** Parameters of the endpoint write operations. */
export interface EndpointWriteParams extends EndpointParams {
  body: Endpoint;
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
const DEFAULT_API_VERSION = "2017-03-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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
 * Typed client for the Azure Traffic Manager REST API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "subid", accessToken: token });
 * const profiles = await client.profilesListAll();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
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

  /** Expand `{param}` placeholders of an endpoint path. */
  expandPath(template: string, params: Record<string, string>): string {
    return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = params[key];
      if (value === undefined || value.length === 0) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(value);
    });
  }

  /** `POST /providers/Microsoft.Network/checkTrafficManagerNameAvailability` */
  async profilesCheckTrafficManagerRelativeDnsNameAvailability(
    params: CheckTrafficManagerRelativeDnsNameAvailabilityParameters,
    options: RequestOptions = {}
  ): Promise<TrafficManagerNameAvailability> {
    return this.request<TrafficManagerNameAvailability>(
      "POST",
      "/providers/Microsoft.Network/checkTrafficManagerNameAvailability",
      {},
      {},
      params,
      options
    );
  }

  /** `GET /providers/Microsoft.Network/trafficManagerGeographicHierarchies/default` */
  async geographicHierarchiesGetDefault(
    options: RequestOptions = {}
  ): Promise<TrafficManagerGeographicHierarchy> {
    return this.request<TrafficManagerGeographicHierarchy>(
      "GET",
      "/providers/Microsoft.Network/trafficManagerGeographicHierarchies/default",
      {},
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficmanagerprofiles` */
  async profilesListAll(
    params: SubscriptionParams = {},
    options: RequestOptions = {}
  ): Promise<ProfileListResult> {
    return this.request<ProfileListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficmanagerprofiles",
      this.subscriptionPath(params),
      {},
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles` */
  async profilesListAllInResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ProfileListResult> {
    return this.request<ProfileListResult>(
      "GET",
      PROFILES_BASE,
      this.resourceGroupPath(params),
      {},
      undefined,
      options
    );
  }

  /** `GET .../trafficmanagerprofiles/{profileName}` */
  async profilesGet(params: ProfileParams, options: RequestOptions = {}): Promise<Profile> {
    return this.request<Profile>(
      "GET",
      PROFILE_ITEM,
      this.profilePath(params),
      {},
      undefined,
      options
    );
  }

  /** `PUT .../trafficmanagerprofiles/{profileName}` */
  async profilesCreateOrUpdate(
    params: ProfileWriteParams,
    options: RequestOptions = {}
  ): Promise<Profile> {
    return this.request<Profile>(
      "PUT",
      PROFILE_ITEM,
      this.profilePath(params),
      {},
      params.body,
      options
    );
  }

  /** `PATCH .../trafficmanagerprofiles/{profileName}` */
  async profilesUpdate(
    params: ProfileWriteParams,
    options: RequestOptions = {}
  ): Promise<Profile> {
    return this.request<Profile>(
      "PATCH",
      PROFILE_ITEM,
      this.profilePath(params),
      {},
      params.body,
      options
    );
  }

  /** `DELETE .../trafficmanagerprofiles/{profileName}` */
  async profilesDelete(
    params: ProfileParams,
    options: RequestOptions = {}
  ): Promise<DeleteOperationResult | undefined> {
    return this.request<DeleteOperationResult | undefined>(
      "DELETE",
      PROFILE_ITEM,
      this.profilePath(params),
      {},
      undefined,
      options
    );
  }

  /** `GET .../trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}` */
  async endpointsGet(params: EndpointParams, options: RequestOptions = {}): Promise<Endpoint> {
    return this.request<Endpoint>(
      "GET",
      ENDPOINT_ITEM,
      this.endpointPath(params),
      {},
      undefined,
      options
    );
  }

  /** `PUT .../trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}` */
  async endpointsCreateOrUpdate(
    params: EndpointWriteParams,
    options: RequestOptions = {}
  ): Promise<Endpoint> {
    return this.request<Endpoint>(
      "PUT",
      ENDPOINT_ITEM,
      this.endpointPath(params),
      {},
      params.body,
      options
    );
  }

  /** `PATCH .../trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}` */
  async endpointsUpdate(
    params: EndpointWriteParams,
    options: RequestOptions = {}
  ): Promise<Endpoint> {
    return this.request<Endpoint>(
      "PATCH",
      ENDPOINT_ITEM,
      this.endpointPath(params),
      {},
      params.body,
      options
    );
  }

  /** `DELETE .../trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}` */
  async endpointsDelete(
    params: EndpointParams,
    options: RequestOptions = {}
  ): Promise<DeleteOperationResult | undefined> {
    return this.request<DeleteOperationResult | undefined>(
      "DELETE",
      ENDPOINT_ITEM,
      this.endpointPath(params),
      {},
      undefined,
      options
    );
  }

  private subscriptionPath(params: SubscriptionParams): Record<string, string> {
    const subscriptionId = params.subscriptionId ?? this.subscriptionId;
    if (subscriptionId === undefined || subscriptionId.length === 0) {
      throw new Error("Missing path parameter: subscriptionId");
    }
    return { subscriptionId };
  }

  private resourceGroupPath(params: ResourceGroupParams): Record<string, string> {
    return { ...this.subscriptionPath(params), resourceGroupName: params.resourceGroupName };
  }

  private profilePath(params: ProfileParams): Record<string, string> {
    return { ...this.resourceGroupPath(params), profileName: params.profileName };
  }

  private endpointPath(params: EndpointParams): Record<string, string> {
    return {
      ...this.profilePath(params),
      endpointType: params.endpointType,
      endpointName: params.endpointName,
    };
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = this.expandPath(template, pathParams);
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...query });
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = JSON.stringify(body);
          headers.set("Content-Type", "application/json");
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
