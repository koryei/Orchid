/**
 * Zero-dependency TypeScript SDK for the Azure Network ExpressRoutePort API
 * (`apisguru-apis-azure.com-network-expressrouteport-2018-10-01-swagger`).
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

/** Tags of an Azure resource. */
export type ResourceTags = Record<string, string>;

/** Reference to another subresource. */
export interface Subresource {
  readonly id?: string;
}

/** Physical link of an ExpressRoutePort. */
export interface ExpressRouteLinkProperties {
  readonly adminState?: string;
  readonly connectorType?: string;
  readonly interfaceName?: string;
  readonly patchPanelId?: string;
  readonly provisioningState?: string;
  readonly rackId?: string;
  readonly routerName?: string;
}

/** ExpressRouteLink child resource definition. */
export interface ExpressRouteLink {
  readonly id?: string;
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: ExpressRouteLinkProperties;
}

/** Properties specific to ExpressRoutePort resources. */
export interface ExpressRoutePortProperties {
  readonly allocationDate?: string;
  readonly bandwidthInGbps?: number;
  readonly circuits?: readonly Subresource[];
  readonly encapsulation?: string;
  readonly etherType?: string;
  readonly links?: readonly ExpressRouteLink[];
  readonly mtu?: string;
  readonly peeringLocation?: string;
  readonly provisionedBandwidthInGbps?: number;
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
}

/** ExpressRoutePort resource definition. */
export interface ExpressRoutePort {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: ResourceTags;
  readonly type?: string;
  readonly etag?: string;
  readonly properties?: ExpressRoutePortProperties;
}

/** List envelope for ExpressRoutePort resources. */
export interface ExpressRoutePortListResult {
  readonly value?: readonly ExpressRoutePort[];
  readonly nextLink?: string;
}

/** List envelope for ExpressRouteLink resources. */
export interface ExpressRouteLinkListResult {
  readonly value?: readonly ExpressRouteLink[];
  readonly nextLink?: string;
}

/** Available bandwidth at a peering location. */
export interface ExpressRoutePortsLocationBandwidths {
  readonly offerName?: string;
  readonly valueInGbps?: number;
}

/** Properties of a peering location. */
export interface ExpressRoutePortsLocationProperties {
  readonly address?: string;
  readonly availableBandwidths?: readonly ExpressRoutePortsLocationBandwidths[];
  readonly contact?: string;
  readonly provisioningState?: string;
}

/** Definition of an ExpressRoutePorts peering location resource. */
export interface ExpressRoutePortsLocation {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: ResourceTags;
  readonly type?: string;
  readonly properties?: ExpressRoutePortsLocationProperties;
}

/** List envelope for peering locations. */
export interface ExpressRoutePortsLocationListResult {
  readonly value?: readonly ExpressRoutePortsLocation[];
  readonly nextLink?: string;
}

/** Tags object accepted by PATCH operations. */
export interface TagsObject {
  readonly tags?: ResourceTags;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure subscription id used by every operation path. */
  subscriptionId?: string;
  /** Optional bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** `api-version` query value (default `2018-10-01`). */
  apiVersion?: string;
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
const DEFAULT_API_VERSION = "2018-10-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, name: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

/** Replace `{name}` placeholders with encoded path parameter values. */
export function expandPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => encodeSegment(params[name] ?? "", name));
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
 * Typed client for the Azure Network ExpressRoutePort API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "subid", accessToken: token });
 * const ports = await client.listExpressRoutePorts();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(template: string, params: Record<string, string> = {}, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${expandPath(template, params)}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const merged: Record<string, QueryValue> = { "api-version": this.apiVersion, ...query };
    for (const [key, value] of Object.entries(merged)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePorts`. */
  listExpressRoutePorts(options: RequestOptions = {}): Promise<ExpressRoutePortListResult> {
    return this.request<ExpressRoutePortListResult>("GET", SDK_ENDPOINTS[0] as EndpointSpec, {}, {}, undefined, options);
  }

  /** `GET .../ExpressRoutePortsLocations` — all peering locations. */
  listExpressRoutePortsLocations(options: RequestOptions = {}): Promise<ExpressRoutePortsLocationListResult> {
    return this.request<ExpressRoutePortsLocationListResult>(
      "GET",
      SDK_ENDPOINTS[1] as EndpointSpec,
      {},
      {},
      undefined,
      options
    );
  }

  /** `GET .../ExpressRoutePortsLocations/{locationName}` — one peering location. */
  getExpressRoutePortsLocation(
    locationName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePortsLocation> {
    return this.request<ExpressRoutePortsLocation>(
      "GET",
      SDK_ENDPOINTS[2] as EndpointSpec,
      { locationName },
      {},
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts`. */
  listExpressRoutePortsByResourceGroup(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePortListResult> {
    return this.request<ExpressRoutePortListResult>(
      "GET",
      SDK_ENDPOINTS[3] as EndpointSpec,
      { resourceGroupName },
      {},
      undefined,
      options
    );
  }

  /** `DELETE .../ExpressRoutePorts/{expressRoutePortName}`. */
  deleteExpressRoutePort(
    resourceGroupName: string,
    expressRoutePortName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      SDK_ENDPOINTS[4] as EndpointSpec,
      { resourceGroupName, expressRoutePortName },
      {},
      undefined,
      options
    );
  }

  /** `GET .../ExpressRoutePorts/{expressRoutePortName}`. */
  getExpressRoutePort(
    resourceGroupName: string,
    expressRoutePortName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePort> {
    return this.request<ExpressRoutePort>(
      "GET",
      SDK_ENDPOINTS[5] as EndpointSpec,
      { resourceGroupName, expressRoutePortName },
      {},
      undefined,
      options
    );
  }

  /** `PATCH .../ExpressRoutePorts/{expressRoutePortName}` — update tags. */
  updateExpressRoutePortTags(
    resourceGroupName: string,
    expressRoutePortName: string,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePort> {
    return this.request<ExpressRoutePort>(
      "PATCH",
      SDK_ENDPOINTS[6] as EndpointSpec,
      { resourceGroupName, expressRoutePortName },
      {},
      body,
      options
    );
  }

  /** `PUT .../ExpressRoutePorts/{expressRoutePortName}` — create or update. */
  createOrUpdateExpressRoutePort(
    resourceGroupName: string,
    expressRoutePortName: string,
    body: ExpressRoutePort,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePort> {
    return this.request<ExpressRoutePort>(
      "PUT",
      SDK_ENDPOINTS[7] as EndpointSpec,
      { resourceGroupName, expressRoutePortName },
      {},
      body,
      options
    );
  }

  /** `GET .../ExpressRoutePorts/{expressRoutePortName}/links`. */
  listExpressRouteLinks(
    resourceGroupName: string,
    expressRoutePortName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteLinkListResult> {
    return this.request<ExpressRouteLinkListResult>(
      "GET",
      SDK_ENDPOINTS[8] as EndpointSpec,
      { resourceGroupName, expressRoutePortName },
      {},
      undefined,
      options
    );
  }

  /** `GET .../ExpressRoutePorts/{expressRoutePortName}/links/{linkName}`. */
  getExpressRouteLink(
    resourceGroupName: string,
    expressRoutePortName: string,
    linkName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteLink> {
    return this.request<ExpressRouteLink>(
      "GET",
      SDK_ENDPOINTS[9] as EndpointSpec,
      { resourceGroupName, expressRoutePortName, linkName },
      {},
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    endpoint: EndpointSpec,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const params: Record<string, string> = { subscriptionId: this.subscriptionId, ...pathParams };
    const url = this.buildUrl(endpoint.path, params, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);

    for (let attempt = 0; ; attempt += 1) {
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${endpoint.path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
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
