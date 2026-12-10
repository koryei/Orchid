/**
 * Zero-dependency TypeScript SDK for the Azure Network ExpressRoute Gateway API
 * (`apisguru-apis-azure.com-network-expressroutegateway-2018-08-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const GATEWAYS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}";
const CONNECTIONS = `${GATEWAYS}/expressRouteConnections`;
const CONNECTION = `${CONNECTIONS}/{connectionName}`;

/** 100% of the operations defined in the ExpressRoute Gateway OpenAPI document. */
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
  { method: "DELETE", path: GATEWAYS, operationId: "ExpressRouteGateways_Delete" },
  { method: "GET", path: GATEWAYS, operationId: "ExpressRouteGateways_Get" },
  { method: "PUT", path: GATEWAYS, operationId: "ExpressRouteGateways_CreateOrUpdate" },
  { method: "GET", path: CONNECTIONS, operationId: "ExpressRouteConnections_List" },
  { method: "DELETE", path: CONNECTION, operationId: "ExpressRouteConnections_Delete" },
  { method: "GET", path: CONNECTION, operationId: "ExpressRouteConnections_Get" },
  { method: "PUT", path: CONNECTION, operationId: "ExpressRouteConnections_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Provisioning state of an ExpressRoute gateway or connection. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** Common Azure resource representation. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Reference to an ExpressRoute circuit peering. */
export interface ExpressRouteCircuitPeeringId {
  readonly id?: string;
}

/** Identifier of a Virtual Hub. */
export interface VirtualHubId {
  readonly id?: string;
}

/** Properties of the ExpressRouteConnection subresource. */
export interface ExpressRouteConnectionProperties {
  readonly authorizationKey?: string;
  readonly expressRouteCircuitPeering?: ExpressRouteCircuitPeeringId;
  readonly provisioningState?: ProvisioningState;
  readonly routingWeight?: number;
}

/** ExpressRouteConnection resource. */
export interface ExpressRouteConnection extends Resource {
  readonly name?: string;
  readonly properties?: ExpressRouteConnectionProperties;
}

/** ExpressRouteConnection list. */
export interface ExpressRouteConnectionList {
  readonly value?: readonly ExpressRouteConnection[];
}

/** Minimum and maximum number of scale units to deploy. */
export interface ExpressRouteGatewayPropertiesAutoScaleConfigurationBounds {
  readonly max?: number;
  readonly min?: number;
}

/** Configuration for auto scaling. */
export interface ExpressRouteGatewayPropertiesAutoScaleConfiguration {
  readonly bounds?: ExpressRouteGatewayPropertiesAutoScaleConfigurationBounds;
}

/** ExpressRoute gateway resource properties. */
export interface ExpressRouteGatewayProperties {
  readonly autoScaleConfiguration?: ExpressRouteGatewayPropertiesAutoScaleConfiguration;
  readonly expressRouteConnections?: readonly ExpressRouteConnection[];
  readonly provisioningState?: ProvisioningState;
  readonly virtualHub?: VirtualHubId;
}

/** ExpressRoute gateway resource. */
export interface ExpressRouteGateway extends Resource {
  readonly etag?: string;
  readonly properties?: ExpressRouteGatewayProperties;
}

/** List of ExpressRoute gateways. */
export interface ExpressRouteGatewayList {
  readonly value?: readonly ExpressRouteGateway[];
}

/** Constructor options for {@link ExpressRouteGatewayClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-08-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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
  readonly signal?: AbortSignal;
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
const DEFAULT_API_VERSION = "2018-08-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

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

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template
    .replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
      const key = rawKey.trim();
      const value = params[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeSegment(key, value);
    })
    .replace(/\/{2,}/g, "/");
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
 * Typed client for the Azure ExpressRoute Gateway management API.
 *
 * @example
 * const client = new ExpressRouteGatewayClient({ token: process.env.AZURE_TOKEN });
 * const gateways = await client.listBySubscription("sub-id");
 */
export class ExpressRouteGatewayClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteGateways`. */
  async listBySubscription(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteGatewayList> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteGateways", {
      subscriptionId,
    });
    return this.send<ExpressRouteGatewayList>("GET", path, { signal: options.signal });
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways`. */
  async listByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteGatewayList> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways",
      { subscriptionId, resourceGroupName }
    );
    return this.send<ExpressRouteGatewayList>("GET", path, { signal: options.signal });
  }

  /** `DELETE .../expressRouteGateways/{expressRouteGatewayName}`. */
  async deleteGateway(
    subscriptionId: string,
    resourceGroupName: string,
    expressRouteGatewayName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(GATEWAYS, { subscriptionId, resourceGroupName, expressRouteGatewayName });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET .../expressRouteGateways/{expressRouteGatewayName}`. */
  async getGateway(
    subscriptionId: string,
    resourceGroupName: string,
    expressRouteGatewayName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteGateway> {
    const path = fillPath(GATEWAYS, { subscriptionId, resourceGroupName, expressRouteGatewayName });
    return this.send<ExpressRouteGateway>("GET", path, { signal: options.signal });
  }

  /** `PUT .../expressRouteGateways/{expressRouteGatewayName}`. */
  async createOrUpdateGateway(
    subscriptionId: string,
    resourceGroupName: string,
    expressRouteGatewayName: string,
    body: ExpressRouteGateway,
    options: RequestOptions = {}
  ): Promise<ExpressRouteGateway> {
    const path = fillPath(GATEWAYS, { subscriptionId, resourceGroupName, expressRouteGatewayName });
    return this.send<ExpressRouteGateway>("PUT", path, { body, signal: options.signal });
  }

  /** `GET .../expressRouteGateways/{expressRouteGatewayName}/expressRouteConnections`. */
  async listConnections(
    subscriptionId: string,
    resourceGroupName: string,
    expressRouteGatewayName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteConnectionList> {
    const path = fillPath(CONNECTIONS, { subscriptionId, resourceGroupName, expressRouteGatewayName });
    return this.send<ExpressRouteConnectionList>("GET", path, { signal: options.signal });
  }

  /** `DELETE .../expressRouteConnections/{connectionName}`. */
  async deleteConnection(
    subscriptionId: string,
    resourceGroupName: string,
    expressRouteGatewayName: string,
    connectionName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(CONNECTION, {
      subscriptionId,
      resourceGroupName,
      expressRouteGatewayName,
      connectionName,
    });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET .../expressRouteConnections/{connectionName}`. */
  async getConnection(
    subscriptionId: string,
    resourceGroupName: string,
    expressRouteGatewayName: string,
    connectionName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteConnection> {
    const path = fillPath(CONNECTION, {
      subscriptionId,
      resourceGroupName,
      expressRouteGatewayName,
      connectionName,
    });
    return this.send<ExpressRouteConnection>("GET", path, { signal: options.signal });
  }

  /** `PUT .../expressRouteConnections/{connectionName}`. */
  async createOrUpdateConnection(
    subscriptionId: string,
    resourceGroupName: string,
    expressRouteGatewayName: string,
    connectionName: string,
    body: ExpressRouteConnection,
    options: RequestOptions = {}
  ): Promise<ExpressRouteConnection> {
    const path = fillPath(CONNECTION, {
      subscriptionId,
      resourceGroupName,
      expressRouteGatewayName,
      connectionName,
    });
    return this.send<ExpressRouteConnection>("PUT", path, { body, signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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

/** Convenience factory mirroring `new ExpressRouteGatewayClient(options)`. */
export function createClient(options: ClientOptions = {}): ExpressRouteGatewayClient {
  return new ExpressRouteGatewayClient(options);
}
