/**
 * Zero-dependency TypeScript SDK for the Microsoft Azure Network Management API
 * (ExpressRoutePort, `2019-02-01`, `apisguru-apis-azure.com-network-expressrouteport-2019-02-01-swagger`).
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

/** Resource tags map. */
export type Tags = Record<string, string>;

/** Common Azure resource envelope. */
export interface ResourceBase {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Tags;
  readonly etag?: string;
}

/** Bandwidth offering available at a peering location. */
export interface ExpressRoutePortsLocationBandwidths {
  readonly offerName?: string;
  readonly valueInGbps?: number;
}

/** Properties of an ExpressRoutePort peering location. */
export interface ExpressRoutePortsLocationPropertiesFormat {
  readonly address?: string;
  readonly availableBandwidths?: readonly ExpressRoutePortsLocationBandwidths[];
  readonly contact?: string;
  readonly provisioningState?: string;
}

/** Definition of an ExpressRoutePorts peering location resource. */
export interface ExpressRoutePortsLocation extends ResourceBase {
  readonly properties?: ExpressRoutePortsLocationPropertiesFormat;
}

/** Response for ListExpressRoutePortsLocations API service call. */
export interface ExpressRoutePortsLocationListResult {
  readonly value?: readonly ExpressRoutePortsLocation[];
  readonly nextLink?: string;
}

/** Properties specific to ExpressRouteLink resources. */
export interface ExpressRouteLinkPropertiesFormat {
  readonly adminState?: "Enabled" | "Disabled" | string;
  readonly connectorType?: "LC" | "SC" | string;
  readonly interfaceName?: string;
  readonly patchPanelId?: string;
  readonly provisioningState?: string;
  readonly rackId?: string;
  readonly routerName?: string;
}

/** ExpressRouteLink child resource definition. */
export interface ExpressRouteLink extends ResourceBase {
  readonly properties?: ExpressRouteLinkPropertiesFormat;
}

/** Response for ListExpressRouteLinks API service call. */
export interface ExpressRouteLinkListResult {
  readonly value?: readonly ExpressRouteLink[];
  readonly nextLink?: string;
}

/** Properties specific to ExpressRoutePort resources. */
export interface ExpressRoutePortPropertiesFormat {
  readonly allocationDate?: string;
  readonly bandwidthInGbps?: number;
  readonly circuits?: readonly { readonly id?: string }[];
  readonly encapsulation?: "Dot1Q" | "QinQ" | string;
  readonly etherType?: string;
  readonly links?: readonly ExpressRouteLink[];
  readonly mtu?: string;
  readonly peeringLocation?: string;
  readonly provisionedBandwidthInGbps?: number;
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
}

/** ExpressRoutePort resource definition. */
export interface ExpressRoutePort extends ResourceBase {
  readonly properties?: ExpressRoutePortPropertiesFormat;
}

/** Response for ListExpressRoutePorts API service call. */
export interface ExpressRoutePortListResult {
  readonly value?: readonly ExpressRoutePort[];
  readonly nextLink?: string;
}

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: Tags;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query parameter (default `2019-02-01`). */
  apiVersion?: string;
  /** Default subscription id used when a call omits it. */
  subscriptionId?: string;
  /** Bearer token sent as `Authorization`. */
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
const DEFAULT_API_VERSION = "2019-02-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PORTS_BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts";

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
 * Typed client for the Azure ExpressRoutePort management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const ports = await client.listExpressRoutePorts(subscriptionId);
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

  private subscription(subscriptionId?: string): string {
    const value = subscriptionId ?? this.subscriptionId;
    if (!value) {
      throw new Error("subscriptionId is required");
    }
    return value;
  }

  private expand(template: string, params: Record<string, string>): string {
    const expanded = template.replace(/\{([A-Za-z0-9_]+)\}/g, (match: string, key: string) => {
      const value = params[key];
      if (value === undefined || value.length === 0) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(value);
    });
    if (expanded.includes("{") || expanded.includes("}")) {
      throw new Error(`Unresolved path template: ${expanded}`);
    }
    return expanded;
  }

  /** `GET` subscription-level ExpressRoutePort collection. */
  async listExpressRoutePorts(subscriptionId?: string, options: RequestOptions = {}): Promise<ExpressRoutePortListResult> {
    const path = this.expand("/subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePorts", {
      subscriptionId: this.subscription(subscriptionId),
    });
    return this.request<ExpressRoutePortListResult>("GET", path, options);
  }

  /** `GET` all ExpressRoutePort peering locations in a subscription. */
  async listExpressRoutePortsLocations(
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePortsLocationListResult> {
    const path = this.expand("/subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations", {
      subscriptionId: this.subscription(subscriptionId),
    });
    return this.request<ExpressRoutePortsLocationListResult>("GET", path, options);
  }

  /** `GET` a single ExpressRoutePort peering location including available bandwidths. */
  async getExpressRoutePortsLocation(
    subscriptionId: string,
    locationName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePortsLocation> {
    const path = this.expand(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations/{locationName}",
      { subscriptionId: this.subscription(subscriptionId), locationName }
    );
    return this.request<ExpressRoutePortsLocation>("GET", path, options);
  }

  /** `GET` ExpressRoutePort resources in a resource group. */
  async listExpressRoutePortsByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePortListResult> {
    const path = this.expand(`${PORTS_BASE}`, {
      subscriptionId: this.subscription(subscriptionId),
      resourceGroupName,
    });
    return this.request<ExpressRoutePortListResult>("GET", path, options);
  }

  /** `DELETE` an ExpressRoutePort resource. */
  async deleteExpressRoutePort(
    subscriptionId: string,
    resourceGroupName: string,
    expressRoutePortName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = this.expand(`${PORTS_BASE}/{expressRoutePortName}`, {
      subscriptionId: this.subscription(subscriptionId),
      resourceGroupName,
      expressRoutePortName,
    });
    await this.request<void>("DELETE", path, options);
  }

  /** `GET` a single ExpressRoutePort resource. */
  async getExpressRoutePort(
    subscriptionId: string,
    resourceGroupName: string,
    expressRoutePortName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePort> {
    const path = this.expand(`${PORTS_BASE}/{expressRoutePortName}`, {
      subscriptionId: this.subscription(subscriptionId),
      resourceGroupName,
      expressRoutePortName,
    });
    return this.request<ExpressRoutePort>("GET", path, options);
  }

  /** `PATCH` the tags of an ExpressRoutePort resource. */
  async updateExpressRoutePortTags(
    subscriptionId: string,
    resourceGroupName: string,
    expressRoutePortName: string,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePort> {
    const path = this.expand(`${PORTS_BASE}/{expressRoutePortName}`, {
      subscriptionId: this.subscription(subscriptionId),
      resourceGroupName,
      expressRoutePortName,
    });
    return this.request<ExpressRoutePort>("PATCH", path, options, body);
  }

  /** `PUT` create or update an ExpressRoutePort resource. */
  async createOrUpdateExpressRoutePort(
    subscriptionId: string,
    resourceGroupName: string,
    expressRoutePortName: string,
    body: ExpressRoutePort,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePort> {
    const path = this.expand(`${PORTS_BASE}/{expressRoutePortName}`, {
      subscriptionId: this.subscription(subscriptionId),
      resourceGroupName,
      expressRoutePortName,
    });
    return this.request<ExpressRoutePort>("PUT", path, options, body);
  }

  /** `GET` the ExpressRouteLink sub-resources of an ExpressRoutePort. */
  async listExpressRouteLinks(
    subscriptionId: string,
    resourceGroupName: string,
    expressRoutePortName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteLinkListResult> {
    const path = this.expand(`${PORTS_BASE}/{expressRoutePortName}/links`, {
      subscriptionId: this.subscription(subscriptionId),
      resourceGroupName,
      expressRoutePortName,
    });
    return this.request<ExpressRouteLinkListResult>("GET", path, options);
  }

  /** `GET` a single ExpressRouteLink resource. */
  async getExpressRouteLink(
    subscriptionId: string,
    resourceGroupName: string,
    expressRoutePortName: string,
    linkName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteLink> {
    const path = this.expand(`${PORTS_BASE}/{expressRoutePortName}/links/{linkName}`, {
      subscriptionId: this.subscription(subscriptionId),
      resourceGroupName,
      expressRoutePortName,
      linkName,
    });
    return this.request<ExpressRouteLink>("GET", path, options);
  }

  private async request<T>(
    method: string,
    path: string,
    options: RequestOptions,
    body?: unknown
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
        if (this.accessToken) {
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
