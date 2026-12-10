/**
 * Zero-dependency TypeScript SDK for the Azure ExpressRouteCrossConnection REST API
 * (`apisguru-apis-azure.com-network-expressroutecrossconnection-2019-08-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const CROSS_CONNECTIONS =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCrossConnections";
const RESOURCE_GROUP_CROSS_CONNECTIONS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections";
const CROSS_CONNECTION = `${RESOURCE_GROUP_CROSS_CONNECTIONS}/{crossConnectionName}`;
const PEERINGS = `${CROSS_CONNECTION}/peerings`;
const PEERING = `${PEERINGS}/{peeringName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: CROSS_CONNECTIONS, operationId: "ExpressRouteCrossConnections_List" },
  {
    method: "GET",
    path: RESOURCE_GROUP_CROSS_CONNECTIONS,
    operationId: "ExpressRouteCrossConnections_ListByResourceGroup",
  },
  { method: "GET", path: CROSS_CONNECTION, operationId: "ExpressRouteCrossConnections_Get" },
  { method: "PATCH", path: CROSS_CONNECTION, operationId: "ExpressRouteCrossConnections_UpdateTags" },
  { method: "PUT", path: CROSS_CONNECTION, operationId: "ExpressRouteCrossConnections_CreateOrUpdate" },
  { method: "GET", path: PEERINGS, operationId: "ExpressRouteCrossConnectionPeerings_List" },
  { method: "DELETE", path: PEERING, operationId: "ExpressRouteCrossConnectionPeerings_Delete" },
  { method: "GET", path: PEERING, operationId: "ExpressRouteCrossConnectionPeerings_Get" },
  { method: "PUT", path: PEERING, operationId: "ExpressRouteCrossConnectionPeerings_CreateOrUpdate" },
  {
    method: "POST",
    path: `${PEERING}/arpTables/{devicePath}`,
    operationId: "ExpressRouteCrossConnections_ListArpTable",
  },
  {
    method: "POST",
    path: `${PEERING}/routeTables/{devicePath}`,
    operationId: "ExpressRouteCrossConnections_ListRoutesTable",
  },
  {
    method: "POST",
    path: `${PEERING}/routeTablesSummary/{devicePath}`,
    operationId: "ExpressRouteCrossConnections_ListRoutesTableSummary",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Resource tags. */
export type Tags = Record<string, string>;

/** Common Azure resource envelope. */
export interface AzureResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly etag?: string;
  readonly tags?: Tags;
}

/** Reference to an express route circuit. */
export interface ExpressRouteCircuitReference {
  readonly id?: string;
}

/** Specifies the peering configuration. */
export interface ExpressRouteCircuitPeeringConfig {
  readonly advertisedPublicPrefixes?: readonly string[];
  readonly advertisedCommunities?: readonly string[];
  readonly advertisedPublicPrefixesState?: string;
  readonly customerASN?: number;
  readonly legacyMode?: number;
  readonly routingRegistryName?: string;
}

/** IPv6 peering configuration block. */
export interface Ipv6PeeringConfig {
  readonly primaryPeerAddressPrefix?: string;
  readonly secondaryPeerAddressPrefix?: string;
  readonly state?: string;
  readonly microsoftPeeringConfig?: ExpressRouteCircuitPeeringConfig;
  readonly routeFilter?: ExpressRouteCircuitReference;
}

/** Properties of an express route cross connection peering. */
export interface ExpressRouteCrossConnectionPeeringProperties {
  readonly azureASN?: number;
  readonly gatewayManagerEtag?: string;
  readonly ipv6PeeringConfig?: Ipv6PeeringConfig;
  readonly lastModifiedBy?: string;
  readonly microsoftPeeringConfig?: ExpressRouteCircuitPeeringConfig;
  readonly peerASN?: number;
  readonly peeringType?: string;
  readonly primaryAzurePort?: string;
  readonly primaryPeerAddressPrefix?: string;
  readonly provisioningState?: string;
  readonly secondaryAzurePort?: string;
  readonly secondaryPeerAddressPrefix?: string;
  readonly sharedKey?: string;
  readonly state?: string;
  readonly vlanId?: number;
}

/** Peering in an ExpressRoute Cross Connection resource. */
export interface ExpressRouteCrossConnectionPeering extends AzureResource {
  readonly properties?: ExpressRouteCrossConnectionPeeringProperties;
}

/** Response for the ListPeering API service call. */
export interface ExpressRouteCrossConnectionPeeringList {
  readonly value?: readonly ExpressRouteCrossConnectionPeering[];
  readonly nextLink?: string;
}

/** Properties of an ExpressRouteCrossConnection. */
export interface ExpressRouteCrossConnectionProperties {
  readonly bandwidthInMbps?: number;
  readonly expressRouteCircuit?: ExpressRouteCircuitReference;
  readonly peeringLocation?: string;
  readonly peerings?: readonly ExpressRouteCrossConnectionPeering[];
  readonly primaryAzurePort?: string;
  readonly provisioningState?: string;
  readonly sTag?: number;
  readonly secondaryAzurePort?: string;
  readonly serviceProviderNotes?: string;
  readonly serviceProviderProvisioningState?: string;
}

/** ExpressRouteCrossConnection resource. */
export interface ExpressRouteCrossConnection extends AzureResource {
  readonly properties?: ExpressRouteCrossConnectionProperties;
}

/** Response for the ListExpressRouteCrossConnection API service call. */
export interface ExpressRouteCrossConnectionListResult {
  readonly value?: readonly ExpressRouteCrossConnection[];
  readonly nextLink?: string;
}

/** One entry of the advertised ARP table. */
export interface ExpressRouteCircuitArpTable {
  readonly age?: number;
  readonly interface?: string;
  readonly ipAddress?: string;
  readonly macAddress?: string;
}

/** Response for the ListArpTable API service call. */
export interface ExpressRouteCircuitsArpTableListResult {
  readonly value?: readonly ExpressRouteCircuitArpTable[];
  readonly nextLink?: string;
}

/** One entry of the advertised routes table. */
export interface ExpressRouteCircuitRoutesTable {
  readonly network?: string;
  readonly nextHop?: string;
  readonly locPrf?: string;
  readonly weight?: number;
  readonly path?: string;
}

/** Response for the ListRoutesTable API service call. */
export interface ExpressRouteCircuitsRoutesTableListResult {
  readonly value?: readonly ExpressRouteCircuitRoutesTable[];
  readonly nextLink?: string;
}

/** Routes table summary entry. */
export interface ExpressRouteCrossConnectionRoutesTableSummary {
  readonly neighbor?: string;
  readonly asn?: number;
  readonly upDown?: string;
  readonly stateOrPrefixesReceived?: string;
}

/** Response for the ListRoutesTableSummary API service call. */
export interface ExpressRouteCrossConnectionsRoutesTableSummaryListResult {
  readonly value?: readonly ExpressRouteCrossConnectionRoutesTableSummary[];
  readonly nextLink?: string;
}

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: Tags;
}

/** Scope of an operation addressed by subscription only. */
export interface SubscriptionScope {
  readonly subscriptionId: string;
}

/** Scope of an operation addressed by resource group. */
export interface ResourceGroupScope extends SubscriptionScope {
  readonly resourceGroupName: string;
}

/** Scope of an operation addressed by cross connection. */
export interface CrossConnectionScope extends ResourceGroupScope {
  readonly crossConnectionName: string;
}

/** Scope of an operation addressed by peering. */
export interface PeeringScope extends CrossConnectionScope {
  readonly peeringName: string;
}

/** Scope of an operation addressed by device path. */
export interface DeviceScope extends PeeringScope {
  readonly devicePath: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to the document version. */
  apiVersion?: string;
  /** Microsoft Azure subscription credentials used when a scope omits them. */
  subscriptionId?: string;
  /** Bearer token (or `Bearer <token>`) sent as `Authorization`. */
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
const DEFAULT_API_VERSION = "2019-08-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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
 * Typed client for the ExpressRouteCrossConnection REST API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token, subscriptionId: "subid" });
 * const all = await client.listExpressRouteCrossConnections({ subscriptionId: "subid" });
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

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const baseUrl = new URL(base);
    if (baseUrl.protocol !== "https:" && baseUrl.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${baseUrl.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = baseUrl.pathname.replace(/\/+$/, "");
    const url = new URL(`${baseUrl.origin}${basePath}${resolved}`);
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCrossConnections`. */
  listExpressRouteCrossConnections(
    scope: SubscriptionScope,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnectionListResult> {
    return this.request<ExpressRouteCrossConnectionListResult>(
      "GET",
      CROSS_CONNECTIONS,
      this.scope(scope),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections`. */
  listByResourceGroup(
    scope: ResourceGroupScope,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnectionListResult> {
    return this.request<ExpressRouteCrossConnectionListResult>(
      "GET",
      RESOURCE_GROUP_CROSS_CONNECTIONS,
      this.scope(scope),
      undefined,
      options
    );
  }

  /** `GET .../expressRouteCrossConnections/{crossConnectionName}`. */
  getExpressRouteCrossConnection(
    scope: CrossConnectionScope,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnection> {
    return this.request<ExpressRouteCrossConnection>("GET", CROSS_CONNECTION, this.scope(scope), undefined, options);
  }

  /** `PATCH .../expressRouteCrossConnections/{crossConnectionName}`. */
  updateTags(
    scope: CrossConnectionScope,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnection> {
    return this.request<ExpressRouteCrossConnection>("PATCH", CROSS_CONNECTION, this.scope(scope), body, options);
  }

  /** `PUT .../expressRouteCrossConnections/{crossConnectionName}`. */
  createOrUpdate(
    scope: CrossConnectionScope,
    body: ExpressRouteCrossConnection,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnection> {
    return this.request<ExpressRouteCrossConnection>("PUT", CROSS_CONNECTION, this.scope(scope), body, options);
  }

  /** `GET .../expressRouteCrossConnections/{crossConnectionName}/peerings`. */
  listPeerings(
    scope: CrossConnectionScope,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnectionPeeringList> {
    return this.request<ExpressRouteCrossConnectionPeeringList>(
      "GET",
      PEERINGS,
      this.scope(scope),
      undefined,
      options
    );
  }

  /** `GET .../peerings/{peeringName}`. */
  getPeering(scope: PeeringScope, options: RequestOptions = {}): Promise<ExpressRouteCrossConnectionPeering> {
    return this.request<ExpressRouteCrossConnectionPeering>("GET", PEERING, this.scope(scope), undefined, options);
  }

  /** `PUT .../peerings/{peeringName}`. */
  createOrUpdatePeering(
    scope: PeeringScope,
    body: ExpressRouteCrossConnectionPeering,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnectionPeering> {
    return this.request<ExpressRouteCrossConnectionPeering>("PUT", PEERING, this.scope(scope), body, options);
  }

  /** `DELETE .../peerings/{peeringName}`. */
  async deletePeering(scope: PeeringScope, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", PEERING, this.scope(scope), undefined, options);
  }

  /** `POST .../peerings/{peeringName}/arpTables/{devicePath}`. */
  listArpTable(scope: DeviceScope, options: RequestOptions = {}): Promise<ExpressRouteCircuitsArpTableListResult> {
    return this.request<ExpressRouteCircuitsArpTableListResult>(
      "POST",
      `${PEERING}/arpTables/{devicePath}`,
      this.scope(scope),
      undefined,
      options
    );
  }

  /** `POST .../peerings/{peeringName}/routeTables/{devicePath}`. */
  listRoutesTable(scope: DeviceScope, options: RequestOptions = {}): Promise<ExpressRouteCircuitsRoutesTableListResult> {
    return this.request<ExpressRouteCircuitsRoutesTableListResult>(
      "POST",
      `${PEERING}/routeTables/{devicePath}`,
      this.scope(scope),
      undefined,
      options
    );
  }

  /** `POST .../peerings/{peeringName}/routeTablesSummary/{devicePath}`. */
  listRoutesTableSummary(
    scope: DeviceScope,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnectionsRoutesTableSummaryListResult> {
    return this.request<ExpressRouteCrossConnectionsRoutesTableSummaryListResult>(
      "POST",
      `${PEERING}/routeTablesSummary/{devicePath}`,
      this.scope(scope),
      undefined,
      options
    );
  }

  private scope(input: {
    readonly subscriptionId?: string;
    readonly resourceGroupName?: string;
    readonly crossConnectionName?: string;
    readonly peeringName?: string;
    readonly devicePath?: string;
  }): Record<string, PathValue> {
    const subscriptionId = input.subscriptionId ?? this.subscriptionId;
    if (subscriptionId === undefined || subscriptionId === "") {
      throw new Error("subscriptionId is required");
    }
    const out: Record<string, PathValue> = { subscriptionId };
    if (input.resourceGroupName !== undefined) {
      out.resourceGroupName = input.resourceGroupName;
    }
    if (input.crossConnectionName !== undefined) {
      out.crossConnectionName = input.crossConnectionName;
    }
    if (input.peeringName !== undefined) {
      out.peeringName = input.peeringName;
    }
    if (input.devicePath !== undefined) {
      out.devicePath = input.devicePath;
    }
    return out;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, { "api-version": this.apiVersion });
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        if (this.accessToken !== undefined && this.accessToken !== "") {
          const token = this.accessToken.startsWith("Bearer ") ? this.accessToken : `Bearer ${this.accessToken}`;
          headers.set("Authorization", sanitizeHeaderValue(token));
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
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
