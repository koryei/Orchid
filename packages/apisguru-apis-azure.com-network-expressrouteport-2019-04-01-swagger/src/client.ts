/**
 * Zero-dependency TypeScript SDK for the Azure Network ExpressRoutePort API
 * (`apisguru-apis-azure.com-network-expressrouteport-2019-04-01-swagger`).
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

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameter values keyed by their OpenAPI template name. */
export type PathParams = Readonly<Record<string, string>>;

/** Azure resource tags. */
export type Tags = Record<string, string>;

/** Reference to another sub-resource. */
export interface SubResource {
  id?: string;
}

/** Properties specific to ExpressRouteLink resources. */
export interface ExpressRouteLinkPropertiesFormat {
  adminState?: string;
  connectorType?: string;
  interfaceName?: string;
  patchPanelId?: string;
  provisioningState?: string;
  rackId?: string;
  routerName?: string;
}

/** ExpressRouteLink child resource definition. */
export interface ExpressRouteLink extends SubResource {
  name?: string;
  etag?: string;
  properties?: ExpressRouteLinkPropertiesFormat;
}

/** Response for ListExpressRouteLinks API service call. */
export interface ExpressRouteLinkListResult {
  value?: ExpressRouteLink[];
  nextLink?: string;
}

/** Properties specific to ExpressRoutePort resources. */
export interface ExpressRoutePortPropertiesFormat {
  allocationDate?: string;
  bandwidthInGbps?: number;
  circuits?: SubResource[];
  encapsulation?: string;
  etherType?: string;
  links?: ExpressRouteLink[];
  mtu?: string;
  peeringLocation?: string;
  provisionedBandwidthInGbps?: number;
  provisioningState?: string;
  resourceGuid?: string;
}

/** ExpressRoutePort resource definition. */
export interface ExpressRoutePort extends SubResource {
  location?: string;
  name?: string;
  type?: string;
  tags?: Tags;
  etag?: string;
  properties?: ExpressRoutePortPropertiesFormat;
}

/** Response for ListExpressRoutePorts API service call. */
export interface ExpressRoutePortListResult {
  value?: ExpressRoutePort[];
  nextLink?: string;
}

/** Real-time inventory of available ExpressRoute port bandwidths. */
export interface ExpressRoutePortsLocationBandwidths {
  offerName?: string;
  valueInGbps?: number;
}

/** Properties specific to ExpressRoutePorts peering location resources. */
export interface ExpressRoutePortsLocationPropertiesFormat {
  address?: string;
  availableBandwidths?: ExpressRoutePortsLocationBandwidths[];
  contact?: string;
  provisioningState?: string;
}

/** Definition of the ExpressRoutePorts peering location resource. */
export interface ExpressRoutePortsLocation extends SubResource {
  location?: string;
  name?: string;
  type?: string;
  tags?: Tags;
  properties?: ExpressRoutePortsLocationPropertiesFormat;
}

/** Response for ListExpressRoutePortsLocations API service call. */
export interface ExpressRoutePortsLocationListResult {
  value?: ExpressRoutePortsLocation[];
  nextLink?: string;
}

/** Tags object accepted by the `PATCH` operation. */
export interface TagsObject {
  tags?: Tags;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription id used when a call does not provide one. */
  subscriptionId?: string;
  /** Azure AD bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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
  /** Overrides the `api-version` query parameter (default `2019-04-01`). */
  apiVersion?: string;
  /** Overrides the subscription id for this call. */
  subscriptionId?: string;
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
const DEFAULT_API_VERSION = "2019-04-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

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
 * const client = new OrchidClient({ subscriptionId: "subid", accessToken: token });
 * const ports = await client.listExpressRoutePorts();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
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

  /** Render an OpenAPI path template such as `/subscriptions/{subscriptionId}`. */
  expandPath(template: string, params: PathParams): string {
    return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = params[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeSegment(value);
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePorts`. */
  async listExpressRoutePorts(options: RequestOptions = {}): Promise<ExpressRoutePortListResult> {
    return this.request<ExpressRoutePortListResult>("GET", SDK_ENDPOINTS[0] as EndpointSpec, {}, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations`. */
  async listExpressRoutePortsLocations(
    options: RequestOptions = {}
  ): Promise<ExpressRoutePortsLocationListResult> {
    return this.request<ExpressRoutePortsLocationListResult>("GET", SDK_ENDPOINTS[1] as EndpointSpec, {}, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations/{locationName}`. */
  async getExpressRoutePortsLocation(
    locationName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePortsLocation> {
    return this.request<ExpressRoutePortsLocation>(
      "GET",
      SDK_ENDPOINTS[2] as EndpointSpec,
      { locationName },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts`. */
  async listExpressRoutePortsByResourceGroup(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePortListResult> {
    return this.request<ExpressRoutePortListResult>(
      "GET",
      SDK_ENDPOINTS[3] as EndpointSpec,
      { resourceGroupName },
      options
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}`. */
  async deleteExpressRoutePort(
    resourceGroupName: string,
    expressRoutePortName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      SDK_ENDPOINTS[4] as EndpointSpec,
      { resourceGroupName, expressRoutePortName },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}`. */
  async getExpressRoutePort(
    resourceGroupName: string,
    expressRoutePortName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePort> {
    return this.request<ExpressRoutePort>(
      "GET",
      SDK_ENDPOINTS[5] as EndpointSpec,
      { resourceGroupName, expressRoutePortName },
      options
    );
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}`. */
  async updateExpressRoutePortTags(
    resourceGroupName: string,
    expressRoutePortName: string,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePort> {
    return this.request<ExpressRoutePort>(
      "PATCH",
      SDK_ENDPOINTS[6] as EndpointSpec,
      { resourceGroupName, expressRoutePortName },
      options,
      body
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}`. */
  async createOrUpdateExpressRoutePort(
    resourceGroupName: string,
    expressRoutePortName: string,
    body: ExpressRoutePort,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePort> {
    return this.request<ExpressRoutePort>(
      "PUT",
      SDK_ENDPOINTS[7] as EndpointSpec,
      { resourceGroupName, expressRoutePortName },
      options,
      body
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}/links`. */
  async listExpressRouteLinks(
    resourceGroupName: string,
    expressRoutePortName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteLinkListResult> {
    return this.request<ExpressRouteLinkListResult>(
      "GET",
      SDK_ENDPOINTS[8] as EndpointSpec,
      { resourceGroupName, expressRoutePortName },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}/links/{linkName}`. */
  async getExpressRouteLink(
    resourceGroupName: string,
    expressRoutePortName: string,
    linkName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteLink> {
    return this.request<ExpressRouteLink>(
      "GET",
      SDK_ENDPOINTS[9] as EndpointSpec,
      { resourceGroupName, expressRoutePortName, linkName },
      options
    );
  }

  private async request<T>(
    method: string,
    endpoint: EndpointSpec,
    params: PathParams,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const subscriptionId = options.subscriptionId ?? this.subscriptionId;
    if (subscriptionId === undefined) {
      throw new Error(`Missing subscriptionId for ${method} ${endpoint.path}`);
    }
    const path = this.expandPath(endpoint.path, { ...params, subscriptionId });
    const url = this.buildUrl(path, { "api-version": options.apiVersion ?? DEFAULT_API_VERSION });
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
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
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
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${endpoint.path}`,
          response.status,
          parsed
        );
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
    throw new Error(`Request failed: ${method} ${endpoint.path}`);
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
