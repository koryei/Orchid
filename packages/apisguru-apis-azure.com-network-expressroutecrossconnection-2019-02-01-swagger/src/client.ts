/**
 * Zero-dependency TypeScript SDK for the Azure ExpressRouteCrossConnection API
 * (`apisguru-apis-azure.com-network-expressroutecrossconnection-2019-02-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the ExpressRouteCrossConnection OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCrossConnections",
    operationId: "ExpressRouteCrossConnections_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections",
    operationId: "ExpressRouteCrossConnections_ListByResourceGroup",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}",
    operationId: "ExpressRouteCrossConnections_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}",
    operationId: "ExpressRouteCrossConnections_UpdateTags",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}",
    operationId: "ExpressRouteCrossConnections_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings",
    operationId: "ExpressRouteCrossConnectionPeerings_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}",
    operationId: "ExpressRouteCrossConnectionPeerings_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}",
    operationId: "ExpressRouteCrossConnectionPeerings_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}",
    operationId: "ExpressRouteCrossConnectionPeerings_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}/arpTables/{devicePath}",
    operationId: "ExpressRouteCrossConnections_ListArpTable",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}/routeTables/{devicePath}",
    operationId: "ExpressRouteCrossConnections_ListRoutesTable",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}/routeTablesSummary/{devicePath}",
    operationId: "ExpressRouteCrossConnections_ListRoutesTableSummary",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Tags object accepted by the PATCH operation. */
export interface TagsObject {
  readonly tags?: Readonly<Record<string, string>>;
}

/** Reference to an ExpressRoute circuit. */
export interface ExpressRouteCircuitReference {
  readonly id?: string;
}

/** A peering in an ExpressRoute cross connection. */
export interface ExpressRouteCrossConnectionPeering {
  readonly id?: string;
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** An ExpressRoute cross connection resource. */
export interface ExpressRouteCrossConnection {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
  readonly etag?: string;
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** List of ExpressRoute cross connections. */
export interface ExpressRouteCrossConnectionListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCrossConnection[];
}

/** List of peerings of an ExpressRoute cross connection. */
export interface ExpressRouteCrossConnectionPeeringList {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCrossConnectionPeering[];
}

/** One ARP table entry. */
export interface ExpressRouteCircuitArpTable {
  readonly age?: number;
  readonly interface?: string;
  readonly ipAddress?: string;
  readonly macAddress?: string;
}

/** ARP table response. */
export interface ExpressRouteCircuitsArpTableListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitArpTable[];
}

/** One routes table entry. */
export interface ExpressRouteCircuitRoutesTable {
  readonly network?: string;
  readonly nextHop?: string;
  readonly locPrf?: string;
  readonly weight?: number;
  readonly path?: string;
}

/** Routes table response. */
export interface ExpressRouteCircuitsRoutesTableListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitRoutesTable[];
}

/** One routes table summary entry. */
export interface ExpressRouteCrossConnectionRoutesTableSummary {
  readonly neighbor?: string;
  readonly asn?: number;
  readonly upDown?: string;
  readonly stateOrPrefixesReceived?: string;
}

/** Routes table summary response. */
export interface ExpressRouteCrossConnectionsRoutesTableSummaryListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCrossConnectionRoutesTableSummary[];
}

/** Accepted (202) response of an asynchronous Azure operation. */
export interface LongRunningOperationResult {
  readonly status: number;
  readonly location?: string;
  readonly retryAfter?: string;
}

/** Constructor options for {@link ExpressRouteCrossConnectionClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2019-02-01`. */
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
const DEFAULT_API_VERSION = "2019-02-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

/** Path template parameters for every operation. */
export interface ResourceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly crossConnectionName: string;
}

/** Path template parameters for peering operations. */
export interface PeeringParams extends ResourceParams {
  readonly peeringName: string;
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

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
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
 * Typed client for the Azure ExpressRouteCrossConnection management API.
 *
 * @example
 * const client = new ExpressRouteCrossConnectionClient({ token: process.env.AZURE_TOKEN });
 * const connections = await client.list("subid");
 */
export class ExpressRouteCrossConnectionClient {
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCrossConnections`. */
  async list(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnectionListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCrossConnections",
      { subscriptionId }
    );
    return this.send<ExpressRouteCrossConnectionListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections`. */
  async listByResourceGroup(
    resourceGroupName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnectionListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections",
      { subscriptionId, resourceGroupName }
    );
    return this.send<ExpressRouteCrossConnectionListResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../expressRouteCrossConnections/{crossConnectionName}`. */
  async get(
    params: ResourceParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnection> {
    return this.send<ExpressRouteCrossConnection>(
      "GET",
      fillPath(CROSS_CONNECTION_PATH, { ...params }),
      { signal: options.signal }
    );
  }

  /** `PATCH .../expressRouteCrossConnections/{crossConnectionName}` - updates tags. */
  async updateTags(
    params: ResourceParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnection> {
    return this.send<ExpressRouteCrossConnection>(
      "PATCH",
      fillPath(CROSS_CONNECTION_PATH, { ...params }),
      { body, signal: options.signal }
    );
  }

  /** `PUT .../expressRouteCrossConnections/{crossConnectionName}`. */
  async createOrUpdate(
    params: ResourceParams,
    body: ExpressRouteCrossConnection,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnection> {
    return this.send<ExpressRouteCrossConnection>(
      "PUT",
      fillPath(CROSS_CONNECTION_PATH, { ...params }),
      { body, signal: options.signal }
    );
  }

  /** `GET .../expressRouteCrossConnections/{crossConnectionName}/peerings`. */
  async listPeerings(
    params: ResourceParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnectionPeeringList> {
    return this.send<ExpressRouteCrossConnectionPeeringList>(
      "GET",
      fillPath(`${CROSS_CONNECTION_PATH}/peerings`, { ...params }),
      { signal: options.signal }
    );
  }

  /** `GET .../expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}`. */
  async getPeering(
    params: PeeringParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnectionPeering> {
    return this.send<ExpressRouteCrossConnectionPeering>(
      "GET",
      fillPath(PEERING_PATH, { ...params }),
      { signal: options.signal }
    );
  }

  /** `PUT .../expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}`. */
  async createOrUpdatePeering(
    params: PeeringParams,
    body: ExpressRouteCrossConnectionPeering,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnectionPeering> {
    return this.send<ExpressRouteCrossConnectionPeering>(
      "PUT",
      fillPath(PEERING_PATH, { ...params }),
      { body, signal: options.signal }
    );
  }

  /** `DELETE .../expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}`. */
  async deletePeering(params: PeeringParams, options: RequestOptions = {}): Promise<void> {
    await this.sendRaw("DELETE", fillPath(PEERING_PATH, { ...params }), { signal: options.signal });
  }

  /** `POST .../peerings/{peeringName}/arpTables/{devicePath}`. */
  async listArpTable(
    params: PeeringParams,
    devicePath: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitsArpTableListResult | LongRunningOperationResult> {
    return this.longRunning(
      fillPath(`${PEERING_PATH}/arpTables/{devicePath}`, { ...params, devicePath }),
      options
    );
  }

  /** `POST .../peerings/{peeringName}/routeTables/{devicePath}`. */
  async listRoutesTable(
    params: PeeringParams,
    devicePath: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitsRoutesTableListResult | LongRunningOperationResult> {
    return this.longRunning(
      fillPath(`${PEERING_PATH}/routeTables/{devicePath}`, { ...params, devicePath }),
      options
    );
  }

  /** `POST .../peerings/{peeringName}/routeTablesSummary/{devicePath}`. */
  async listRoutesTableSummary(
    params: PeeringParams,
    devicePath: string,
    options: RequestOptions = {}
  ): Promise<
    ExpressRouteCrossConnectionsRoutesTableSummaryListResult | LongRunningOperationResult
  > {
    return this.longRunning(
      fillPath(`${PEERING_PATH}/routeTablesSummary/{devicePath}`, { ...params, devicePath }),
      options
    );
  }

  private async longRunning<T>(
    path: string,
    options: RequestOptions
  ): Promise<T | LongRunningOperationResult> {
    const result = await this.sendRaw("POST", path, { signal: options.signal });
    if (result.status === 202) {
      const location = result.headers.get("Location");
      const retryAfter = result.headers.get("Retry-After");
      return {
        status: result.status,
        ...(location === null ? {} : { location }),
        ...(retryAfter === null ? {} : { retryAfter }),
      };
    }
    return result.data as T;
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

const CROSS_CONNECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}";
const PEERING_PATH = `${CROSS_CONNECTION_PATH}/peerings/{peeringName}`;

/** Convenience factory mirroring `new ExpressRouteCrossConnectionClient(options)`. */
export function createClient(options: ClientOptions = {}): ExpressRouteCrossConnectionClient {
  return new ExpressRouteCrossConnectionClient(options);
}
