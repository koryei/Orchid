/**
 * Zero-dependency TypeScript SDK for the Azure ExpressRoute Gateway API
 * (`apisguru-apis-azure.com-network-expressroutegateway-2019-02-01-swagger`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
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

/** Provisioning state of an Azure Network resource. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** ExpressRoute circuit peering identifier. */
export interface ExpressRouteCircuitPeeringId {
  readonly id?: string;
}

/** Properties of the ExpressRouteConnection subresource. */
export interface ExpressRouteConnectionProperties {
  readonly authorizationKey?: string;
  readonly expressRouteCircuitPeering: ExpressRouteCircuitPeeringId;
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

/** The ID of the ExpressRouteConnection. */
export interface ExpressRouteConnectionId {
  readonly id?: string;
}

/** Virtual Hub identifier. */
export interface VirtualHubId {
  readonly id?: string;
}

/** Auto-scale bounds of the ExpressRoute gateway. */
export interface ExpressRouteGatewayBounds {
  readonly max?: number;
  readonly min?: number;
}

/** Configuration for auto scaling. */
export interface ExpressRouteGatewayAutoScaleConfiguration {
  readonly bounds?: ExpressRouteGatewayBounds;
}

/** ExpressRoute gateway resource properties. */
export interface ExpressRouteGatewayProperties {
  readonly autoScaleConfiguration?: ExpressRouteGatewayAutoScaleConfiguration;
  readonly expressRouteConnections?: readonly ExpressRouteConnection[];
  readonly provisioningState?: ProvisioningState;
  readonly virtualHub: VirtualHubId;
}

/** ExpressRoute gateway resource. */
export interface ExpressRouteGateway {
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: ExpressRouteGatewayProperties;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** List of ExpressRoute gateways. */
export interface ExpressRouteGatewayList {
  readonly value?: readonly ExpressRouteGateway[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root; defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Maximum honoured `Retry-After` delay in milliseconds (default 2000). */
  maxRetryAfterMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Options accepted by list operations. */
export interface ListParams {
  readonly subscriptionId: string;
  readonly apiVersion?: string;
}

/** Options accepted by resource-group scoped list operations. */
export interface ListByResourceGroupParams extends ListParams {
  readonly resourceGroupName: string;
}

/** Options accepted by gateway-scoped operations. */
export interface GatewayParams extends ListByResourceGroupParams {
  readonly expressRouteGatewayName: string;
}

/** Options accepted by connection-scoped operations. */
export interface ConnectionParams extends GatewayParams {
  readonly connectionName: string;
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
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const GATEWAYS = "/providers/Microsoft.Network/expressRouteGateways";
const CONNECTIONS = "/expressRouteConnections";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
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
 * Typed client for the Azure ExpressRoute Gateway API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const gateways = await client.expressRouteGatewaysListBySubscription({ subscriptionId });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxRetryAfterMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxRetryAfterMs = options.maxRetryAfterMs ?? 2_000;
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

  /**
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteGateways`
   * — lists ExpressRoute gateways under a given subscription.
   */
  async expressRouteGatewaysListBySubscription(
    params: ListParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteGatewayList> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}${GATEWAYS}`;
    return this.request<ExpressRouteGatewayList>(path, "GET", this.version(params.apiVersion), undefined, options);
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways`
   * — lists ExpressRoute gateways in a given resource group.
   */
  async expressRouteGatewaysListByResourceGroup(
    params: ListByResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteGatewayList> {
    return this.request<ExpressRouteGatewayList>(
      this.gatewaysPath(params),
      "GET",
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /**
   * `GET .../expressRouteGateways/{expressRouteGatewayName}` — fetches the
   * details of an ExpressRoute gateway in a resource group.
   */
  async expressRouteGatewaysGet(
    params: GatewayParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteGateway> {
    return this.request<ExpressRouteGateway>(
      this.gatewayPath(params),
      "GET",
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /**
   * `PUT .../expressRouteGateways/{expressRouteGatewayName}` — creates or
   * updates an ExpressRoute gateway in a specified resource group.
   */
  async expressRouteGatewaysCreateOrUpdate(
    params: GatewayParams,
    body: ExpressRouteGateway,
    options: RequestOptions = {}
  ): Promise<ExpressRouteGateway> {
    return this.request<ExpressRouteGateway>(
      this.gatewayPath(params),
      "PUT",
      this.version(params.apiVersion),
      body,
      options
    );
  }

  /**
   * `DELETE .../expressRouteGateways/{expressRouteGatewayName}` — deletes the
   * specified ExpressRoute gateway in a resource group.
   */
  async expressRouteGatewaysDelete(
    params: GatewayParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      this.gatewayPath(params),
      "DELETE",
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /**
   * `GET .../expressRouteGateways/{expressRouteGatewayName}/expressRouteConnections`
   * — lists the ExpressRoute connections of a gateway.
   */
  async expressRouteConnectionsList(
    params: GatewayParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteConnectionList> {
    return this.request<ExpressRouteConnectionList>(
      `${this.gatewayPath(params)}${CONNECTIONS}`,
      "GET",
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /**
   * `GET .../expressRouteConnections/{connectionName}` — gets the specified
   * ExpressRoute connection.
   */
  async expressRouteConnectionsGet(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteConnection> {
    return this.request<ExpressRouteConnection>(
      this.connectionPath(params),
      "GET",
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /**
   * `PUT .../expressRouteConnections/{connectionName}` — creates a connection
   * between an ExpressRoute gateway and an ExpressRoute circuit.
   */
  async expressRouteConnectionsCreateOrUpdate(
    params: ConnectionParams,
    body: ExpressRouteConnection,
    options: RequestOptions = {}
  ): Promise<ExpressRouteConnection> {
    return this.request<ExpressRouteConnection>(
      this.connectionPath(params),
      "PUT",
      this.version(params.apiVersion),
      body,
      options
    );
  }

  /**
   * `DELETE .../expressRouteConnections/{connectionName}` — deletes a
   * connection to an ExpressRoute circuit.
   */
  async expressRouteConnectionsDelete(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      this.connectionPath(params),
      "DELETE",
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  private version(explicit: string | undefined): string {
    return explicit ?? this.apiVersion;
  }

  private gatewaysPath(params: ListByResourceGroupParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      GATEWAYS
    );
  }

  private gatewayPath(params: GatewayParams): string {
    return `${this.gatewaysPath(params)}/${encodeSegment(params.expressRouteGatewayName, "expressRouteGatewayName")}`;
  }

  private connectionPath(params: ConnectionParams): string {
    return `${this.gatewayPath(params)}${CONNECTIONS}/${encodeSegment(params.connectionName, "connectionName")}`;
  }

  private async request<T>(
    path: string,
    method: string,
    apiVersion: string,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": apiVersion });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => {
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => {
        controller.abort();
      };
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
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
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
      return Math.min(retryAfter * 1000, this.maxRetryAfterMs);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
