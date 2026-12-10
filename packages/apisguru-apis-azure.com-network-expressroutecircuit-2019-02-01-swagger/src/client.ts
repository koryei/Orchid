/**
 * Zero-dependency TypeScript SDK for the Azure Network Management API
 * (`apisguru-apis-azure.com-network-expressroutecircuit-2019-02-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const CIRCUITS = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits";
const PROVIDERS = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders";
const RG_CIRCUITS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits";
const CIRCUIT = `${RG_CIRCUITS}/{circuitName}`;
const AUTHORIZATIONS = `${CIRCUIT}/authorizations`;
const AUTHORIZATION = `${AUTHORIZATIONS}/{authorizationName}`;
const PEERINGS = `${CIRCUIT}/peerings`;
const PEERING = `${PEERINGS}/{peeringName}`;
const CONNECTIONS = `${PEERING}/connections`;
const CONNECTION = `${CONNECTIONS}/{connectionName}`;
const PEER_CONNECTIONS = `${PEERING}/peerConnections`;
const PEER_CONNECTION = `${PEER_CONNECTIONS}/{connectionName}`;
const ARP_TABLE = `${PEERING}/arpTables/{devicePath}`;
const ROUTE_TABLE = `${PEERING}/routeTables/{devicePath}`;
const ROUTE_TABLE_SUMMARY = `${PEERING}/routeTablesSummary/{devicePath}`;
const PEERING_STATS = `${PEERING}/stats`;
const CIRCUIT_STATS = `${CIRCUIT}/stats`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: CIRCUITS, operationId: "ExpressRouteCircuits_ListAll" },
  { method: "GET", path: PROVIDERS, operationId: "ExpressRouteServiceProviders_List" },
  { method: "GET", path: RG_CIRCUITS, operationId: "ExpressRouteCircuits_List" },
  { method: "DELETE", path: CIRCUIT, operationId: "ExpressRouteCircuits_Delete" },
  { method: "GET", path: CIRCUIT, operationId: "ExpressRouteCircuits_Get" },
  { method: "PATCH", path: CIRCUIT, operationId: "ExpressRouteCircuits_UpdateTags" },
  { method: "PUT", path: CIRCUIT, operationId: "ExpressRouteCircuits_CreateOrUpdate" },
  { method: "GET", path: AUTHORIZATIONS, operationId: "ExpressRouteCircuitAuthorizations_List" },
  { method: "DELETE", path: AUTHORIZATION, operationId: "ExpressRouteCircuitAuthorizations_Delete" },
  { method: "GET", path: AUTHORIZATION, operationId: "ExpressRouteCircuitAuthorizations_Get" },
  { method: "PUT", path: AUTHORIZATION, operationId: "ExpressRouteCircuitAuthorizations_CreateOrUpdate" },
  { method: "GET", path: PEERINGS, operationId: "ExpressRouteCircuitPeerings_List" },
  { method: "DELETE", path: PEERING, operationId: "ExpressRouteCircuitPeerings_Delete" },
  { method: "GET", path: PEERING, operationId: "ExpressRouteCircuitPeerings_Get" },
  { method: "PUT", path: PEERING, operationId: "ExpressRouteCircuitPeerings_CreateOrUpdate" },
  { method: "POST", path: ARP_TABLE, operationId: "ExpressRouteCircuits_ListArpTable" },
  { method: "GET", path: CONNECTIONS, operationId: "ExpressRouteCircuitConnections_List" },
  { method: "DELETE", path: CONNECTION, operationId: "ExpressRouteCircuitConnections_Delete" },
  { method: "GET", path: CONNECTION, operationId: "ExpressRouteCircuitConnections_Get" },
  { method: "PUT", path: CONNECTION, operationId: "ExpressRouteCircuitConnections_CreateOrUpdate" },
  { method: "GET", path: PEER_CONNECTIONS, operationId: "PeerExpressRouteCircuitConnections_List" },
  { method: "GET", path: PEER_CONNECTION, operationId: "PeerExpressRouteCircuitConnections_Get" },
  { method: "POST", path: ROUTE_TABLE, operationId: "ExpressRouteCircuits_ListRoutesTable" },
  { method: "POST", path: ROUTE_TABLE_SUMMARY, operationId: "ExpressRouteCircuits_ListRoutesTableSummary" },
  { method: "GET", path: PEERING_STATS, operationId: "ExpressRouteCircuits_GetPeeringStats" },
  { method: "GET", path: CIRCUIT_STATS, operationId: "ExpressRouteCircuits_GetStats" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Resource tags keyed by tag name. */
export interface ResourceTags {
  readonly [key: string]: string;
}

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** SKU family of an express route circuit. */
export type ExpressRouteCircuitSkuFamily = "UnlimitedData" | "MeteredData";

/** SKU tier of an express route circuit. */
export type ExpressRouteCircuitSkuTier = "Standard" | "Premium" | "Basic" | "Local";

/** Service provider provisioning state. */
export type ServiceProviderProvisioningState = "NotProvisioned" | "Provisioning" | "Provisioned" | "Deprovisioning";

/** Peering type of an express route circuit peering. */
export type ExpressRoutePeeringType = "AzurePublicPeering" | "AzurePrivatePeering" | "MicrosoftPeering";

/** State of a peering. */
export type ExpressRoutePeeringState = "Disabled" | "Enabled";

/** Authorization use status. */
export type AuthorizationUseStatus = "Available" | "InUse";

/** Express route circuit connection state. */
export type CircuitConnectionStatus = "Connected" | "Connecting" | "Disconnected";

/** Contains SKU in an ExpressRouteCircuit. */
export interface ExpressRouteCircuitSku {
  readonly name?: string;
  readonly tier?: ExpressRouteCircuitSkuTier;
  readonly family?: ExpressRouteCircuitSkuFamily;
}

/** Contains ServiceProviderProperties in an ExpressRouteCircuit. */
export interface ExpressRouteCircuitServiceProviderProperties {
  readonly serviceProviderName?: string;
  readonly peeringLocation?: string;
  readonly bandwidthInMbps?: number;
}

/** Contains stats associated with the peering. */
export interface ExpressRouteCircuitStats {
  readonly primarybytesIn?: number;
  readonly primarybytesOut?: number;
  readonly secondarybytesIn?: number;
  readonly secondarybytesOut?: number;
}

/** Properties of ExpressRouteCircuit. */
export interface ExpressRouteCircuitPropertiesFormat {
  readonly allowClassicOperations?: boolean;
  readonly circuitProvisioningState?: string;
  readonly serviceProviderProvisioningState?: ServiceProviderProvisioningState;
  readonly serviceProviderProperties?: ExpressRouteCircuitServiceProviderProperties;
  readonly authorizations?: readonly ExpressRouteCircuitAuthorization[];
  readonly peerings?: readonly ExpressRouteCircuitPeering[];
  readonly serviceKey?: string;
  readonly serviceProviderNotes?: string;
  readonly provisioningState?: string;
  readonly gatewayManagerEtag?: string;
  readonly bandwidthInGbps?: number;
  readonly expressRoutePort?: SubResource;
  readonly stag?: number;
  readonly globalReachEnabled?: boolean;
}

/** ExpressRouteCircuit resource. */
export interface ExpressRouteCircuit {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly type?: string;
  readonly tags?: ResourceTags;
  readonly etag?: string;
  readonly sku?: ExpressRouteCircuitSku;
  readonly properties?: ExpressRouteCircuitPropertiesFormat;
}

/** Properties of ExpressRouteCircuitAuthorization. */
export interface AuthorizationPropertiesFormat {
  readonly authorizationKey?: string;
  readonly authorizationUseStatus?: AuthorizationUseStatus;
  readonly provisioningState?: string;
}

/** Authorization in an ExpressRouteCircuit resource. */
export interface ExpressRouteCircuitAuthorization {
  readonly id?: string;
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: AuthorizationPropertiesFormat;
}

/** Specifies the peering configuration. */
export interface ExpressRouteCircuitPeeringConfig {
  readonly advertisedPublicPrefixes?: readonly string[];
  readonly advertisedCommunities?: readonly string[];
  readonly advertisedPublicPrefixesState?: "NotConfigured" | "Configuring" | "Configured" | "ValidationNeeded";
  readonly legacyMode?: number;
  readonly customerASN?: number;
  readonly routingRegistryName?: string;
}

/** Contains IPv6 peering config. */
export interface Ipv6ExpressRouteCircuitPeeringConfig {
  readonly primaryPeerAddressPrefix?: string;
  readonly secondaryPeerAddressPrefix?: string;
  readonly state?: ExpressRoutePeeringState;
  readonly microsoftPeeringConfig?: ExpressRouteCircuitPeeringConfig;
  readonly routeFilter?: SubResource;
}

/** Properties of the express route circuit connection. */
export interface ExpressRouteCircuitConnectionPropertiesFormat {
  readonly expressRouteCircuitPeering?: SubResource;
  readonly peerExpressRouteCircuitPeering?: SubResource;
  readonly addressPrefix?: string;
  readonly authorizationKey?: string;
  readonly circuitConnectionStatus?: CircuitConnectionStatus;
  readonly provisioningState?: string;
}

/** Express Route Circuit Connection in an ExpressRouteCircuitPeering resource. */
export interface ExpressRouteCircuitConnection {
  readonly id?: string;
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: ExpressRouteCircuitConnectionPropertiesFormat;
}

/** Properties of the peer express route circuit connection. */
export interface PeerExpressRouteCircuitConnectionPropertiesFormat {
  readonly expressRouteCircuitPeering?: SubResource;
  readonly peerExpressRouteCircuitPeering?: SubResource;
  readonly addressPrefix?: string;
  readonly authResourceGuid?: string;
  readonly circuitConnectionStatus?: CircuitConnectionStatus;
  readonly connectionName?: string;
  readonly provisioningState?: string;
}

/** Peer Express Route Circuit Connection in an ExpressRouteCircuitPeering resource. */
export interface PeerExpressRouteCircuitConnection {
  readonly id?: string;
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: PeerExpressRouteCircuitConnectionPropertiesFormat;
}

/** Properties of the express route circuit peering. */
export interface ExpressRouteCircuitPeeringPropertiesFormat {
  readonly peeringType?: ExpressRoutePeeringType;
  readonly state?: ExpressRoutePeeringState;
  readonly azureASN?: number;
  readonly peerASN?: number;
  readonly primaryPeerAddressPrefix?: string;
  readonly secondaryPeerAddressPrefix?: string;
  readonly primaryAzurePort?: string;
  readonly secondaryAzurePort?: string;
  readonly sharedKey?: string;
  readonly vlanId?: number;
  readonly microsoftPeeringConfig?: ExpressRouteCircuitPeeringConfig;
  readonly stats?: ExpressRouteCircuitStats;
  readonly provisioningState?: string;
  readonly gatewayManagerEtag?: string;
  readonly lastModifiedBy?: string;
  readonly routeFilter?: SubResource;
  readonly ipv6PeeringConfig?: Ipv6ExpressRouteCircuitPeeringConfig;
  readonly expressRouteConnection?: SubResource;
  readonly connections?: readonly ExpressRouteCircuitConnection[];
  readonly peeredConnections?: readonly PeerExpressRouteCircuitConnection[];
}

/** Peering in an ExpressRouteCircuit resource. */
export interface ExpressRouteCircuitPeering {
  readonly id?: string;
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: ExpressRouteCircuitPeeringPropertiesFormat;
}

/** The ARP table associated with the ExpressRouteCircuit. */
export interface ExpressRouteCircuitArpTable {
  readonly age?: number;
  readonly interface?: string;
  readonly ipAddress?: string;
  readonly macAddress?: string;
}

/** The routes table associated with the ExpressRouteCircuit. */
export interface ExpressRouteCircuitRoutesTable {
  readonly network?: string;
  readonly nextHop?: string;
  readonly locPrf?: string;
  readonly weight?: number;
  readonly path?: string;
}

/** The routes table summary associated with the ExpressRouteCircuit. */
export interface ExpressRouteCircuitRoutesTableSummary {
  readonly neighbor?: string;
  readonly v?: number;
  readonly as?: number;
  readonly upDown?: string;
  readonly statePfxRcd?: string;
}

/** Contains bandwidths offered in ExpressRouteServiceProvider resources. */
export interface ExpressRouteServiceProviderBandwidthsOffered {
  readonly offerName?: string;
  readonly valueInMbps?: number;
}

/** Properties of ExpressRouteServiceProvider. */
export interface ExpressRouteServiceProviderPropertiesFormat {
  readonly peeringLocations?: readonly string[];
  readonly bandwidthsOffered?: readonly ExpressRouteServiceProviderBandwidthsOffered[];
  readonly provisioningState?: string;
}

/** A ExpressRouteResourceProvider object. */
export interface ExpressRouteServiceProvider {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: ResourceTags;
  readonly properties?: ExpressRouteServiceProviderPropertiesFormat;
}

/** Response for ListExpressRouteCircuit API service call. */
export interface ExpressRouteCircuitListResult {
  readonly value?: readonly ExpressRouteCircuit[];
  readonly nextLink?: string;
}

/** Response for ListAuthorizations API service call. */
export interface AuthorizationListResult {
  readonly value?: readonly ExpressRouteCircuitAuthorization[];
  readonly nextLink?: string;
}

/** Response for ListPeering API service call. */
export interface ExpressRouteCircuitPeeringListResult {
  readonly value?: readonly ExpressRouteCircuitPeering[];
  readonly nextLink?: string;
}

/** Response for ListConnections API service call. */
export interface ExpressRouteCircuitConnectionListResult {
  readonly value?: readonly ExpressRouteCircuitConnection[];
  readonly nextLink?: string;
}

/** Response for ListPeeredConnections API service call. */
export interface PeerExpressRouteCircuitConnectionListResult {
  readonly value?: readonly PeerExpressRouteCircuitConnection[];
  readonly nextLink?: string;
}

/** Response for the ListExpressRouteServiceProvider API service call. */
export interface ExpressRouteServiceProviderListResult {
  readonly value?: readonly ExpressRouteServiceProvider[];
  readonly nextLink?: string;
}

/** Response for ListArpTable associated with the Express Route Circuits API. */
export interface ExpressRouteCircuitsArpTableListResult {
  readonly value?: readonly ExpressRouteCircuitArpTable[];
  readonly nextLink?: string;
}

/** Response for ListRoutesTable associated with the Express Route Circuits API. */
export interface ExpressRouteCircuitsRoutesTableListResult {
  readonly value?: readonly ExpressRouteCircuitRoutesTable[];
  readonly nextLink?: string;
}

/** Response for ListRoutesTable associated with the Express Route Circuits API. */
export interface ExpressRouteCircuitsRoutesTableSummaryListResult {
  readonly value?: readonly ExpressRouteCircuitRoutesTableSummary[];
  readonly nextLink?: string;
}

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: ResourceTags;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Subscription that path templates resolve `{subscriptionId}` from. */
  subscriptionId?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  readonly apiVersion?: string;
}

/** Parameters identifying one express route circuit. */
export interface CircuitParams {
  readonly resourceGroupName: string;
  readonly circuitName: string;
}

/** Parameters identifying one circuit peering. */
export interface PeeringParams extends CircuitParams {
  readonly peeringName: string;
}

/** Parameters identifying one circuit connection. */
export interface ConnectionParams extends PeeringParams {
  readonly connectionName: string;
}

/** Parameters identifying a device-scoped peering diagnostic. */
export interface DeviceParams extends PeeringParams {
  readonly devicePath: string;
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

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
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

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure ExpressRoute circuit management API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken: process.env.AZURE_TOKEN });
 * const circuits = await client.listExpressRouteCircuitsInResourceGroup("rg1");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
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
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
      if (value === undefined || value === "") {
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
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits`. */
  async listAllExpressRouteCircuits(options: RequestOptions = {}): Promise<ExpressRouteCircuitListResult> {
    return this.request<ExpressRouteCircuitListResult>("GET", CIRCUITS, {}, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders`. */
  async listExpressRouteServiceProviders(
    options: RequestOptions = {}
  ): Promise<ExpressRouteServiceProviderListResult> {
    return this.request<ExpressRouteServiceProviderListResult>("GET", PROVIDERS, {}, undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits`. */
  async listExpressRouteCircuitsInResourceGroup(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitListResult> {
    return this.request<ExpressRouteCircuitListResult>("GET", RG_CIRCUITS, { resourceGroupName }, undefined, options);
  }

  /** `GET .../expressRouteCircuits/{circuitName}`. */
  async getExpressRouteCircuit(
    params: CircuitParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuit> {
    return this.request<ExpressRouteCircuit>("GET", CIRCUIT, { ...params }, undefined, options);
  }

  /** `PUT .../expressRouteCircuits/{circuitName}` (long running). */
  async createOrUpdateExpressRouteCircuit(
    params: CircuitParams,
    body: ExpressRouteCircuit,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuit> {
    return this.request<ExpressRouteCircuit>("PUT", CIRCUIT, { ...params }, body, options);
  }

  /** `PATCH .../expressRouteCircuits/{circuitName}` (long running). */
  async updateExpressRouteCircuitTags(
    params: CircuitParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuit> {
    return this.request<ExpressRouteCircuit>("PATCH", CIRCUIT, { ...params }, body, options);
  }

  /** `DELETE .../expressRouteCircuits/{circuitName}` (long running). */
  async deleteExpressRouteCircuit(params: CircuitParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", CIRCUIT, { ...params }, undefined, options);
  }

  /** `GET .../circuits/{circuitName}/authorizations`. */
  async listExpressRouteCircuitAuthorizations(
    params: CircuitParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationListResult> {
    return this.request<AuthorizationListResult>("GET", AUTHORIZATIONS, { ...params }, undefined, options);
  }

  /** `GET .../authorizations/{authorizationName}`. */
  async getExpressRouteCircuitAuthorization(
    params: CircuitParams & { readonly authorizationName: string },
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitAuthorization> {
    return this.request<ExpressRouteCircuitAuthorization>("GET", AUTHORIZATION, { ...params }, undefined, options);
  }

  /** `PUT .../authorizations/{authorizationName}` (long running). */
  async createOrUpdateExpressRouteCircuitAuthorization(
    params: CircuitParams & { readonly authorizationName: string },
    body: ExpressRouteCircuitAuthorization,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitAuthorization> {
    return this.request<ExpressRouteCircuitAuthorization>("PUT", AUTHORIZATION, { ...params }, body, options);
  }

  /** `DELETE .../authorizations/{authorizationName}` (long running). */
  async deleteExpressRouteCircuitAuthorization(
    params: CircuitParams & { readonly authorizationName: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>("DELETE", AUTHORIZATION, { ...params }, undefined, options);
  }

  /** `GET .../circuits/{circuitName}/peerings`. */
  async listExpressRouteCircuitPeerings(
    params: CircuitParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitPeeringListResult> {
    return this.request<ExpressRouteCircuitPeeringListResult>("GET", PEERINGS, { ...params }, undefined, options);
  }

  /** `GET .../peerings/{peeringName}`. */
  async getExpressRouteCircuitPeering(
    params: PeeringParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitPeering> {
    return this.request<ExpressRouteCircuitPeering>("GET", PEERING, { ...params }, undefined, options);
  }

  /** `PUT .../peerings/{peeringName}` (long running). */
  async createOrUpdateExpressRouteCircuitPeering(
    params: PeeringParams,
    body: ExpressRouteCircuitPeering,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitPeering> {
    return this.request<ExpressRouteCircuitPeering>("PUT", PEERING, { ...params }, body, options);
  }

  /** `DELETE .../peerings/{peeringName}` (long running). */
  async deleteExpressRouteCircuitPeering(params: PeeringParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", PEERING, { ...params }, undefined, options);
  }

  /** `POST .../peerings/{peeringName}/arpTables/{devicePath}` (long running). */
  async listExpressRouteCircuitArpTable(
    params: DeviceParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitsArpTableListResult> {
    return this.request<ExpressRouteCircuitsArpTableListResult>("POST", ARP_TABLE, { ...params }, undefined, options);
  }

  /** `GET .../peerings/{peeringName}/connections`. */
  async listExpressRouteCircuitConnections(
    params: PeeringParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitConnectionListResult> {
    return this.request<ExpressRouteCircuitConnectionListResult>(
      "GET",
      CONNECTIONS,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../connections/{connectionName}`. */
  async getExpressRouteCircuitConnection(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitConnection> {
    return this.request<ExpressRouteCircuitConnection>("GET", CONNECTION, { ...params }, undefined, options);
  }

  /** `PUT .../connections/{connectionName}` (long running). */
  async createOrUpdateExpressRouteCircuitConnection(
    params: ConnectionParams,
    body: ExpressRouteCircuitConnection,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitConnection> {
    return this.request<ExpressRouteCircuitConnection>("PUT", CONNECTION, { ...params }, body, options);
  }

  /** `DELETE .../connections/{connectionName}` (long running). */
  async deleteExpressRouteCircuitConnection(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>("DELETE", CONNECTION, { ...params }, undefined, options);
  }

  /** `GET .../peerings/{peeringName}/peerConnections`. */
  async listPeerExpressRouteCircuitConnections(
    params: PeeringParams,
    options: RequestOptions = {}
  ): Promise<PeerExpressRouteCircuitConnectionListResult> {
    return this.request<PeerExpressRouteCircuitConnectionListResult>(
      "GET",
      PEER_CONNECTIONS,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../peerConnections/{connectionName}`. */
  async getPeerExpressRouteCircuitConnection(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<PeerExpressRouteCircuitConnection> {
    return this.request<PeerExpressRouteCircuitConnection>(
      "GET",
      PEER_CONNECTION,
      { ...params },
      undefined,
      options
    );
  }

  /** `POST .../peerings/{peeringName}/routeTables/{devicePath}` (long running). */
  async listExpressRouteCircuitRoutesTable(
    params: DeviceParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitsRoutesTableListResult> {
    return this.request<ExpressRouteCircuitsRoutesTableListResult>(
      "POST",
      ROUTE_TABLE,
      { ...params },
      undefined,
      options
    );
  }

  /** `POST .../peerings/{peeringName}/routeTablesSummary/{devicePath}` (long running). */
  async listExpressRouteCircuitRoutesTableSummary(
    params: DeviceParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitsRoutesTableSummaryListResult> {
    return this.request<ExpressRouteCircuitsRoutesTableSummaryListResult>(
      "POST",
      ROUTE_TABLE_SUMMARY,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../peerings/{peeringName}/stats`. */
  async getExpressRouteCircuitPeeringStats(
    params: PeeringParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitStats> {
    return this.request<ExpressRouteCircuitStats>("GET", PEERING_STATS, { ...params }, undefined, options);
  }

  /** `GET .../expressRouteCircuits/{circuitName}/stats`. */
  async getExpressRouteCircuitStats(
    params: CircuitParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitStats> {
    return this.request<ExpressRouteCircuitStats>("GET", CIRCUIT_STATS, { ...params }, undefined, options);
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    const payload = body === undefined ? undefined : JSON.stringify(body);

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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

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
