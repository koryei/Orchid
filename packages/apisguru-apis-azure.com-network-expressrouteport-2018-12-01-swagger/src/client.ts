/**
 * Zero-dependency TypeScript SDK for the Azure Network ExpressRoutePort API
 * (`apisguru-apis-azure.com-network-expressrouteport-2018-12-01-swagger`).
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
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePorts",
    operationId: "ExpressRoutePorts_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations",
    operationId: "ExpressRoutePortsLocations_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations/{locationName}",
    operationId: "ExpressRoutePortsLocations_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts",
    operationId: "ExpressRoutePorts_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}",
    operationId: "ExpressRoutePorts_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}",
    operationId: "ExpressRoutePorts_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}",
    operationId: "ExpressRoutePorts_UpdateTags",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}",
    operationId: "ExpressRoutePorts_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}/links",
    operationId: "ExpressRouteLinks_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}/links/{linkName}",
    operationId: "ExpressRouteLinks_Get",
  },
];

/** Default ARM API version taken from the OpenAPI document. */
export const API_VERSION = "2018-12-01";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Common ARM resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly etag?: string;
}

/** Administrative state of a physical port. */
export type ExpressRouteLinkAdminState = "Enabled" | "Disabled";

/** Encapsulation method on physical ports. */
export type ExpressRoutePortsEncapsulation = "Dot1Q" | "QinQ";

/** Properties specific to ExpressRouteLink resources. */
export interface ExpressRouteLinkPropertiesFormat {
  readonly adminState?: ExpressRouteLinkAdminState;
  readonly connectorType?: string;
  readonly interfaceName?: string;
  readonly patchPanelId?: string;
  readonly provisioningState?: string;
  readonly rackId?: string;
  readonly routerName?: string;
}

/** ExpressRouteLink child resource definition. */
export interface ExpressRouteLink extends Resource {
  readonly properties?: ExpressRouteLinkPropertiesFormat;
}

/** Properties specific to ExpressRoutePort resources. */
export interface ExpressRoutePortPropertiesFormat {
  readonly allocationDate?: string;
  readonly bandwidthInGbps?: number;
  readonly circuits?: readonly { id?: string }[];
  readonly encapsulation?: ExpressRoutePortsEncapsulation;
  readonly etherType?: string;
  readonly links?: readonly ExpressRouteLink[];
  readonly mtu?: string;
  readonly peeringLocation?: string;
  readonly provisionedBandwidthInGbps?: number;
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
}

/** ExpressRoutePort resource definition. */
export interface ExpressRoutePort extends Resource {
  readonly properties?: ExpressRoutePortPropertiesFormat;
}

/** Response for ListExpressRoutePorts API service call. */
export interface ExpressRoutePortListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRoutePort[];
}

/** Response for ListExpressRouteLinks API service call. */
export interface ExpressRouteLinkListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteLink[];
}

/** Real-time inventory of available ExpressRoute port bandwidths. */
export interface ExpressRoutePortsLocationBandwidths {
  readonly offerName?: string;
  readonly valueInGbps?: number;
}

/** Properties specific to ExpressRoutePorts peering location resources. */
export interface ExpressRoutePortsLocationPropertiesFormat {
  readonly address?: string;
  readonly availableBandwidths?: readonly ExpressRoutePortsLocationBandwidths[];
  readonly contact?: string;
  readonly provisioningState?: string;
}

/** Definition of the ExpressRoutePorts peering location resource. */
export interface ExpressRoutePortsLocation extends Resource {
  readonly properties?: ExpressRoutePortsLocationPropertiesFormat;
}

/** Response for ListExpressRoutePortsLocations API service call. */
export interface ExpressRoutePortsLocationListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRoutePortsLocation[];
}

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** ARM API version query parameter (default `2018-12-01`). */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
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
  signal?: AbortSignal;
}

/** Path parameters shared by every subscription-scoped operation. */
export interface SubscriptionParams {
  subscriptionId: string;
}

/** Path parameters shared by every resource-group scoped operation. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Path parameters identifying a single ExpressRoutePort resource. */
export interface ExpressRoutePortParams extends ResourceGroupParams {
  expressRoutePortName: string;
}

/** Path parameters identifying a single ExpressRouteLink resource. */
export interface ExpressRouteLinkParams extends ExpressRoutePortParams {
  linkName: string;
}

/** Path parameters identifying a single peering location. */
export interface ExpressRoutePortsLocationParams extends SubscriptionParams {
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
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
 * Typed client for the Azure Network ExpressRoutePort API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const ports = await client.listExpressRoutePorts({ subscriptionId: "subid" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? API_VERSION;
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
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePorts` */
  listExpressRoutePorts(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePortListResult> {
    return this.request<ExpressRoutePortListResult>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId)}/providers/Microsoft.Network/ExpressRoutePorts`,
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations` */
  listExpressRoutePortsLocations(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePortsLocationListResult> {
    return this.request<ExpressRoutePortsLocationListResult>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId)}/providers/Microsoft.Network/ExpressRoutePortsLocations`,
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations/{locationName}` */
  getExpressRoutePortsLocation(
    params: ExpressRoutePortsLocationParams,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePortsLocation> {
    return this.request<ExpressRoutePortsLocation>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId)}/providers/Microsoft.Network/ExpressRoutePortsLocations/${encodeSegment(params.locationName)}`,
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts` */
  listExpressRoutePortsByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePortListResult> {
    return this.request<ExpressRoutePortListResult>(
      "GET",
      `${this.resourceGroupPath(params)}/ExpressRoutePorts`,
      undefined,
      options
    );
  }

  /** `DELETE .../ExpressRoutePorts/{expressRoutePortName}` */
  async deleteExpressRoutePort(
    params: ExpressRoutePortParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<void>("DELETE", this.portPath(params), undefined, options);
  }

  /** `GET .../ExpressRoutePorts/{expressRoutePortName}` */
  getExpressRoutePort(
    params: ExpressRoutePortParams,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePort> {
    return this.request<ExpressRoutePort>("GET", this.portPath(params), undefined, options);
  }

  /** `PATCH .../ExpressRoutePorts/{expressRoutePortName}` */
  updateExpressRoutePortTags(
    params: ExpressRoutePortParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePort> {
    return this.request<ExpressRoutePort>("PATCH", this.portPath(params), body, options);
  }

  /** `PUT .../ExpressRoutePorts/{expressRoutePortName}` */
  createOrUpdateExpressRoutePort(
    params: ExpressRoutePortParams,
    body: ExpressRoutePort,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePort> {
    return this.request<ExpressRoutePort>("PUT", this.portPath(params), body, options);
  }

  /** `GET .../ExpressRoutePorts/{expressRoutePortName}/links` */
  listExpressRouteLinks(
    params: ExpressRoutePortParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteLinkListResult> {
    return this.request<ExpressRouteLinkListResult>(
      "GET",
      `${this.portPath(params)}/links`,
      undefined,
      options
    );
  }

  /** `GET .../ExpressRoutePorts/{expressRoutePortName}/links/{linkName}` */
  getExpressRouteLink(
    params: ExpressRouteLinkParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteLink> {
    return this.request<ExpressRouteLink>(
      "GET",
      `${this.portPath(params)}/links/${encodeSegment(params.linkName)}`,
      undefined,
      options
    );
  }

  private resourceGroupPath(params: ResourceGroupParams): string {
    return `/subscriptions/${encodeSegment(params.subscriptionId)}/resourceGroups/${encodeSegment(params.resourceGroupName)}/providers/Microsoft.Network`;
  }

  private portPath(params: ExpressRoutePortParams): string {
    return `${this.resourceGroupPath(params)}/ExpressRoutePorts/${encodeSegment(params.expressRoutePortName)}`;
  }

  private async request<T>(
    method: string,
    path: string,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion });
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
