/**
 * Zero-dependency TypeScript SDK for the Azure Network Management API's
 * ExpressRoute gateway surface
 * (`apisguru-apis-azure.com-network-expressroutegateway-2019-06-01-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteGateways",
    operationId: "ExpressRouteGateways_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways",
    operationId: "ExpressRouteGateways_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}",
    operationId: "ExpressRouteGateways_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}",
    operationId: "ExpressRouteGateways_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}",
    operationId: "ExpressRouteGateways_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}/expressRouteConnections",
    operationId: "ExpressRouteConnections_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}/expressRouteConnections/{connectionName}",
    operationId: "ExpressRouteConnections_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}/expressRouteConnections/{connectionName}",
    operationId: "ExpressRouteConnections_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}/expressRouteConnections/{connectionName}",
    operationId: "ExpressRouteConnections_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path-template parameter. */
export type PathValue = string | number;

/** Provisioning state of an ExpressRoute gateway resource. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** Reference to a virtual hub. */
export interface VirtualHubId {
  readonly id?: string;
}

/** ExpressRoute circuit peering identifier. */
export interface ExpressRouteCircuitPeeringId {
  readonly id?: string;
}

/** Auto-scale bounds for an ExpressRoute gateway. */
export interface ExpressRouteGatewayBounds {
  readonly min?: number;
  readonly max?: number;
}

/** Auto-scale configuration for an ExpressRoute gateway. */
export interface ExpressRouteGatewayAutoScaleConfiguration {
  readonly bounds?: ExpressRouteGatewayBounds;
}

/** Properties of an ExpressRoute connection subresource. */
export interface ExpressRouteConnectionProperties {
  readonly authorizationKey?: string;
  readonly expressRouteCircuitPeering?: ExpressRouteCircuitPeeringId;
  readonly provisioningState?: ProvisioningState;
  readonly routingWeight?: number;
}

/** ExpressRouteConnection resource. */
export interface ExpressRouteConnection {
  readonly id?: string;
  readonly name: string;
  readonly properties?: ExpressRouteConnectionProperties;
}

/** ExpressRouteConnection list. */
export interface ExpressRouteConnectionList {
  readonly value?: readonly ExpressRouteConnection[];
}

/** Properties of an ExpressRoute gateway resource. */
export interface ExpressRouteGatewayProperties {
  readonly autoScaleConfiguration?: ExpressRouteGatewayAutoScaleConfiguration;
  readonly expressRouteConnections?: readonly ExpressRouteConnection[];
  readonly provisioningState?: ProvisioningState;
  readonly virtualHub?: VirtualHubId;
}

/** ExpressRoute gateway resource. */
export interface ExpressRouteGateway {
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
  readonly properties?: ExpressRouteGatewayProperties;
}

/** List of ExpressRoute gateways. */
export interface ExpressRouteGatewayList {
  readonly value?: readonly ExpressRouteGateway[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** ARM API version query value (default `2019-06-01`). */
  apiVersion?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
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

/** Scope identifying a subscription. */
export interface SubscriptionScope {
  subscriptionId: string;
}

/** Scope identifying a resource group inside a subscription. */
export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

/** Scope identifying one ExpressRoute gateway. */
export interface ExpressRouteGatewayScope extends ResourceGroupScope {
  expressRouteGatewayName: string;
}

/** Scope identifying one ExpressRoute connection. */
export interface ExpressRouteConnectionScope extends ExpressRouteGatewayScope {
  connectionName: string;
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
const DEFAULT_API_VERSION = "2019-06-01";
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

function resolvePath(template: string, params: Readonly<Record<string, PathValue>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = params[name];
    if (value === undefined || String(value).length === 0) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

/**
 * Typed client for the Azure ExpressRoute gateway management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const gateways = await client.listExpressRouteGatewaysBySubscription({ subscriptionId });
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

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    params: Readonly<Record<string, PathValue>> = {},
    query: Readonly<Record<string, QueryValue>> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const resolved = resolvePath(pathTemplate, params);
    const url = new URL(`${base}${resolved}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteGateways`. */
  async listExpressRouteGatewaysBySubscription(
    scope: SubscriptionScope,
    options: RequestOptions = {}
  ): Promise<ExpressRouteGatewayList> {
    return this.request<ExpressRouteGatewayList>(
      "GET",
      SDK_ENDPOINTS[0] as EndpointSpec,
      { subscriptionId: scope.subscriptionId },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways`. */
  async listExpressRouteGatewaysByResourceGroup(
    scope: ResourceGroupScope,
    options: RequestOptions = {}
  ): Promise<ExpressRouteGatewayList> {
    return this.request<ExpressRouteGatewayList>(
      "GET",
      SDK_ENDPOINTS[1] as EndpointSpec,
      { subscriptionId: scope.subscriptionId, resourceGroupName: scope.resourceGroupName },
      undefined,
      options
    );
  }

  /** `DELETE .../expressRouteGateways/{expressRouteGatewayName}`. */
  async deleteExpressRouteGateway(
    scope: ExpressRouteGatewayScope,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<void>("DELETE", SDK_ENDPOINTS[2] as EndpointSpec, gatewayParams(scope), undefined, options);
  }

  /** `GET .../expressRouteGateways/{expressRouteGatewayName}`. */
  async getExpressRouteGateway(
    scope: ExpressRouteGatewayScope,
    options: RequestOptions = {}
  ): Promise<ExpressRouteGateway> {
    return this.request<ExpressRouteGateway>(
      "GET",
      SDK_ENDPOINTS[3] as EndpointSpec,
      gatewayParams(scope),
      undefined,
      options
    );
  }

  /** `PUT .../expressRouteGateways/{expressRouteGatewayName}`. */
  async createOrUpdateExpressRouteGateway(
    scope: ExpressRouteGatewayScope,
    body: ExpressRouteGateway,
    options: RequestOptions = {}
  ): Promise<ExpressRouteGateway> {
    return this.request<ExpressRouteGateway>(
      "PUT",
      SDK_ENDPOINTS[4] as EndpointSpec,
      gatewayParams(scope),
      body,
      options
    );
  }

  /** `GET .../expressRouteGateways/{expressRouteGatewayName}/expressRouteConnections`. */
  async listExpressRouteConnections(
    scope: ExpressRouteGatewayScope,
    options: RequestOptions = {}
  ): Promise<ExpressRouteConnectionList> {
    return this.request<ExpressRouteConnectionList>(
      "GET",
      SDK_ENDPOINTS[5] as EndpointSpec,
      gatewayParams(scope),
      undefined,
      options
    );
  }

  /** `DELETE .../expressRouteConnections/{connectionName}`. */
  async deleteExpressRouteConnection(
    scope: ExpressRouteConnectionScope,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<void>("DELETE", SDK_ENDPOINTS[6] as EndpointSpec, connectionParams(scope), undefined, options);
  }

  /** `GET .../expressRouteConnections/{connectionName}`. */
  async getExpressRouteConnection(
    scope: ExpressRouteConnectionScope,
    options: RequestOptions = {}
  ): Promise<ExpressRouteConnection> {
    return this.request<ExpressRouteConnection>(
      "GET",
      SDK_ENDPOINTS[7] as EndpointSpec,
      connectionParams(scope),
      undefined,
      options
    );
  }

  /** `PUT .../expressRouteConnections/{connectionName}`. */
  async createOrUpdateExpressRouteConnection(
    scope: ExpressRouteConnectionScope,
    body: ExpressRouteConnection,
    options: RequestOptions = {}
  ): Promise<ExpressRouteConnection> {
    return this.request<ExpressRouteConnection>(
      "PUT",
      SDK_ENDPOINTS[8] as EndpointSpec,
      connectionParams(scope),
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    endpoint: EndpointSpec,
    pathParams: Readonly<Record<string, PathValue>>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(endpoint.path, pathParams, { "api-version": this.apiVersion });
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

function gatewayParams(scope: ExpressRouteGatewayScope): Record<string, PathValue> {
  return {
    subscriptionId: scope.subscriptionId,
    resourceGroupName: scope.resourceGroupName,
    expressRouteGatewayName: scope.expressRouteGatewayName,
  };
}

function connectionParams(scope: ExpressRouteConnectionScope): Record<string, PathValue> {
  return {
    subscriptionId: scope.subscriptionId,
    resourceGroupName: scope.resourceGroupName,
    expressRouteGatewayName: scope.expressRouteGatewayName,
    connectionName: scope.connectionName,
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
