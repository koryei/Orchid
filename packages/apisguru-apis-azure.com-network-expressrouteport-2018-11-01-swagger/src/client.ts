/**
 * Zero-dependency TypeScript SDK for the Azure Network ExpressRoutePort API
 * (`apisguru-apis-azure.com-network-expressrouteport-2018-11-01-swagger`).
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

/** Free-form resource tags. */
export type ResourceTags = Record<string, string>;

/** Reference to another sub-resource. */
export interface SubResource {
  readonly id?: string;
}

/** Properties of an ExpressRouteLink child resource. */
export interface ExpressRouteLinkPropertiesFormat {
  readonly adminState?: "Enabled" | "Disabled";
  readonly connectorType?: "LC" | "SC";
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
  readonly properties?: ExpressRouteLinkPropertiesFormat;
}

/** Properties specific to ExpressRoutePort resources. */
export interface ExpressRoutePortPropertiesFormat {
  readonly allocationDate?: string;
  readonly bandwidthInGbps?: number;
  readonly circuits?: readonly SubResource[];
  readonly encapsulation?: "Dot1Q" | "QinQ";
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
  readonly properties?: ExpressRoutePortPropertiesFormat;
}

/** Response for the ListExpressRoutePorts API service call. */
export interface ExpressRoutePortListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRoutePort[];
}

/** Response for the ListExpressRouteLinks API service call. */
export interface ExpressRouteLinkListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteLink[];
}

/** Real-time inventory entry of an available ExpressRoute port bandwidth. */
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
export interface ExpressRoutePortsLocation {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: ResourceTags;
  readonly type?: string;
  readonly properties?: ExpressRoutePortsLocationPropertiesFormat;
}

/** Response for the ListExpressRoutePortsLocations API service call. */
export interface ExpressRoutePortsLocationListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRoutePortsLocation[];
}

/** Tags payload for the PATCH update operation. */
export interface TagsObject {
  readonly tags?: ResourceTags;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure API version, defaults to `2018-11-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as the `Authorization` header. */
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
const DEFAULT_API_VERSION = "2018-11-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const PORT_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}";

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

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (match: string, key: string): string => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure Network ExpressRoutePort API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const ports = await client.listExpressRoutePorts("subid");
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
    if (relative.startsWith("//")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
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
  async listExpressRoutePorts(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePortListResult> {
    return this.request<ExpressRoutePortListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePorts",
      { subscriptionId },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations` */
  async listExpressRoutePortsLocations(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePortsLocationListResult> {
    return this.request<ExpressRoutePortsLocationListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations",
      { subscriptionId },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations/{locationName}` */
  async getExpressRoutePortsLocation(
    subscriptionId: string,
    locationName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePortsLocation> {
    return this.request<ExpressRoutePortsLocation>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations/{locationName}",
      { subscriptionId, locationName },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts` */
  async listExpressRoutePortsByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePortListResult> {
    return this.request<ExpressRoutePortListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts",
      { subscriptionId, resourceGroupName },
      undefined,
      options
    );
  }

  /** `DELETE .../ExpressRoutePorts/{expressRoutePortName}` */
  async deleteExpressRoutePort(
    subscriptionId: string,
    resourceGroupName: string,
    expressRoutePortName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      PORT_PATH,
      { subscriptionId, resourceGroupName, expressRoutePortName },
      undefined,
      options
    );
  }

  /** `GET .../ExpressRoutePorts/{expressRoutePortName}` */
  async getExpressRoutePort(
    subscriptionId: string,
    resourceGroupName: string,
    expressRoutePortName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePort> {
    return this.request<ExpressRoutePort>(
      "GET",
      PORT_PATH,
      { subscriptionId, resourceGroupName, expressRoutePortName },
      undefined,
      options
    );
  }

  /** `PATCH .../ExpressRoutePorts/{expressRoutePortName}` */
  async updateExpressRoutePortTags(
    subscriptionId: string,
    resourceGroupName: string,
    expressRoutePortName: string,
    parameters: TagsObject,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePort> {
    return this.request<ExpressRoutePort>(
      "PATCH",
      PORT_PATH,
      { subscriptionId, resourceGroupName, expressRoutePortName },
      parameters,
      options
    );
  }

  /** `PUT .../ExpressRoutePorts/{expressRoutePortName}` */
  async createOrUpdateExpressRoutePort(
    subscriptionId: string,
    resourceGroupName: string,
    expressRoutePortName: string,
    parameters: ExpressRoutePort,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePort> {
    return this.request<ExpressRoutePort>(
      "PUT",
      PORT_PATH,
      { subscriptionId, resourceGroupName, expressRoutePortName },
      parameters,
      options
    );
  }

  /** `GET .../ExpressRoutePorts/{expressRoutePortName}/links` */
  async listExpressRouteLinks(
    subscriptionId: string,
    resourceGroupName: string,
    expressRoutePortName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteLinkListResult> {
    return this.request<ExpressRouteLinkListResult>(
      "GET",
      `${PORT_PATH}/links`,
      { subscriptionId, resourceGroupName, expressRoutePortName },
      undefined,
      options
    );
  }

  /** `GET .../ExpressRoutePorts/{expressRoutePortName}/links/{linkName}` */
  async getExpressRouteLink(
    subscriptionId: string,
    resourceGroupName: string,
    expressRoutePortName: string,
    linkName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteLink> {
    return this.request<ExpressRouteLink>(
      "GET",
      `${PORT_PATH}/links/{linkName}`,
      { subscriptionId, resourceGroupName, expressRoutePortName, linkName },
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(template, pathParams);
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
