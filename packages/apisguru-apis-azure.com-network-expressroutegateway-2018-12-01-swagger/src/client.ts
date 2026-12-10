/**
 * Zero-dependency TypeScript SDK for the Azure Network ExpressRoute Gateway API
 * (`apisguru-apis-azure.com-network-expressroutegateway-2018-12-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import {
  connectionPath,
  connectionCollectionPath,
  gatewayCollectionPath,
  gatewayPath,
  type ConnectionScope,
  type GatewayScope,
} from "./paths";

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

/** Common Azure resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly etag?: string;
}

/** ExpressRoute circuit peering identifier. */
export interface ExpressRouteCircuitPeeringId {
  readonly id?: string;
}

/** Properties of an ExpressRoute connection subresource. */
export interface ExpressRouteConnectionProperties {
  readonly authorizationKey?: string;
  readonly expressRouteCircuitPeering: ExpressRouteCircuitPeeringId;
  readonly provisioningState?: string;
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

/** Virtual hub identifier. */
export interface VirtualHubId {
  readonly id?: string;
}

/** Auto-scale bounds. */
export interface ExpressRouteGatewayBounds {
  readonly min?: number;
  readonly max?: number;
}

/** ExpressRoute gateway resource properties. */
export interface ExpressRouteGatewayProperties {
  readonly autoScaleConfiguration?: { readonly bounds?: ExpressRouteGatewayBounds };
  readonly expressRouteConnections?: readonly ExpressRouteConnection[];
  readonly provisioningState?: string;
  readonly virtualHub: VirtualHubId;
}

/** ExpressRoute gateway resource. */
export interface ExpressRouteGateway extends Resource {
  readonly properties?: ExpressRouteGatewayProperties;
}

/** List of ExpressRoute gateways. */
export interface ExpressRouteGatewayList {
  readonly value?: readonly ExpressRouteGateway[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure AD bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** `api-version` query value (default `2018-12-01`). */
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

/** Parameters identifying a subscription. */
export interface SubscriptionParams {
  subscriptionId: string;
}

/** Parameters identifying a subscription and resource group. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Parameters shared by every gateway-scoped operation. */
export interface GatewayParams extends ResourceGroupParams {
  expressRouteGatewayName: string;
}

/** Parameters shared by every connection-scoped operation. */
export interface ConnectionParams extends GatewayParams {
  connectionName: string;
}

export const DEFAULT_BASE_URL = "https://management.azure.com";
export const DEFAULT_API_VERSION = "2018-12-01";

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
 * Typed client for the Azure Network ExpressRoute Gateway API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const gateways = await client.expressRouteGatewaysListBySubscription({ subscriptionId });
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteGateways` */
  async expressRouteGatewaysListBySubscription(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteGatewayList> {
    return this.request<ExpressRouteGatewayList>(
      "GET",
      gatewayCollectionPath({ subscriptionId: params.subscriptionId }),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways` */
  async expressRouteGatewaysListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteGatewayList> {
    return this.request<ExpressRouteGatewayList>(
      "GET",
      gatewayCollectionPath({
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
      }),
      undefined,
      options
    );
  }

  /** `GET .../expressRouteGateways/{expressRouteGatewayName}` */
  async expressRouteGatewaysGet(
    params: GatewayParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteGateway> {
    return this.request<ExpressRouteGateway>("GET", gatewayPath(params), undefined, options);
  }

  /** `PUT .../expressRouteGateways/{expressRouteGatewayName}` */
  async expressRouteGatewaysCreateOrUpdate(
    params: GatewayParams,
    body: ExpressRouteGateway,
    options: RequestOptions = {}
  ): Promise<ExpressRouteGateway> {
    return this.request<ExpressRouteGateway>("PUT", gatewayPath(params), body, options);
  }

  /** `DELETE .../expressRouteGateways/{expressRouteGatewayName}` */
  async expressRouteGatewaysDelete(
    params: GatewayParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("DELETE", gatewayPath(params), undefined, options);
  }

  /** `GET .../expressRouteGateways/{expressRouteGatewayName}/expressRouteConnections` */
  async expressRouteConnectionsList(
    params: GatewayParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteConnectionList> {
    return this.request<ExpressRouteConnectionList>(
      "GET",
      connectionCollectionPath(params),
      undefined,
      options
    );
  }

  /** `GET .../expressRouteConnections/{connectionName}` */
  async expressRouteConnectionsGet(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteConnection> {
    return this.request<ExpressRouteConnection>("GET", connectionPath(params), undefined, options);
  }

  /** `PUT .../expressRouteConnections/{connectionName}` */
  async expressRouteConnectionsCreateOrUpdate(
    params: ConnectionParams,
    body: ExpressRouteConnection,
    options: RequestOptions = {}
  ): Promise<ExpressRouteConnection> {
    return this.request<ExpressRouteConnection>("PUT", connectionPath(params), body, options);
  }

  /** `DELETE .../expressRouteConnections/{connectionName}` */
  async expressRouteConnectionsDelete(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("DELETE", connectionPath(params), undefined, options);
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
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
