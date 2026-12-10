/**
 * Zero-dependency TypeScript SDK for the Azure ExpressRoute Cross Connection
 * Resource Provider
 * (`apisguru-apis-azure.com-network-expressroutecrossconnection-2018-04-01-swagger`).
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

/** Tags object used by PATCH operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Reference to the ExpressRoute circuit attached to a cross connection. */
export interface ExpressRouteCircuitReference {
  /** Corresponding Express Route Circuit Id. */
  readonly id?: string;
}

/** Microsoft peering configuration block. */
export interface ExpressRouteCircuitPeeringConfig {
  readonly advertisedCommunities?: readonly string[];
  readonly advertisedPublicPrefixes?: readonly string[];
  readonly advertisedPublicPrefixesState?: "NotConfigured" | "Configuring" | "Configured" | "ValidationNeeded";
  readonly customerASN?: number;
  readonly legacyMode?: number;
  readonly routingRegistryName?: string;
}

/** IPv6 peering configuration block. */
export interface Ipv6PeeringConfig {
  readonly microsoftPeeringConfig?: ExpressRouteCircuitPeeringConfig;
  readonly primaryPeerAddressPrefix?: string;
  readonly routeFilter?: Record<string, unknown>;
  readonly secondaryPeerAddressPrefix?: string;
  readonly state?: "Disabled" | "Enabled";
}

/** Peering in an ExpressRoute Cross Connection resource. */
export interface ExpressRouteCrossConnectionPeeringProperties {
  readonly azureASN?: number;
  readonly gatewayManagerEtag?: string;
  readonly ipv6PeeringConfig?: Ipv6PeeringConfig;
  readonly lastModifiedBy?: string;
  readonly microsoftPeeringConfig?: ExpressRouteCircuitPeeringConfig;
  readonly peerASN?: number;
  readonly peeringType?: "AzurePublicPeering" | "AzurePrivatePeering" | "MicrosoftPeering";
  readonly primaryAzurePort?: string;
  readonly primaryPeerAddressPrefix?: string;
  readonly provisioningState?: string;
  readonly secondaryAzurePort?: string;
  readonly secondaryPeerAddressPrefix?: string;
  readonly sharedKey?: string;
  readonly state?: "Disabled" | "Enabled";
  readonly vlanId?: number;
}

/** Peering in an ExpressRoute Cross Connection resource. */
export interface ExpressRouteCrossConnectionPeering {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: ExpressRouteCrossConnectionPeeringProperties;
}

/** Response for ListPeering API service call. */
export interface ExpressRouteCrossConnectionPeeringList {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCrossConnectionPeering[];
}

/** Properties of ExpressRouteCrossConnection. */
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
  readonly serviceProviderProvisioningState?: "NotProvisioned" | "Provisioning" | "Provisioned" | "Deprovisioning";
}

/** ExpressRouteCrossConnection resource. */
export interface ExpressRouteCrossConnection {
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: ExpressRouteCrossConnectionProperties;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Response for ListExpressRouteCrossConnection API service call. */
export interface ExpressRouteCrossConnectionListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCrossConnection[];
}

/** One ARP table entry. */
export interface ExpressRouteCircuitArpTable {
  readonly age?: number;
  readonly interface?: string;
  readonly ipAddress?: string;
  readonly macAddress?: string;
}

/** Response for ListArpTable associated with the Express Route Circuits API. */
export interface ExpressRouteCircuitsArpTableListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitArpTable[];
}

/** One routes table entry. */
export interface ExpressRouteCircuitRoutesTable {
  readonly locPrf?: string;
  readonly network?: string;
  readonly nextHop?: string;
  readonly path?: string;
  readonly weight?: number;
}

/** Response for ListRoutesTable associated with the Express Route Circuits API. */
export interface ExpressRouteCircuitsRoutesTableListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitRoutesTable[];
}

/** The routes table summary associated with the ExpressRouteCircuit. */
export interface ExpressRouteCrossConnectionRoutesTableSummary {
  readonly asn?: number;
  readonly neighbor?: string;
  readonly stateOrPrefixesReceived?: string;
  readonly upDown?: string;
}

/** Response for ListRoutesTable associated with the Express Route Cross Connections. */
export interface ExpressRouteCrossConnectionsRoutesTableSummaryListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCrossConnectionRoutesTableSummary[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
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
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Options accepted by subscription-scoped list operations. */
export interface SubscriptionListParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by resource-group-scoped list operations. */
export interface ResourceGroupListParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Options accepted by cross connection resource operations. */
export interface CrossConnectionParams {
  subscriptionId: string;
  resourceGroupName: string;
  crossConnectionName: string;
  apiVersion?: string;
}

/** Options accepted by peering collection operations. */
export interface PeeringListParams extends CrossConnectionParams {}

/** Options accepted by single peering operations. */
export interface PeeringParams extends CrossConnectionParams {
  peeringName: string;
}

/** Options accepted by the ARP/routes table diagnostics operations. */
export interface PeeringTableParams extends PeeringParams {
  devicePath: string;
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
const DEFAULT_API_VERSION = "2018-04-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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
 * Typed client for the Azure ExpressRoute Cross Connection Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const connections = await client.expressRouteCrossConnectionsList({ subscriptionId: "sub" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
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
  async expressRouteCrossConnectionsList(
    params: SubscriptionListParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnectionListResult> {
    return this.request<ExpressRouteCrossConnectionListResult>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
        "/providers/Microsoft.Network/expressRouteCrossConnections",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections`. */
  async expressRouteCrossConnectionsListByResourceGroup(
    params: ResourceGroupListParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnectionListResult> {
    return this.request<ExpressRouteCrossConnectionListResult>(
      "GET",
      this.collectionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../expressRouteCrossConnections/{crossConnectionName}`. */
  async expressRouteCrossConnectionsGet(
    params: CrossConnectionParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnection> {
    return this.request<ExpressRouteCrossConnection>(
      "GET",
      this.resourcePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH .../expressRouteCrossConnections/{crossConnectionName}`. */
  async expressRouteCrossConnectionsUpdateTags(
    params: CrossConnectionParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnection> {
    return this.request<ExpressRouteCrossConnection>(
      "PATCH",
      this.resourcePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PUT .../expressRouteCrossConnections/{crossConnectionName}`. */
  async expressRouteCrossConnectionsCreateOrUpdate(
    params: CrossConnectionParams,
    body: ExpressRouteCrossConnection,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnection> {
    return this.request<ExpressRouteCrossConnection>(
      "PUT",
      this.resourcePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `GET .../expressRouteCrossConnections/{crossConnectionName}/peerings`. */
  async expressRouteCrossConnectionPeeringsList(
    params: PeeringListParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnectionPeeringList> {
    return this.request<ExpressRouteCrossConnectionPeeringList>(
      "GET",
      `${this.resourcePath(params)}/peerings`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../peerings/{peeringName}`. */
  async expressRouteCrossConnectionPeeringsDelete(
    params: PeeringParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.peeringPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../peerings/{peeringName}`. */
  async expressRouteCrossConnectionPeeringsGet(
    params: PeeringParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnectionPeering> {
    return this.request<ExpressRouteCrossConnectionPeering>(
      "GET",
      this.peeringPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../peerings/{peeringName}`. */
  async expressRouteCrossConnectionPeeringsCreateOrUpdate(
    params: PeeringParams,
    body: ExpressRouteCrossConnectionPeering,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnectionPeering> {
    return this.request<ExpressRouteCrossConnectionPeering>(
      "PUT",
      this.peeringPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `POST .../peerings/{peeringName}/arpTables/{devicePath}`. */
  async expressRouteCrossConnectionsListArpTable(
    params: PeeringTableParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitsArpTableListResult> {
    return this.request<ExpressRouteCircuitsArpTableListResult>(
      "POST",
      `${this.peeringPath(params)}/arpTables/${encodeSegment(params.devicePath, "devicePath")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../peerings/{peeringName}/routeTables/{devicePath}`. */
  async expressRouteCrossConnectionsListRoutesTable(
    params: PeeringTableParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitsRoutesTableListResult> {
    return this.request<ExpressRouteCircuitsRoutesTableListResult>(
      "POST",
      `${this.peeringPath(params)}/routeTables/${encodeSegment(params.devicePath, "devicePath")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../peerings/{peeringName}/routeTablesSummary/{devicePath}`. */
  async expressRouteCrossConnectionsListRoutesTableSummary(
    params: PeeringTableParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnectionsRoutesTableSummaryListResult> {
    return this.request<ExpressRouteCrossConnectionsRoutesTableSummaryListResult>(
      "POST",
      `${this.peeringPath(params)}/routeTablesSummary/${encodeSegment(params.devicePath, "devicePath")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private collectionPath(params: ResourceGroupListParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Network/expressRouteCrossConnections"
    );
  }

  private resourcePath(params: CrossConnectionParams): string {
    return `${this.collectionPath(params)}/${encodeSegment(params.crossConnectionName, "crossConnectionName")}`;
  }

  private peeringPath(params: PeeringParams): string {
    return `${this.resourcePath(params)}/peerings/${encodeSegment(params.peeringName, "peeringName")}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
