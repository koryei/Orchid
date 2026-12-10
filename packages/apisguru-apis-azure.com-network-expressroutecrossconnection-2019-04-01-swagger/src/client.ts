/**
 * Zero-dependency TypeScript SDK for the Azure ExpressRouteCrossConnection
 * Resource Provider (`apisguru-apis-azure.com-network-expressroutecrossconnection-2019-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const CROSS_CONNECTIONS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCrossConnections";
const CROSS_CONNECTIONS_GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections";
const CROSS_CONNECTION_PATH = `${CROSS_CONNECTIONS_GROUP_PATH}/{crossConnectionName}`;
const PEERINGS_PATH = `${CROSS_CONNECTION_PATH}/peerings`;
const PEERING_PATH = `${PEERINGS_PATH}/{peeringName}`;
const ARP_TABLE_PATH = `${PEERING_PATH}/arpTables/{devicePath}`;
const ROUTE_TABLE_PATH = `${PEERING_PATH}/routeTables/{devicePath}`;
const ROUTE_TABLE_SUMMARY_PATH = `${PEERING_PATH}/routeTablesSummary/{devicePath}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: CROSS_CONNECTIONS_PATH, operationId: "ExpressRouteCrossConnections_List" },
  { method: "GET", path: CROSS_CONNECTIONS_GROUP_PATH, operationId: "ExpressRouteCrossConnections_ListByResourceGroup" },
  { method: "GET", path: CROSS_CONNECTION_PATH, operationId: "ExpressRouteCrossConnections_Get" },
  { method: "PATCH", path: CROSS_CONNECTION_PATH, operationId: "ExpressRouteCrossConnections_UpdateTags" },
  { method: "PUT", path: CROSS_CONNECTION_PATH, operationId: "ExpressRouteCrossConnections_CreateOrUpdate" },
  { method: "GET", path: PEERINGS_PATH, operationId: "ExpressRouteCrossConnectionPeerings_List" },
  { method: "DELETE", path: PEERING_PATH, operationId: "ExpressRouteCrossConnectionPeerings_Delete" },
  { method: "GET", path: PEERING_PATH, operationId: "ExpressRouteCrossConnectionPeerings_Get" },
  { method: "PUT", path: PEERING_PATH, operationId: "ExpressRouteCrossConnectionPeerings_CreateOrUpdate" },
  { method: "POST", path: ARP_TABLE_PATH, operationId: "ExpressRouteCrossConnections_ListArpTable" },
  { method: "POST", path: ROUTE_TABLE_PATH, operationId: "ExpressRouteCrossConnections_ListRoutesTable" },
  { method: "POST", path: ROUTE_TABLE_SUMMARY_PATH, operationId: "ExpressRouteCrossConnections_ListRoutesTableSummary" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Free-form resource tags. */
export type ResourceTags = Record<string, string>;

/** Reference to an express route circuit. */
export interface ExpressRouteCircuitReference {
  readonly id?: string;
}

/** Common Azure resource envelope. */
export interface AzureResource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: ResourceTags;
  readonly type?: string;
}

/** Service provider provisioning state of a cross connection. */
export type ServiceProviderProvisioningState =
  | "NotProvisioned"
  | "Provisioning"
  | "Provisioned"
  | "Deprovisioning";

/** Peering type of an ExpressRoute cross connection peering. */
export type ExpressRoutePeeringType = "AzurePublicPeering" | "AzurePrivatePeering" | "MicrosoftPeering";

/** State of an ExpressRoute peering. */
export type ExpressRoutePeeringState = "Disabled" | "Enabled";

/** Advertised public prefix state of a peering resource. */
export type ExpressRouteCircuitPeeringAdvertisedPublicPrefixState =
  | "NotConfigured"
  | "Configuring"
  | "Configured"
  | "ValidationNeeded";

/** Microsoft peering configuration block. */
export interface ExpressRouteCircuitPeeringConfig {
  readonly advertisedCommunities?: readonly string[];
  readonly advertisedPublicPrefixes?: readonly string[];
  readonly advertisedPublicPrefixesState?: ExpressRouteCircuitPeeringAdvertisedPublicPrefixState;
  readonly customerASN?: number;
  readonly legacyMode?: number;
  readonly routingRegistryName?: string;
}

/** IPv6 peering configuration block. */
export interface Ipv6ExpressRouteCircuitPeeringConfig {
  readonly microsoftPeeringConfig?: ExpressRouteCircuitPeeringConfig;
  readonly primaryPeerAddressPrefix?: string;
  readonly routeFilter?: { readonly id?: string };
  readonly secondaryPeerAddressPrefix?: string;
  readonly state?: ExpressRoutePeeringState;
}

/** Properties of an express route cross connection peering. */
export interface ExpressRouteCrossConnectionPeeringProperties {
  readonly azureASN?: number;
  readonly gatewayManagerEtag?: string;
  readonly ipv6PeeringConfig?: Ipv6ExpressRouteCircuitPeeringConfig;
  readonly lastModifiedBy?: string;
  readonly microsoftPeeringConfig?: ExpressRouteCircuitPeeringConfig;
  readonly peerASN?: number;
  readonly peeringType?: ExpressRoutePeeringType;
  readonly primaryAzurePort?: string;
  readonly primaryPeerAddressPrefix?: string;
  readonly provisioningState?: string;
  readonly secondaryAzurePort?: string;
  readonly secondaryPeerAddressPrefix?: string;
  readonly sharedKey?: string;
  readonly state?: ExpressRoutePeeringState;
  readonly vlanId?: number;
}

/** Peering in an ExpressRoute cross connection resource. */
export interface ExpressRouteCrossConnectionPeering {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: ExpressRouteCrossConnectionPeeringProperties;
}

/** Properties of an ExpressRoute cross connection. */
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
  readonly serviceProviderProvisioningState?: ServiceProviderProvisioningState;
}

/** ExpressRoute cross connection resource. */
export interface ExpressRouteCrossConnection extends AzureResource {
  readonly etag?: string;
  readonly properties?: ExpressRouteCrossConnectionProperties;
}

/** Response for the list cross connection API service call. */
export interface ExpressRouteCrossConnectionListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCrossConnection[];
}

/** Response for the list peering API service call. */
export interface ExpressRouteCrossConnectionPeeringList {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCrossConnectionPeering[];
}

/** The routes table summary associated with the ExpressRoute circuit. */
export interface ExpressRouteCrossConnectionRoutesTableSummary {
  readonly asn?: number;
  readonly neighbor?: string;
  readonly stateOrPrefixesReceived?: string;
  readonly upDown?: string;
}

/** Response for the routes table summary API service call. */
export interface ExpressRouteCrossConnectionsRoutesTableSummaryListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCrossConnectionRoutesTableSummary[];
}

/** One entry of the advertised ARP table. */
export interface ExpressRouteCircuitArpTable {
  readonly age?: number;
  readonly interface?: string;
  readonly ipAddress?: string;
  readonly macAddress?: string;
}

/** Response for the ARP table API service call. */
export interface ExpressRouteCircuitsArpTableListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitArpTable[];
}

/** One entry of the advertised routes table. */
export interface ExpressRouteCircuitRoutesTable {
  readonly locPrf?: string;
  readonly network?: string;
  readonly nextHop?: string;
  readonly path?: string;
  readonly weight?: number;
}

/** Response for the routes table API service call. */
export interface ExpressRouteCircuitsRoutesTableListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitRoutesTable[];
}

/** Tags object accepted by PATCH operations. */
export interface TagsObject {
  readonly tags?: ResourceTags;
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

/** Path parameters shared by the cross-connection level operations. */
export interface CrossConnectionParams {
  subscriptionId: string;
  resourceGroupName: string;
  crossConnectionName: string;
  apiVersion?: string;
}

/** Path parameters shared by the peering level operations. */
export interface PeeringParams extends CrossConnectionParams {
  peeringName: string;
}

/** Path parameters shared by the troubleshooting table operations. */
export interface DevicePathParams extends PeeringParams {
  devicePath: string;
}

/** Options accepted by the subscription-wide list operation. */
export interface ListParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by the resource-group list operation. */
export interface ListByResourceGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Options accepted by the tags update operation. */
export interface UpdateTagsParams extends CrossConnectionParams {
  body: TagsObject;
}

/** Options accepted by the create-or-update cross connection operation. */
export interface CreateOrUpdateParams extends CrossConnectionParams {
  body: ExpressRouteCrossConnection;
}

/** Options accepted by the create-or-update peering operation. */
export interface PeeringCreateOrUpdateParams extends PeeringParams {
  body: ExpressRouteCrossConnectionPeering;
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
const DEFAULT_API_VERSION = "2019-04-01";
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
 * Typed client for the Azure ExpressRouteCrossConnection Resource Provider.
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
    params: ListParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnectionListResult> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Network/expressRouteCrossConnections`;
    return this.request<ExpressRouteCrossConnectionListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections`. */
  async expressRouteCrossConnectionsListByResourceGroup(
    params: ListByResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnectionListResult> {
    return this.request<ExpressRouteCrossConnectionListResult>(
      "GET",
      this.groupPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../{crossConnectionName}` — details about one ExpressRoute cross connection. */
  async expressRouteCrossConnectionsGet(
    params: CrossConnectionParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnection> {
    return this.request<ExpressRouteCrossConnection>(
      "GET",
      this.connectionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH .../{crossConnectionName}` — updates the tags of an ExpressRoute cross connection. */
  async expressRouteCrossConnectionsUpdateTags(
    params: UpdateTagsParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnection> {
    return this.request<ExpressRouteCrossConnection>(
      "PATCH",
      this.connectionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PUT .../{crossConnectionName}` — creates or updates an ExpressRoute cross connection. */
  async expressRouteCrossConnectionsCreateOrUpdate(
    params: CreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnection> {
    return this.request<ExpressRouteCrossConnection>(
      "PUT",
      this.connectionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET .../{crossConnectionName}/peerings` — all peerings of a cross connection. */
  async expressRouteCrossConnectionPeeringsList(
    params: CrossConnectionParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnectionPeeringList> {
    return this.request<ExpressRouteCrossConnectionPeeringList>(
      "GET",
      `${this.connectionPath(params)}/peerings`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../peerings/{peeringName}` — one peering of a cross connection. */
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

  /** `PUT .../peerings/{peeringName}` — creates or updates a peering. */
  async expressRouteCrossConnectionPeeringsCreateOrUpdate(
    params: PeeringCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnectionPeering> {
    return this.request<ExpressRouteCrossConnectionPeering>(
      "PUT",
      this.peeringPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE .../peerings/{peeringName}` — deletes a peering from a cross connection. */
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

  /** `POST .../peerings/{peeringName}/arpTables/{devicePath}` — advertised ARP table. */
  async expressRouteCrossConnectionsListArpTable(
    params: DevicePathParams,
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

  /** `POST .../peerings/{peeringName}/routeTables/{devicePath}` — advertised routes table. */
  async expressRouteCrossConnectionsListRoutesTable(
    params: DevicePathParams,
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

  /** `POST .../peerings/{peeringName}/routeTablesSummary/{devicePath}` — route table summary. */
  async expressRouteCrossConnectionsListRoutesTableSummary(
    params: DevicePathParams,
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

  private groupPath(params: ListByResourceGroupParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Network/expressRouteCrossConnections"
    );
  }

  private connectionPath(params: CrossConnectionParams): string {
    return `${this.groupPath(params)}/${encodeSegment(params.crossConnectionName, "crossConnectionName")}`;
  }

  private peeringPath(params: PeeringParams): string {
    return `${this.connectionPath(params)}/peerings/${encodeSegment(params.peeringName, "peeringName")}`;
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
