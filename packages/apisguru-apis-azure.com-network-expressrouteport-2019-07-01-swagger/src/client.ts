/**
 * Zero-dependency TypeScript SDK for the Azure Network ExpressRoutePort API
 * (`apisguru-apis-azure.com-network-expressrouteport-2019-07-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Default API version of the Azure Network resource-manager surface. */
export const API_VERSION = "2019-07-01";

/** Default service root taken from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

const PORTS = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePorts";
const LOCATIONS = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations";
const LOCATION_BY_NAME = `${LOCATIONS}/{locationName}`;
const PORTS_BY_GROUP =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts";
const PORT_BY_NAME = `${PORTS_BY_GROUP}/{expressRoutePortName}`;
const LINKS = `${PORT_BY_NAME}/links`;
const LINK_BY_NAME = `${LINKS}/{linkName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: PORTS, operationId: "ExpressRoutePorts_List" },
  { method: "GET", path: LOCATIONS, operationId: "ExpressRoutePortsLocations_List" },
  { method: "GET", path: LOCATION_BY_NAME, operationId: "ExpressRoutePortsLocations_Get" },
  { method: "GET", path: PORTS_BY_GROUP, operationId: "ExpressRoutePorts_ListByResourceGroup" },
  { method: "DELETE", path: PORT_BY_NAME, operationId: "ExpressRoutePorts_Delete" },
  { method: "GET", path: PORT_BY_NAME, operationId: "ExpressRoutePorts_Get" },
  { method: "PATCH", path: PORT_BY_NAME, operationId: "ExpressRoutePorts_UpdateTags" },
  { method: "PUT", path: PORT_BY_NAME, operationId: "ExpressRoutePorts_CreateOrUpdate" },
  { method: "GET", path: LINKS, operationId: "ExpressRouteLinks_List" },
  { method: "GET", path: LINK_BY_NAME, operationId: "ExpressRouteLinks_Get" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters substituted into an OpenAPI path template. */
export type PathParams = Record<string, string | number | undefined>;

/** Base shape shared by every path-parameter bag. */
export interface PathParamBag {
  [param: string]: string | number | undefined;
}

/** Administrative state of a physical port. */
export type ExpressRouteLinkAdminState = "Enabled" | "Disabled";

/** Encapsulation method on the physical ports. */
export type ExpressRoutePortsEncapsulation = "Dot1Q" | "QinQ";

/** Provisioning state shared by the ExpressRoutePort resources. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** Reference to another sub-resource. */
export interface SubResource {
  id?: string;
}

/** Mac security configuration of a link. */
export interface ExpressRouteLinkMacSecConfig {
  cakSecretIdentifier?: string;
  cipher?: "gcm-aes-128" | "gcm-aes-256";
  cknSecretIdentifier?: string;
}

/** Properties specific to an ExpressRouteLink resource. */
export interface ExpressRouteLinkPropertiesFormat {
  adminState?: ExpressRouteLinkAdminState;
  connectorType?: "LC" | "SC";
  interfaceName?: string;
  macSecConfig?: ExpressRouteLinkMacSecConfig;
  patchPanelId?: string;
  provisioningState?: ProvisioningState;
  rackId?: string;
  routerName?: string;
}

/** ExpressRouteLink child resource definition. */
export interface ExpressRouteLink extends SubResource {
  etag?: string;
  name?: string;
  properties?: ExpressRouteLinkPropertiesFormat;
}

/** Properties specific to ExpressRoutePort resources. */
export interface ExpressRoutePortPropertiesFormat {
  allocationDate?: string;
  bandwidthInGbps?: number;
  circuits?: SubResource[];
  encapsulation?: ExpressRoutePortsEncapsulation;
  etherType?: string;
  links?: ExpressRouteLink[];
  mtu?: string;
  peeringLocation?: string;
  provisionedBandwidthInGbps?: number;
  provisioningState?: ProvisioningState;
  resourceGuid?: string;
}

/** Managed identity of a port resource. */
export interface ResourceIdentity {
  principalId?: string;
  tenantId?: string;
  type?: "SystemAssigned" | "UserAssigned" | "SystemAssigned, UserAssigned" | "None";
  userAssignedIdentities?: Record<string, { clientId?: string; principalId?: string }>;
}

/** ExpressRoutePort resource definition. */
export interface ExpressRoutePort extends SubResource {
  etag?: string;
  identity?: ResourceIdentity;
  location?: string;
  name?: string;
  properties?: ExpressRoutePortPropertiesFormat;
  tags?: Record<string, string>;
  type?: string;
}

/** List result for ExpressRoutePort resources. */
export interface ExpressRoutePortListResult {
  nextLink?: string;
  value?: ExpressRoutePort[];
}

/** Real-time inventory of available ExpressRoute port bandwidths. */
export interface ExpressRoutePortsLocationBandwidths {
  offerName?: string;
  valueInGbps?: number;
}

/** Properties specific to ExpressRoutePorts peering locations. */
export interface ExpressRoutePortsLocationPropertiesFormat {
  address?: string;
  availableBandwidths?: ExpressRoutePortsLocationBandwidths[];
  contact?: string;
  provisioningState?: ProvisioningState;
}

/** Definition of the ExpressRoutePorts peering location resource. */
export interface ExpressRoutePortsLocation extends SubResource {
  location?: string;
  name?: string;
  properties?: ExpressRoutePortsLocationPropertiesFormat;
  tags?: Record<string, string>;
  type?: string;
}

/** List result for ExpressRoutePorts peering locations. */
export interface ExpressRoutePortsLocationListResult {
  nextLink?: string;
  value?: ExpressRoutePortsLocation[];
}

/** List result for ExpressRouteLink resources. */
export interface ExpressRouteLinkListResult {
  nextLink?: string;
  value?: ExpressRouteLink[];
}

/** Tags object accepted by the PATCH operations. */
export interface TagsObject {
  tags?: Record<string, string>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (default `2019-07-01`). */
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
  /** Overrides the client `api-version` for this call. */
  apiVersion?: string;
  /** Caller abort signal, forwarded to the underlying request. */
  signal?: AbortSignal;
}

/** Path parameters identifying a subscription. */
export interface SubscriptionParams extends PathParamBag {
  subscriptionId: string;
}

/** Path parameters identifying a resource group inside a subscription. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Path parameters identifying an ExpressRoutePort resource. */
export interface ExpressRoutePortParams extends ResourceGroupParams {
  expressRoutePortName: string;
}

/** Path parameters identifying an ExpressRouteLink resource. */
export interface ExpressRouteLinkParams extends ExpressRoutePortParams {
  linkName: string;
}

/** Path parameters identifying a peering location. */
export interface LocationParams extends SubscriptionParams {
  locationName: string;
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
 * Typed client for the Azure Network ExpressRoutePort API.
 *
 * @example
 * const client = new OrchidClient();
 * const ports = await client.listExpressRoutePorts({ subscriptionId: "subid" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    template: string,
    pathParams: PathParams = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const baseOrigin = new URL(base).origin;
    const resolved = template.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
      const value = pathParams[key];
      if (value === undefined || value === null || value === "") {
        throw new Error(`Missing path parameter: ${key}`);
      }
      const raw = String(value);
      if (raw === "." || raw === ".." || /[/\\]/.test(raw)) {
        throw new Error(`Invalid path parameter: ${key}`);
      }
      return encodeURIComponent(raw);
    });
    if (/[{}]/.test(resolved)) {
      throw new Error("Unresolved path parameter");
    }
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseOrigin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePorts`. */
  async listExpressRoutePorts(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePortListResult> {
    return this.request("GET", PORTS, params, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations`. */
  async listExpressRoutePortsLocations(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePortsLocationListResult> {
    return this.request("GET", LOCATIONS, params, options);
  }

  /** `GET .../ExpressRoutePortsLocations/{locationName}`. */
  async getExpressRoutePortsLocation(
    params: LocationParams,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePortsLocation> {
    return this.request("GET", LOCATION_BY_NAME, params, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts`. */
  async listExpressRoutePortsByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePortListResult> {
    return this.request("GET", PORTS_BY_GROUP, params, options);
  }

  /** `DELETE .../ExpressRoutePorts/{expressRoutePortName}`. */
  async deleteExpressRoutePort(
    params: ExpressRoutePortParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("DELETE", PORT_BY_NAME, params, options);
  }

  /** `GET .../ExpressRoutePorts/{expressRoutePortName}`. */
  async getExpressRoutePort(
    params: ExpressRoutePortParams,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePort> {
    return this.request("GET", PORT_BY_NAME, params, options);
  }

  /** `PATCH .../ExpressRoutePorts/{expressRoutePortName}`. */
  async updateExpressRoutePortTags(
    params: ExpressRoutePortParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePort> {
    return this.request("PATCH", PORT_BY_NAME, params, options, body);
  }

  /** `PUT .../ExpressRoutePorts/{expressRoutePortName}`. */
  async createOrUpdateExpressRoutePort(
    params: ExpressRoutePortParams,
    body: ExpressRoutePort,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePort> {
    return this.request("PUT", PORT_BY_NAME, params, options, body);
  }

  /** `GET .../ExpressRoutePorts/{expressRoutePortName}/links`. */
  async listExpressRouteLinks(
    params: ExpressRoutePortParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteLinkListResult> {
    return this.request("GET", LINKS, params, options);
  }

  /** `GET .../ExpressRoutePorts/{expressRoutePortName}/links/{linkName}`. */
  async getExpressRouteLink(
    params: ExpressRouteLinkParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteLink> {
    return this.request("GET", LINK_BY_NAME, params, options);
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: PathParams,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(template, pathParams, {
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

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          ...(payload === undefined ? {} : { body: payload }),
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${template}`);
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
