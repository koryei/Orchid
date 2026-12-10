/**
 * Zero-dependency TypeScript SDK for the Azure Network ExpressRoute Gateway API
 * (`apisguru-apis-azure.com-network-expressroutegateway-2019-07-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION_GATEWAYS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteGateways";
const GATEWAYS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways";
const GATEWAY_PATH = `${GATEWAYS_PATH}/{expressRouteGatewayName}`;
const CONNECTIONS_PATH = `${GATEWAY_PATH}/expressRouteConnections`;
const CONNECTION_PATH = `${CONNECTIONS_PATH}/{connectionName}`;

/** Path template of `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteGateways`. */
export const EXPRESS_ROUTE_GATEWAYS_BY_SUBSCRIPTION_PATH = SUBSCRIPTION_GATEWAYS_PATH;
/** Path template of the resource-group ExpressRoute gateway collection. */
export const EXPRESS_ROUTE_GATEWAYS_PATH = GATEWAYS_PATH;
/** Path template of a single ExpressRoute gateway resource. */
export const EXPRESS_ROUTE_GATEWAY_PATH = GATEWAY_PATH;
/** Path template of the ExpressRoute connection collection of a gateway. */
export const EXPRESS_ROUTE_CONNECTIONS_PATH = CONNECTIONS_PATH;
/** Path template of a single ExpressRoute connection resource. */
export const EXPRESS_ROUTE_CONNECTION_PATH = CONNECTION_PATH;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SUBSCRIPTION_GATEWAYS_PATH, operationId: "ExpressRouteGateways_ListBySubscription" },
  { method: "GET", path: GATEWAYS_PATH, operationId: "ExpressRouteGateways_ListByResourceGroup" },
  { method: "DELETE", path: GATEWAY_PATH, operationId: "ExpressRouteGateways_Delete" },
  { method: "GET", path: GATEWAY_PATH, operationId: "ExpressRouteGateways_Get" },
  { method: "PUT", path: GATEWAY_PATH, operationId: "ExpressRouteGateways_CreateOrUpdate" },
  { method: "GET", path: CONNECTIONS_PATH, operationId: "ExpressRouteConnections_List" },
  { method: "DELETE", path: CONNECTION_PATH, operationId: "ExpressRouteConnections_Delete" },
  { method: "GET", path: CONNECTION_PATH, operationId: "ExpressRouteConnections_Get" },
  { method: "PUT", path: CONNECTION_PATH, operationId: "ExpressRouteConnections_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Provisioning state shared by ExpressRoute gateway and connection resources. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** ExpressRoute circuit peering identifier. */
export interface ExpressRouteCircuitPeeringId {
  id?: string;
}

/** Properties of an ExpressRoute connection subresource. */
export interface ExpressRouteConnectionProperties {
  authorizationKey?: string;
  expressRouteCircuitPeering: ExpressRouteCircuitPeeringId;
  readonly provisioningState?: ProvisioningState;
  routingWeight?: number;
}

/** ExpressRouteConnection resource. */
export interface ExpressRouteConnection {
  id?: string;
  name: string;
  properties?: ExpressRouteConnectionProperties;
}

/** ExpressRouteConnection list envelope. */
export interface ExpressRouteConnectionList {
  value?: ExpressRouteConnection[];
}

/** Virtual hub identifier. */
export interface VirtualHubId {
  id?: string;
}

/** Properties of an ExpressRoute gateway resource. */
export interface ExpressRouteGatewayProperties {
  autoScaleConfiguration?: { bounds?: { max?: number; min?: number } };
  readonly expressRouteConnections?: ExpressRouteConnection[];
  readonly provisioningState?: ProvisioningState;
  virtualHub: VirtualHubId;
}

/** ExpressRoute gateway resource. */
export interface ExpressRouteGateway {
  readonly etag?: string;
  id?: string;
  location?: string;
  readonly name?: string;
  tags?: Record<string, string>;
  readonly type?: string;
  properties?: ExpressRouteGatewayProperties;
}

/** ExpressRoute gateway list envelope. */
export interface ExpressRouteGatewayList {
  value?: ExpressRouteGateway[];
}

/** Shape of an Azure `Azure-AsyncOperation` / `Location` poll payload. */
export interface AzureAsyncOperation {
  status?: string;
  properties?: { provisioningState?: string };
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** `api-version` query parameter, defaults to `2019-07-01`. */
  apiVersion?: string;
  /** Default Azure subscription id used by every operation. */
  subscriptionId?: string;
  /** Azure Active Directory bearer token sent as `Authorization`. */
  bearerToken?: string;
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
export interface CallOptions {
  signal?: AbortSignal;
  apiVersion?: string;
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
const DEFAULT_API_VERSION = "2019-07-01";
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

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = params[name];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure Network ExpressRoute Gateway API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, bearerToken });
 * const gateways = await client.listGatewaysBySubscription();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly bearerToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    const base = options.baseUrl ?? DEFAULT_BASE_URL;
    this.baseUrl = base.endsWith("/") ? base.slice(0, -1) : base;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.bearerToken = options.bearerToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a request URL for an endpoint path (relative template or absolute operation URL). */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const absolute = /^https?:\/\//i.test(path);
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = absolute ? new URL(path) : new URL(`${this.baseUrl}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (!absolute && url.origin !== new URL(this.baseUrl).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  private subscriptionOf(options: CallOptions): string {
    const id = options.subscriptionId ?? this.subscriptionId;
    if (id === undefined || id.length === 0) {
      throw new Error("subscriptionId is required (client option or per-call override)");
    }
    return id;
  }

  private async requestUrl<T>(url: URL, method: string, body: unknown, options: CallOptions): Promise<T> {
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
        if (this.bearerToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.bearerToken)}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          payload = JSON.stringify(body);
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal, body: payload });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${url.pathname}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${url.pathname}`);
  }

  private async send<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    options: CallOptions,
    body?: unknown
  ): Promise<T> {
    const path = fillPath(template, pathParams);
    const url = this.buildUrl(path, { "api-version": options.apiVersion ?? this.apiVersion });
    return this.requestUrl<T>(url, method, body, options);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  /** `GET .../subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteGateways` */
  async listGatewaysBySubscription(options: CallOptions = {}): Promise<ExpressRouteGatewayList> {
    return this.send<ExpressRouteGatewayList>(
      "GET",
      SUBSCRIPTION_GATEWAYS_PATH,
      { subscriptionId: this.subscriptionOf(options) },
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways` */
  async listGatewaysByResourceGroup(
    resourceGroupName: string,
    options: CallOptions = {}
  ): Promise<ExpressRouteGatewayList> {
    return this.send<ExpressRouteGatewayList>(
      "GET",
      GATEWAYS_PATH,
      { subscriptionId: this.subscriptionOf(options), resourceGroupName },
      options
    );
  }

  /** `GET .../expressRouteGateways/{expressRouteGatewayName}` */
  async getGateway(
    resourceGroupName: string,
    expressRouteGatewayName: string,
    options: CallOptions = {}
  ): Promise<ExpressRouteGateway> {
    return this.send<ExpressRouteGateway>(
      "GET",
      GATEWAY_PATH,
      { subscriptionId: this.subscriptionOf(options), resourceGroupName, expressRouteGatewayName },
      options
    );
  }

  /** `PUT .../expressRouteGateways/{expressRouteGatewayName}` */
  async createOrUpdateGateway(
    resourceGroupName: string,
    expressRouteGatewayName: string,
    body: ExpressRouteGateway,
    options: CallOptions = {}
  ): Promise<ExpressRouteGateway> {
    return this.send<ExpressRouteGateway>(
      "PUT",
      GATEWAY_PATH,
      { subscriptionId: this.subscriptionOf(options), resourceGroupName, expressRouteGatewayName },
      options,
      body
    );
  }

  /** `DELETE .../expressRouteGateways/{expressRouteGatewayName}` */
  async deleteGateway(
    resourceGroupName: string,
    expressRouteGatewayName: string,
    options: CallOptions = {}
  ): Promise<void> {
    await this.send<unknown>(
      "DELETE",
      GATEWAY_PATH,
      { subscriptionId: this.subscriptionOf(options), resourceGroupName, expressRouteGatewayName },
      options
    );
  }

  /** `GET .../expressRouteGateways/{expressRouteGatewayName}/expressRouteConnections` */
  async listConnections(
    resourceGroupName: string,
    expressRouteGatewayName: string,
    options: CallOptions = {}
  ): Promise<ExpressRouteConnectionList> {
    return this.send<ExpressRouteConnectionList>(
      "GET",
      CONNECTIONS_PATH,
      { subscriptionId: this.subscriptionOf(options), resourceGroupName, expressRouteGatewayName },
      options
    );
  }

  /** `GET .../expressRouteConnections/{connectionName}` */
  async getConnection(
    resourceGroupName: string,
    expressRouteGatewayName: string,
    connectionName: string,
    options: CallOptions = {}
  ): Promise<ExpressRouteConnection> {
    return this.send<ExpressRouteConnection>(
      "GET",
      CONNECTION_PATH,
      {
        subscriptionId: this.subscriptionOf(options),
        resourceGroupName,
        expressRouteGatewayName,
        connectionName,
      },
      options
    );
  }

  /** `PUT .../expressRouteConnections/{connectionName}` */
  async createOrUpdateConnection(
    resourceGroupName: string,
    expressRouteGatewayName: string,
    connectionName: string,
    body: ExpressRouteConnection,
    options: CallOptions = {}
  ): Promise<ExpressRouteConnection> {
    return this.send<ExpressRouteConnection>(
      "PUT",
      CONNECTION_PATH,
      {
        subscriptionId: this.subscriptionOf(options),
        resourceGroupName,
        expressRouteGatewayName,
        connectionName,
      },
      options,
      body
    );
  }

  /** `DELETE .../expressRouteConnections/{connectionName}` */
  async deleteConnection(
    resourceGroupName: string,
    expressRouteGatewayName: string,
    connectionName: string,
    options: CallOptions = {}
  ): Promise<void> {
    await this.send<unknown>(
      "DELETE",
      CONNECTION_PATH,
      {
        subscriptionId: this.subscriptionOf(options),
        resourceGroupName,
        expressRouteGatewayName,
        connectionName,
      },
      options
    );
  }

  /**
   * Poll an Azure long-running operation URL (`Azure-AsyncOperation` or `Location`)
   * until it reaches a terminal state.
   */
  async pollOperation(
    operationUrl: string,
    options: CallOptions = {},
    maxAttempts = 60,
    intervalMs = 1_000
  ): Promise<string> {
    const url = this.buildUrl(operationUrl);
    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      const payload = await this.requestUrl<AzureAsyncOperation>(url, "GET", undefined, options);
      const state = payload.properties?.provisioningState ?? payload.status;
      if (state === "Succeeded" || state === "Failed" || state === "Canceled") {
        return state;
      }
      await sleep(intervalMs);
    }
    throw new Error(`Operation did not complete after ${maxAttempts} polls`);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
