/**
 * Zero-dependency TypeScript SDK for the Azure Network ExpressRoute Gateway API
 * (`Microsoft.Network/expressRouteGateways`, api-version 2019-08-01).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the ExpressRoute gateway OpenAPI document. */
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

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Provisioning state of an ExpressRoute gateway or connection. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** Identifier of an ExpressRoute circuit peering. */
export interface ExpressRouteCircuitPeeringId {
  readonly id?: string;
}

/** Identifier of the virtual hub hosting the gateway. */
export interface VirtualHubId {
  readonly id?: string;
}

/** Properties of an ExpressRoute connection subresource. */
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

/** ExpressRouteConnection list envelope. */
export interface ExpressRouteConnectionList {
  readonly value?: readonly ExpressRouteConnection[];
}

/** Auto-scale configuration of a gateway. */
export interface ExpressRouteGatewayPropertiesAutoScaleConfiguration {
  readonly bounds?: {
    readonly min?: number;
    readonly max?: number;
  };
}

/** ExpressRoute gateway resource properties. */
export interface ExpressRouteGatewayProperties {
  readonly autoScaleConfiguration?: ExpressRouteGatewayPropertiesAutoScaleConfiguration;
  readonly expressRouteConnections?: readonly ExpressRouteConnection[];
  readonly provisioningState?: ProvisioningState;
  readonly virtualHub: VirtualHubId;
}

/** ExpressRoute gateway resource. */
export interface ExpressRouteGateway {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly etag?: string;
  readonly properties?: ExpressRouteGatewayProperties;
}

/** ExpressRoute gateway list envelope. */
export interface ExpressRouteGatewayList {
  readonly value?: readonly ExpressRouteGateway[];
}

/** Constructor options for {@link ExpressRouteGatewayClient}. */
export interface ClientOptions {
  /** Management endpoint, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Static OAuth2 bearer token (Azure AD `user_impersonation` scope). */
  accessToken?: string;
  /** Async bearer-token provider, called before every request. */
  getAccessToken?: () => Promise<string | undefined> | string | undefined;
  /** ARM api-version, defaults to `2019-08-01`. */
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-08-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const GATEWAYS_ROOT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Typed client for the Azure Network ExpressRoute Gateway management API.
 *
 * @example
 * const client = new ExpressRouteGatewayClient({ getAccessToken: () => getToken() });
 * const gateways = await client.expressRouteGatewaysListBySubscription("subid");
 */
export class ExpressRouteGatewayClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly tokenProvider: (() => Promise<string | undefined> | string | undefined) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.tokenProvider = options.getAccessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteGateways` */
  async expressRouteGatewaysListBySubscription(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteGatewayList> {
    return this.request<ExpressRouteGatewayList>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteGateways",
      { subscriptionId },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways` */
  async expressRouteGatewaysListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteGatewayList> {
    return this.request<ExpressRouteGatewayList>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways",
      { subscriptionId, resourceGroupName },
      undefined,
      options
    );
  }

  /** `DELETE .../expressRouteGateways/{expressRouteGatewayName}` */
  async expressRouteGatewaysDelete(
    subscriptionId: string,
    resourceGroupName: string,
    expressRouteGatewayName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      GATEWAYS_ROOT,
      { subscriptionId, resourceGroupName, expressRouteGatewayName },
      undefined,
      options
    );
  }

  /** `GET .../expressRouteGateways/{expressRouteGatewayName}` */
  async expressRouteGatewaysGet(
    subscriptionId: string,
    resourceGroupName: string,
    expressRouteGatewayName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteGateway> {
    return this.request<ExpressRouteGateway>(
      "GET",
      GATEWAYS_ROOT,
      { subscriptionId, resourceGroupName, expressRouteGatewayName },
      undefined,
      options
    );
  }

  /** `PUT .../expressRouteGateways/{expressRouteGatewayName}` */
  async expressRouteGatewaysCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    expressRouteGatewayName: string,
    body: ExpressRouteGateway,
    options: RequestOptions = {}
  ): Promise<ExpressRouteGateway> {
    if (!body.properties?.virtualHub) {
      throw new Error("ExpressRouteGateway requires properties.virtualHub");
    }
    return this.request<ExpressRouteGateway>(
      "PUT",
      GATEWAYS_ROOT,
      { subscriptionId, resourceGroupName, expressRouteGatewayName },
      body,
      options
    );
  }

  /** `GET .../expressRouteGateways/{expressRouteGatewayName}/expressRouteConnections` */
  async expressRouteConnectionsList(
    subscriptionId: string,
    resourceGroupName: string,
    expressRouteGatewayName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteConnectionList> {
    return this.request<ExpressRouteConnectionList>(
      "GET",
      `${GATEWAYS_ROOT}/expressRouteConnections`,
      { subscriptionId, resourceGroupName, expressRouteGatewayName },
      undefined,
      options
    );
  }

  /** `DELETE .../expressRouteConnections/{connectionName}` */
  async expressRouteConnectionsDelete(
    subscriptionId: string,
    resourceGroupName: string,
    expressRouteGatewayName: string,
    connectionName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      `${GATEWAYS_ROOT}/expressRouteConnections/{connectionName}`,
      { subscriptionId, resourceGroupName, expressRouteGatewayName, connectionName },
      undefined,
      options
    );
  }

  /** `GET .../expressRouteConnections/{connectionName}` */
  async expressRouteConnectionsGet(
    subscriptionId: string,
    resourceGroupName: string,
    expressRouteGatewayName: string,
    connectionName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteConnection> {
    return this.request<ExpressRouteConnection>(
      "GET",
      `${GATEWAYS_ROOT}/expressRouteConnections/{connectionName}`,
      { subscriptionId, resourceGroupName, expressRouteGatewayName, connectionName },
      undefined,
      options
    );
  }

  /** `PUT .../expressRouteConnections/{connectionName}` */
  async expressRouteConnectionsCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    expressRouteGatewayName: string,
    connectionName: string,
    body: ExpressRouteConnection,
    options: RequestOptions = {}
  ): Promise<ExpressRouteConnection> {
    if (body.name.length === 0) {
      throw new Error("ExpressRouteConnection requires a name");
    }
    if (!body.properties?.expressRouteCircuitPeering) {
      throw new Error("ExpressRouteConnection requires properties.expressRouteCircuitPeering");
    }
    return this.request<ExpressRouteConnection>(
      "PUT",
      `${GATEWAYS_ROOT}/expressRouteConnections/{connectionName}`,
      { subscriptionId, resourceGroupName, expressRouteGatewayName, connectionName },
      body,
      options
    );
  }

  private async resolveToken(): Promise<string | undefined> {
    if (this.tokenProvider) {
      const token = await this.tokenProvider();
      return token ?? this.accessToken;
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams);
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
        const token = await this.resolveToken();
        if (token !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch (error) {
            if (response.ok) {
              throw new ApiError("Malformed JSON response", response.status, text);
            }
            parsed = text;
          }
        }

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError && !RETRYABLE_STATUS.has(error.status)) {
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

/** Convenience factory mirroring `new ExpressRouteGatewayClient(options)`. */
export function createClient(options: ClientOptions = {}): ExpressRouteGatewayClient {
  return new ExpressRouteGatewayClient(options);
}
